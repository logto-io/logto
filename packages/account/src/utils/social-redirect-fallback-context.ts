import * as s from 'superstruct';

import { socialCallbackRoutePrefix } from '@ac/constants/routes';

import { accountCenterBasePath } from './account-center-internal-route';
import { accountStorage, type StoredSocialFlowRecord } from './session-storage';

/**
 * Account Center Social Redirect Fallback Context
 *
 * Provides a `localStorage`-based fallback mechanism for preserving social linking/changing
 * redirect context (state, verificationRecordId, mode, and return parameters) across mobile or
 * in-app browser redirects where `sessionStorage` may be lost when the OAuth callback opens in a
 * new tab or WebView.
 *
 * `sessionStorage` remains the primary source of truth. This fallback is only consulted when
 * `sessionStorage` has no social flow record for the connector (never on a state mismatch).
 */

const fallbackKeyPrefix = 'logto:account-center:social-redirect-fallback:';

/** Time-to-live for fallback bundles: 10 minutes. */
const ttlMs = 10 * 60 * 1000;

const socialCallbackFullPrefix = `${accountCenterBasePath}${socialCallbackRoutePrefix}/`;

const socialRedirectFallbackContextGuard = s.object({
  state: s.nonempty(s.string()),
  connectorId: s.nonempty(s.string()),
  verificationRecordId: s.nonempty(s.string()),
  expiresAt: s.string(),
  mode: s.enums(['add', 'change']),
  createdAt: s.number(),
  fallbackExpiresAt: s.number(),
  pendingReturn: s.optional(s.string()),
  showSuccess: s.optional(s.boolean()),
  uiLocales: s.optional(s.string()),
});

export type SocialRedirectFallbackContext = s.Infer<typeof socialRedirectFallbackContextGuard>;

export type StoreSocialRedirectFallbackInput = Omit<
  SocialRedirectFallbackContext,
  'createdAt' | 'fallbackExpiresAt'
>;

export type ResolvedSocialFlow =
  | {
      status: 'valid';
      record: Extract<StoredSocialFlowRecord, { status: 'pending' }>;
    }
  | {
      status: 'invalid';
      error: 'invalid_session' | 'invalid_connector_auth';
    };

const isValidHttpUrl = (value: string): boolean => {
  try {
    const { protocol } = new URL(value);
    return protocol === 'http:' || protocol === 'https:';
  } catch {
    return false;
  }
};

const safeParse = (raw: string): unknown => {
  try {
    return JSON.parse(raw);
  } catch {
    return undefined;
  }
};

const parseAndValidate = (raw: string): SocialRedirectFallbackContext | undefined => {
  const parsed = safeParse(raw);

  if (!parsed) {
    return undefined;
  }

  const [error, context] = s.validate(parsed, socialRedirectFallbackContextGuard);

  if (error) {
    return undefined;
  }

  const now = Date.now();
  const verificationExpiresAt = new Date(context.expiresAt).getTime();

  if (
    !Number.isFinite(context.createdAt) ||
    !Number.isFinite(context.fallbackExpiresAt) ||
    Number.isNaN(verificationExpiresAt) ||
    verificationExpiresAt <= now ||
    now > context.fallbackExpiresAt
  ) {
    return undefined;
  }

  if (context.pendingReturn !== undefined && !isValidHttpUrl(context.pendingReturn)) {
    return undefined;
  }

  return context;
};

/**
 * Store a social redirect fallback bundle in `localStorage` so the callback can still complete
 * if a mobile or in-app browser drops `sessionStorage` during the upstream OAuth redirect.
 */
export const storeSocialRedirectFallbackContext = (
  input: StoreSocialRedirectFallbackInput
): void => {
  try {
    const now = Date.now();
    const verificationExpiresAt = new Date(input.expiresAt).getTime();

    if (Number.isNaN(verificationExpiresAt) || verificationExpiresAt <= now) {
      return;
    }

    const pendingReturn =
      input.pendingReturn && isValidHttpUrl(input.pendingReturn) ? input.pendingReturn : undefined;
    const context: SocialRedirectFallbackContext = {
      ...input,
      pendingReturn,
      createdAt: now,
      fallbackExpiresAt: Math.min(verificationExpiresAt, now + ttlMs),
    };

    s.assert(context, socialRedirectFallbackContextGuard);

    sweepExpiredSocialRedirectFallbackContexts();

    localStorage.setItem(`${fallbackKeyPrefix}${input.state}`, JSON.stringify(context));
  } catch {
    // LocalStorage unavailable or quota exceeded
  }
};

/**
 * Retrieve a social redirect fallback bundle by its OAuth `state` parameter.
 * Invalid, malformed, or expired bundles are removed from `localStorage` as a side effect.
 */
export const getSocialRedirectFallbackContextByState = (
  state: string
): SocialRedirectFallbackContext | undefined => {
  try {
    const key = `${fallbackKeyPrefix}${state}`;
    const raw = localStorage.getItem(key);

    if (raw === null) {
      return undefined;
    }

    const context = parseAndValidate(raw);

    if (!context) {
      localStorage.removeItem(key);
      return undefined;
    }

    return context;
  } catch {
    return undefined;
  }
};

/** Remove a social redirect fallback bundle. Idempotent, never throws. */
export const removeSocialRedirectFallbackContext = (state: string): void => {
  try {
    localStorage.removeItem(`${fallbackKeyPrefix}${state}`);
  } catch {
    // LocalStorage unavailable
  }
};

/** Consume (read then delete) a social redirect fallback bundle to prevent replay. */
export const consumeSocialRedirectFallbackContext = (
  state: string
): SocialRedirectFallbackContext | undefined => {
  const context = getSocialRedirectFallbackContextByState(state);

  if (context) {
    removeSocialRedirectFallbackContext(state);
  }

  return context;
};

/** Remove all expired or malformed Account Center social redirect fallback bundles. */
export const sweepExpiredSocialRedirectFallbackContexts = (): void => {
  try {
    const keys = Array.from({ length: localStorage.length }, (_, index) => localStorage.key(index));

    const keysToRemove = keys.filter((key): key is string => {
      if (!key?.startsWith(fallbackKeyPrefix)) {
        return false;
      }

      const raw = localStorage.getItem(key);

      if (raw === null) {
        return false;
      }

      return !parseAndValidate(raw);
    });

    for (const key of keysToRemove) {
      localStorage.removeItem(key);
    }
  } catch {
    // LocalStorage unavailable
  }
};

/** Remove all Account Center social redirect fallback bundles (e.g. on sign-out). */
export const clearAllSocialRedirectFallbackContexts = (): void => {
  try {
    const keys = Array.from({ length: localStorage.length }, (_, index) => localStorage.key(index));

    for (const key of keys) {
      if (key?.startsWith(fallbackKeyPrefix)) {
        localStorage.removeItem(key);
      }
    }
  } catch {
    // LocalStorage unavailable
  }
};

const extractCallbackConnectorId = (pathname: string): string | undefined => {
  if (!pathname.startsWith(socialCallbackFullPrefix)) {
    return undefined;
  }

  const rawConnectorId = pathname.slice(socialCallbackFullPrefix.length).replace(/\/$/, '');

  if (!rawConnectorId || rawConnectorId.includes('/')) {
    return undefined;
  }

  try {
    return decodeURIComponent(rawConnectorId);
  } catch {
    return undefined;
  }
};

/**
 * Restore locale parameters for a social callback that opened without its `sessionStorage`.
 *
 * Runs before Account Center settings load so `PageContextProvider` fetches phrases in the same
 * locale. The fallback bundle stays in `localStorage` for `SocialCallback` to validate and consume.
 */
export const restoreSocialRedirectFlowParameters = (): void => {
  const { pathname, search } = window.location;
  const connectorId = extractCallbackConnectorId(pathname);
  const state = new URLSearchParams(search).get('state');

  if (!connectorId || !state || accountStorage.socialFlow.get(connectorId)) {
    return;
  }

  const context = getSocialRedirectFallbackContextByState(state);

  if (context?.connectorId !== connectorId) {
    return;
  }

  if (context.uiLocales && !accountStorage.uiLocales.get()) {
    accountStorage.uiLocales.set(context.uiLocales);
  }
};

const restoreSessionParametersFromFallback = (context: SocialRedirectFallbackContext): void => {
  if (
    context.pendingReturn &&
    isValidHttpUrl(context.pendingReturn) &&
    !accountStorage.pendingReturn.get()
  ) {
    accountStorage.pendingReturn.set(context.pendingReturn);
  }

  if (context.showSuccess && !accountStorage.showSuccess.get()) {
    accountStorage.showSuccess.set(true);
  }

  if (context.uiLocales && !accountStorage.uiLocales.get()) {
    accountStorage.uiLocales.set(context.uiLocales);
  }
};

/**
 * Resolve the pending social flow for an Account Center social callback.
 *
 * - When `sessionStorage` holds a record for `connectorId`, it is authoritative: a state mismatch
 *   never falls back to `localStorage` (CSRF protection), and an already-verified record is
 *   rejected.
 * - When `sessionStorage` has no record for `connectorId`, attempts a one-time recovery from the
 *   `localStorage` fallback keyed by `state` and validates `connectorId` ownership.
 */
export const resolvePendingSocialFlow = (
  connectorId: string,
  state?: string
): ResolvedSocialFlow => {
  const sessionRecord = accountStorage.socialFlow.get(connectorId);

  if (sessionRecord) {
    if (sessionRecord.status !== 'pending') {
      return { status: 'invalid', error: 'invalid_session' };
    }

    if (!state || sessionRecord.state !== state) {
      // Remove only this tab's own fallback entry; never touch an untrusted URL state.
      removeSocialRedirectFallbackContext(sessionRecord.state);
      return { status: 'invalid', error: 'invalid_connector_auth' };
    }

    removeSocialRedirectFallbackContext(state);

    return {
      status: 'valid',
      record: sessionRecord,
    };
  }

  if (!state) {
    return { status: 'invalid', error: 'invalid_session' };
  }

  const fallback = consumeSocialRedirectFallbackContext(state);

  if (!fallback) {
    return { status: 'invalid', error: 'invalid_session' };
  }

  if (fallback.connectorId !== connectorId) {
    return { status: 'invalid', error: 'invalid_connector_auth' };
  }

  restoreSessionParametersFromFallback(fallback);

  return {
    status: 'valid',
    record: {
      status: 'pending',
      verificationRecordId: fallback.verificationRecordId,
      expiresAt: fallback.expiresAt,
      state: fallback.state,
      mode: fallback.mode,
    },
  };
};

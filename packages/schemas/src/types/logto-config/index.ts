import { emailRegEx, extendedIdTokenClaims, phoneRegEx } from '@logto/core-kit';
import { type Nullable, type Optional } from '@silverhand/essentials';
import type { ZodType } from 'zod';
import { z } from 'zod';

import {
  type MessageRateLimitOverride,
  messageRateLimitOverrideGuard,
} from '../../consts/message-rate-limit.js';
import { customClientMetadataGuard } from '../../foundations/index.js';

import { type LogtoAction, LogtoActionKey, logtoActionGuard } from './action.js';
import {
  type AccessTokenJwtCustomizer,
  type ClientCredentialsJwtCustomizer,
  accessTokenJwtCustomizerGuard,
  clientCredentialsJwtCustomizerGuard,
} from './jwt-customizer.js';

export * from './oidc-provider.js';
export * from './jwt-customizer.js';
export * from './action.js';

/**
 * Logto OIDC signing key types, used mainly in REST API routes.
 */
export enum LogtoOidcConfigKeyType {
  PrivateKeys = 'private-keys',
  CookieKeys = 'cookie-keys',
}

/**
 * Value maps to config key names in `logto_configs` table. Used mainly in DB SQL related scenarios.
 */
export enum LogtoOidcConfigKey {
  PrivateKeys = 'oidc.privateKeys',
  CookieKeys = 'oidc.cookieKeys',
  Session = 'oidc.session',
}

/**
 * Logto supported signing key algorithms for OIDC private keys that sign JWT tokens.
 */
export enum SupportedSigningKeyAlgorithm {
  RSA = 'RSA',
  EC = 'EC',
}

export const oidcConfigKeyGuard = z.object({
  id: z.string(),
  value: z.string(),
  createdAt: z.number(),
});
export type OidcConfigKey = z.infer<typeof oidcConfigKeyGuard>;

export enum OidcSigningKeyStatus {
  Next = 'Next',
  Current = 'Current',
  Previous = 'Previous',
}

export const oidcPrivateKeyGuard = oidcConfigKeyGuard.extend({
  status: z.nativeEnum(OidcSigningKeyStatus).optional(),
});
export type OidcPrivateKey = z.infer<typeof oidcPrivateKeyGuard>;

export const oidcSessionConfigGuard = z.object({
  ttl: z.number().int().min(1).max(31_536_000).optional(),
});

export type OidcSessionConfig = z.infer<typeof oidcSessionConfigGuard>;

export type LogtoOidcConfigType = {
  [LogtoOidcConfigKey.PrivateKeys]: OidcPrivateKey[];
  [LogtoOidcConfigKey.CookieKeys]: OidcConfigKey[];
  [LogtoOidcConfigKey.Session]: OidcSessionConfig;
};

export const logtoOidcConfigGuard: Readonly<{
  [key in LogtoOidcConfigKey]: ZodType<
    LogtoOidcConfigType[key],
    z.ZodTypeDef,
    Optional<Nullable<LogtoOidcConfigType[key]>>
  >;
}> = Object.freeze({
  [LogtoOidcConfigKey.PrivateKeys]: oidcPrivateKeyGuard.array(),
  [LogtoOidcConfigKey.CookieKeys]: oidcConfigKeyGuard.array(),
  // Session config is optional, if not set, it will fallback to default value in core.
  [LogtoOidcConfigKey.Session]: oidcSessionConfigGuard.nullish().transform((data) => data ?? {}),
});

export enum LogtoJwtTokenKey {
  AccessToken = 'jwt.accessToken',
  ClientCredentials = 'jwt.clientCredentials',
}

export type JwtCustomizerType = {
  [LogtoJwtTokenKey.AccessToken]: AccessTokenJwtCustomizer;
  [LogtoJwtTokenKey.ClientCredentials]: ClientCredentialsJwtCustomizer;
};

export const jwtCustomizerConfigGuard: Readonly<{
  [key in LogtoJwtTokenKey]: ZodType<JwtCustomizerType[key]>;
}> = Object.freeze({
  [LogtoJwtTokenKey.AccessToken]: accessTokenJwtCustomizerGuard,
  [LogtoJwtTokenKey.ClientCredentials]: clientCredentialsJwtCustomizerGuard,
});

export type ActionType = {
  [LogtoActionKey.PostFirstFactorVerification]: LogtoAction;
  [LogtoActionKey.PostSignIn]: LogtoAction;
  [LogtoActionKey.PreRegister]: LogtoAction;
};

export const actionConfigGuard: Readonly<{
  [key in LogtoActionKey]: ZodType<ActionType[key]>;
}> = Object.freeze({
  [LogtoActionKey.PostFirstFactorVerification]: logtoActionGuard,
  [LogtoActionKey.PostSignIn]: logtoActionGuard,
  [LogtoActionKey.PreRegister]: logtoActionGuard,
});

export const jwtCustomizerConfigsGuard = z.discriminatedUnion('key', [
  z.object({
    key: z.literal(LogtoJwtTokenKey.AccessToken),
    value: accessTokenJwtCustomizerGuard,
  }),
  z.object({
    key: z.literal(LogtoJwtTokenKey.ClientCredentials),
    value: clientCredentialsJwtCustomizerGuard,
  }),
]);

export type JwtCustomizerConfigs = z.infer<typeof jwtCustomizerConfigsGuard>;

/* --- Logto tenant configs --- */
export const adminConsoleDataGuard = z.object({
  signInExperienceCustomized: z.boolean(),
  organizationCreated: z.boolean(),
  developmentTenantMigrationNotification: z
    .object({
      isPaidTenant: z.boolean(),
      /**
       * Tag is used to store the original tenant tag before dev tenant migration.
       * This field is only used for DB rollback and because the `TenantTag` may change, so we don't guard it as the `TenantTag` type.
       */
      tag: z.string(),
      readAt: z.number().optional(),
    })
    .optional(),
  checkedChargeNotification: z
    .object({
      token: z.boolean().optional(),
      apiResource: z.boolean().optional(),
      machineToMachineApp: z.boolean().optional(),
      tenantMember: z.boolean().optional(),
    })
    .optional(),
});

export type AdminConsoleData = z.infer<typeof adminConsoleDataGuard>;

/* --- Logto tenant cloud connection config --- */
export const cloudConnectionDataGuard = z.object({
  appId: z.string(),
  appSecret: z.string(),
  resource: z.string(),
});

export type CloudConnectionData = z.infer<typeof cloudConnectionDataGuard>;

/* --- ID Token Config --- */
export const extendedIdTokenClaimsGuard = z.enum(extendedIdTokenClaims);
export type ExtendedIdTokenClaim = (typeof extendedIdTokenClaims)[number];

export const idTokenConfigGuard = z.object({
  enabledExtendedClaims: extendedIdTokenClaimsGuard.array().optional(),
});
export type IdTokenConfig = z.infer<typeof idTokenConfigGuard>;

/* --- OIDC conformance config --- */
export const oidcConformanceConfigGuard = z.object({
  /** Return `updated_at` in Unix seconds as required by OIDC Core, instead of milliseconds. */
  updatedAtInSeconds: z.boolean().optional(),
});
export type OidcConformanceConfig = z.infer<typeof oidcConformanceConfigGuard>;

/** Keep milliseconds for existing tenants when the row or field is absent. */
export const legacyOidcConformanceConfig = Object.freeze({
  updatedAtInSeconds: false,
} satisfies Required<OidcConformanceConfig>);

export const signingKeyRotationStateGuard = z.object({
  tenantCacheExpiresAt: z.number().optional(),
  signingKeyRotationAt: z.number().optional(),
});
export type SigningKeyRotationState = z.infer<typeof signingKeyRotationStateGuard>;

export const demoAppsConfigGuard = z.object({ enabled: z.boolean() });
export type DemoAppsConfig = z.infer<typeof demoAppsConfigGuard>;

/* --- CIMD Config --- */
/**
 * Config for the OAuth Client ID Metadata Document (CIMD) feature. The row is only written once
 * the feature is toggled, so readers must fall back to {@link defaultCimdConfig}.
 */
export const cimdConfigGuard = z.object({
  enabled: z.boolean(),
  addConsentPromptForOfflineAccess: z.boolean().optional(),
  /** Fixed refresh token lifetime for CIMD clients, with the same bounds as registered apps. */
  refreshTokenTtlInDays: customClientMetadataGuard.shape.refreshTokenTtlInDays,
});
export type CimdConfig = z.infer<typeof cimdConfigGuard>;

/** Applied when the `cimd` row is absent: the feature is opt-in per tenant. */
export const defaultCimdConfig = Object.freeze({ enabled: false } satisfies CimdConfig);

/* --- Test identifiers config --- */
const testIdentifierBaseGuard = z.object({
  /** The fixed verification code. It has the same format as a generated one. */
  code: z.string().regex(/^\d{6}$/),
  /** The Unix time in milliseconds after which the fixed code is no longer used. */
  expiresAt: z.number().int().positive().optional(),
});

export const testIdentifierGuard = z.union([
  testIdentifierBaseGuard.extend({ email: z.string().regex(emailRegEx) }),
  testIdentifierBaseGuard.extend({ phone: z.string().regex(phoneRegEx) }),
]);
export type TestIdentifier = z.infer<typeof testIdentifierGuard>;

/** The config is read on every verification code request, so the list must stay small. */
export const maxTestIdentifiers = 100;

/**
 * Emails and phone numbers that use a fixed verification code and never receive a message.
 * The codes are credentials: do not expose this config in any public API.
 */
export const testIdentifiersConfigGuard = z.object({
  identifiers: testIdentifierGuard.array().max(maxTestIdentifiers),
});
export type TestIdentifiersConfig = z.infer<typeof testIdentifiersConfigGuard>;

export enum LogtoTenantConfigKey {
  AdminConsole = 'adminConsole',
  CloudConnection = 'cloudConnection',
  /** The URL to redirect when session not found in Sign-in Experience. */
  SessionNotFoundRedirectUrl = 'sessionNotFoundRedirectUrl',
  /** ID token configuration for extended claims. */
  IdToken = 'idToken',
  /** Tenant settings for OIDC claim formats. */
  OidcConformance = 'oidcConformance',
  /** Tenant-scoped rotation state for staged private signing key activation. */
  SigningKeyRotationState = 'signingKeyRotationState',
  /** Internal, ops-only override of the system message send-rate-limit policy. Not exposed by any API. */
  MessageRateLimitOverride = 'messageRateLimitOverride',
  /** Tenant-level switch for the OAuth Client ID Metadata Document feature. */
  Cimd = 'cimd',
  /** Built-in live preview and device flow demo. */
  DemoApps = 'demoApps',
  /** Emails and phone numbers with a fixed verification code. */
  TestIdentifiers = 'testIdentifiers',
}
export type LogtoTenantConfigType = {
  [LogtoTenantConfigKey.AdminConsole]: AdminConsoleData;
  [LogtoTenantConfigKey.CloudConnection]: CloudConnectionData;
  [LogtoTenantConfigKey.SessionNotFoundRedirectUrl]: { url: string };
  [LogtoTenantConfigKey.IdToken]: IdTokenConfig;
  [LogtoTenantConfigKey.OidcConformance]: OidcConformanceConfig;
  [LogtoTenantConfigKey.SigningKeyRotationState]: SigningKeyRotationState;
  [LogtoTenantConfigKey.MessageRateLimitOverride]: MessageRateLimitOverride;
  [LogtoTenantConfigKey.DemoApps]: DemoAppsConfig;
  [LogtoTenantConfigKey.Cimd]: CimdConfig;
  [LogtoTenantConfigKey.TestIdentifiers]: TestIdentifiersConfig;
};

export const logtoTenantConfigGuard: Readonly<{
  [key in LogtoTenantConfigKey]: ZodType<LogtoTenantConfigType[key]>;
}> = Object.freeze({
  [LogtoTenantConfigKey.AdminConsole]: adminConsoleDataGuard,
  [LogtoTenantConfigKey.CloudConnection]: cloudConnectionDataGuard,
  [LogtoTenantConfigKey.SessionNotFoundRedirectUrl]: z.object({ url: z.string() }),
  [LogtoTenantConfigKey.IdToken]: idTokenConfigGuard,
  [LogtoTenantConfigKey.OidcConformance]: oidcConformanceConfigGuard,
  [LogtoTenantConfigKey.SigningKeyRotationState]: signingKeyRotationStateGuard,
  [LogtoTenantConfigKey.MessageRateLimitOverride]: messageRateLimitOverrideGuard,
  [LogtoTenantConfigKey.DemoApps]: demoAppsConfigGuard,
  [LogtoTenantConfigKey.Cimd]: cimdConfigGuard,
  [LogtoTenantConfigKey.TestIdentifiers]: testIdentifiersConfigGuard,
});

/* --- Summary --- */
export type LogtoConfigKey =
  | LogtoOidcConfigKey
  | LogtoJwtTokenKey
  | LogtoActionKey
  | LogtoTenantConfigKey;
export type LogtoConfigType =
  | LogtoOidcConfigType
  | JwtCustomizerType
  | ActionType
  | LogtoTenantConfigType;
export type LogtoConfigGuard = typeof logtoOidcConfigGuard &
  typeof jwtCustomizerConfigGuard &
  typeof actionConfigGuard &
  typeof logtoTenantConfigGuard;

export const logtoConfigKeys: readonly LogtoConfigKey[] = Object.freeze([
  ...Object.values(LogtoOidcConfigKey),
  ...Object.values(LogtoJwtTokenKey),
  ...Object.values(LogtoActionKey),
  ...Object.values(LogtoTenantConfigKey),
]);

export const logtoConfigGuards: LogtoConfigGuard = Object.freeze({
  ...logtoOidcConfigGuard,
  ...jwtCustomizerConfigGuard,
  ...actionConfigGuard,
  ...logtoTenantConfigGuard,
});

export const oidcConfigKeysResponseGuard = oidcConfigKeyGuard.omit({ value: true }).merge(
  z.object({
    signingKeyAlgorithm: z.nativeEnum(SupportedSigningKeyAlgorithm).optional(),
    status: z.nativeEnum(OidcSigningKeyStatus).optional(),
    effectiveAt: z.number().optional(),
  })
);

export type OidcConfigKeysResponse = z.infer<typeof oidcConfigKeysResponseGuard>;

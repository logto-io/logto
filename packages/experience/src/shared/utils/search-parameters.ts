import { isCimdClientId } from '@logto/schemas';
import { type Nullable, type Optional, condString, isObject } from '@silverhand/essentials';

export const searchKeysCamelCase = Object.freeze(['organizationId', 'appId', 'uiLocales'] as const);

type SearchKeysCamelCase = (typeof searchKeysCamelCase)[number];

export const searchKeys = Object.freeze({
  /**
   * The key for specifying the organization ID that may be used to override the default settings.
   */
  organizationId: 'organization_id',
  /**
   * The current application ID.
   */
  appId: 'app_id',
  /**
   * The end-user's preferred languages, presented as a space-separated list of BCP47 language tags.
   * E.g. `en` or `en-US` or `en-US en`.
   */
  uiLocales: 'ui_locales',
} satisfies Record<SearchKeysCamelCase, string>);

/**
 * The `confirm_redirect_policy` sign-in parameter. It is stored in the session storage like
 * {@link searchKeys}, but it is not sent to the sign-in experience API.
 */
export const confirmRedirectPolicyKey = 'confirm_redirect_policy';

const replaceSearchParameters = (parameters: URLSearchParams) => {
  const parameterString = parameters.toString();
  const conditionalParamString = condString(parameterString && `?${parameterString}`);

  // Preserve the existing history state (e.g. React Router's location state) to avoid
  // losing in-progress flow data (like Continue page's interactionEvent) on page refresh.
  window.history.replaceState(
    window.history.state,
    '',
    window.location.pathname + conditionalParamString + window.location.hash
  );
};

/**
 * Get the values of the search keys that the URL no longer carries.
 *
 * A reload and a new authorization without these parameters have the same URL. The SSR payload
 * tells them apart: core renders it from the `_logto` cookie, which every authorization overwrites.
 * All tabs share that cookie, so when it belongs to another app, the values of this tab are kept.
 */
const getFlowParameters = (
  appId: Nullable<string>,
  isRedirectCallback: boolean
): Record<string, Optional<string>> => {
  const ssrParameters = isObject(logtoSsr) ? logtoSsr.signInExperience : undefined;
  // Core omits the app ID of a CIMD client from the cookie.
  const cookieAppId = appId && isCimdClientId(appId) ? undefined : (appId ?? undefined);

  if (isRedirectCallback || (ssrParameters && ssrParameters.appId !== cookieAppId)) {
    return {
      [searchKeys.organizationId]: sessionStorage.getItem(searchKeys.organizationId) ?? undefined,
      [searchKeys.uiLocales]: sessionStorage.getItem(searchKeys.uiLocales) ?? undefined,
    };
  }

  return {
    [searchKeys.organizationId]: ssrParameters?.organizationId,
    [searchKeys.uiLocales]: ssrParameters?.uiLocales,
  };
};

export const handleSearchParametersData = () => {
  const { search } = window.location;

  if (!search) {
    return;
  }

  const parameters = new URLSearchParams(search);
  // A social or SSO callback (`/callback/...?code=...`) resumes the same sign-in, so it keeps the
  // stored parameters.
  const isRedirectCallback = window.location.pathname.startsWith('/callback/');

  const flowParameters = getFlowParameters(parameters.get(searchKeys.appId), isRedirectCallback);

  // Store known search keys to the session storage and remove them from the URL to keep the URL
  // clean.
  for (const key of [
    ...Object.values(searchKeys),
    ...(isRedirectCallback ? [] : [confirmRedirectPolicyKey]),
  ]) {
    const value = parameters.get(key) ?? flowParameters[key];
    if (value) {
      sessionStorage.setItem(key, value);
      if (key !== searchKeys.appId) {
        // Keep app_id in the URL for resuming sessions
        parameters.delete(key);
      }
    } else if (key !== searchKeys.appId) {
      sessionStorage.removeItem(key);
    }
  }

  replaceSearchParameters(parameters);
};

export const removeSearchParameters = (keys: readonly string[]) => {
  const { search } = window.location;

  if (!search) {
    return;
  }

  const parameters = new URLSearchParams(search);
  const hasTargetParameter = keys.some((key) => parameters.has(key));

  if (!hasTargetParameter) {
    return;
  }

  for (const key of keys) {
    parameters.delete(key);
  }

  replaceSearchParameters(parameters);
};

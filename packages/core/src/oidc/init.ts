/* eslint-disable max-lines */
/* istanbul ignore file */
import assert from 'node:assert';
import { readFileSync } from 'node:fs';
import querystring from 'node:querystring';

import { logtoGoogleOneTapCookieKey } from '@logto/connector-kit';
import { UserScope, userClaims } from '@logto/core-kit';
import type { I18nKey } from '@logto/phrases';
import {
  customClientMetadataDefault,
  deviceDemoAppApplicationId,
  extraParamsObjectGuard,
  inSeconds,
  logtoCookieKey,
  logtoAcrValues,
  ExtraParamsKey,
  type Json,
} from '@logto/schemas';
import { conditional, deduplicateByKey, trySafe } from '@silverhand/essentials';
import { NotFoundError } from '@silverhand/slonik';
import { type i18n } from 'i18next';
import { type KoaContextWithOIDC, Provider, type ResourceServer, errors } from 'oidc-provider';
import getRawBody from 'raw-body';
import snakecaseKeys from 'snakecase-keys';

import { EnvSet } from '#src/env-set/index.js';
import { addOidcEventListeners } from '#src/event-listeners/index.js';
import { type LogtoConfigLibrary } from '#src/libraries/logto-config.js';
import koaAppSecretTranspilation from '#src/middleware/koa-app-secret-transpilation.js';
import koaAuditLog, { type WithLogContext } from '#src/middleware/koa-audit-log.js';
import koaBodyEtag from '#src/middleware/koa-body-etag.js';
import koaCimdIgnoreUnavailableUserScopes from '#src/middleware/koa-cimd-ignore-unavailable-user-scopes.js';
import koaCimdOfflineAccessConsentPrompt from '#src/middleware/koa-cimd-offline-access-consent-prompt.js';
import koaJwksCacheControl from '#src/middleware/koa-jwks-cache-control.js';
import koaOidcCookies from '#src/middleware/koa-oidc-cookies.js';
import koaOidcPostToGet from '#src/middleware/koa-oidc-post-to-get.js';
import koaOidcUnrecognizedRoute from '#src/middleware/koa-oidc-unrecognized-route.js';
import koaResourceParam from '#src/middleware/koa-resource-param.js';
import postgresAdapter from '#src/oidc/adapter.js';
import {
  buildInteractionPolicy,
  isAccountSelectionPending,
  isFreshAccountSignInPending,
  isOneTimeTokenConsentPending,
  selectAccountPrompt,
} from '#src/oidc/interaction-policy.js';
import {
  buildSharedExperienceCookie,
  buildConsentPromptUrl,
  buildLoginPromptUrl,
  buildSelectAccountPromptUrl,
  isOriginAllowed,
  isStepUpPrompt,
  readOptionalQueryString,
  readOptionalTheme,
  validateCustomClientMetadata,
} from '#src/oidc/utils.js';
import type Libraries from '#src/tenants/Libraries.js';
import type Queries from '#src/tenants/Queries.js';
import { i18next } from '#src/utils/i18n.js';

import { type SubscriptionLibrary } from '../libraries/subscription.js';
import koaTokenUsageGuard from '../middleware/koa-token-usage-guard.js';

import {
  appLevelAccessControlMetadataKey,
  assertUserHasApplicationAccessForOidc,
  extraClientMetadataKeys,
  hasAppLevelAccessControlChecked,
  markAppLevelAccessControlCheckedForOidcContext,
} from './application-access-control.js';
import { getExtraTokenClaimsForAuthenticationContext } from './authentication-context-claims.js';
import { assignCimdDefaultScope } from './cimd/default-scope.js';
import { buildClientIdMetadataDocumentFeature, shouldTreatAsCimdClient } from './cimd/index.js';
import { isOpenAiPluginClient } from './cimd/openai-plugin-client.js';
import { filterResourceScopesForTheCimdClient } from './cimd/resource-scopes.js';
import { getOidcScopesNoLongerAllowed } from './client-scope.js';
import defaults from './defaults.js';
import { deviceFlowConfig, defaultDeviceCodeTtl } from './device-flow.js';
import {
  getExtraTokenClaimsForJwtCustomization,
  getExtraTokenClaimsForOrganizationApiResource,
  getExtraTokenClaimsForTokenExchange,
} from './extra-token-claims.js';
import { getProviderFetchConfig } from './fetch.js';
import { registerGrants } from './grants/index.js';
import { installWildcardRedirectUriMatching } from './redirect-uri/index.js';
import { resolveIssuableResourceScopes } from './resolve-issuable-scopes.js';
import {
  findResource,
  findResourceScopes,
  getSharedResourceServerData,
  isReservedResource,
  isThirdPartyApplication,
  filterResourceScopesForTheThirdPartyApplication,
} from './resource.js';
import { getAcceptedUserClaims, getUserClaimsData } from './scope.js';

// Temporarily removed 'EdDSA' since it's not supported by browser yet
const supportedSigningAlgs = Object.freeze(['RS256', 'PS256', 'ES256', 'ES384', 'ES512'] as const);

// Routes where findAccount loads the browser session's account without rotating the session ID, so
// destroying the session removes its stored row. `resume` and `device_resume` rotate it first.
const sessionAccountRoutes = new Set(['authorization', 'code_verification']);

/**
 * CIMD organization access is grant-scoped, so a Grant must never serve more than one
 * authorization. The built-in device demo app also skips session grant reuse so every device
 * authorization goes through the explicit consent screen instead of silently reusing an earlier
 * preview grant.
 */
const canReuseSessionGrant = (envSet: EnvSet, clientId: string): boolean =>
  !shouldTreatAsCimdClient(envSet, clientId) && clientId !== deviceDemoAppApplicationId;

// Consent / authorization-stage routes where no single target organization is selected yet.
// All other routes fail closed into isolated token-route scope resolution for third-party and
// CIMD clients (including `pushed_authorization_request` and `device_authorization`, which call
// `getResourceServerInfo` via `checkResource` solely to validate resource indicators without
// persisting resource scopes).
export const consentAuthorizationRoutes: ReadonlySet<string> = new Set([
  'authorization',
  'resume',
  'code_verification',
  'device_resume',
]);

// While `prompt=select_account` (or its follow-up fresh sign-in / one-time token consent guard)
// is pending, skip loading the current account's existing grant so its access and scope checks do
// not throw (e.g. `access_denied`) before the user can choose or switch to another account.
const shouldDeferGrantLoad = (ctx: KoaContextWithOIDC) =>
  isAccountSelectionPending(ctx) ||
  isFreshAccountSignInPending(ctx) ||
  isOneTimeTokenConsentPending(ctx);

export default function initOidc(
  tenantId: string,
  envSet: EnvSet,
  queries: Queries,
  libraries: Libraries,
  logtoConfigs: LogtoConfigLibrary,
  subscription: SubscriptionLibrary
): Provider {
  const {
    resources: { findDefaultResource },
    users: { findUserById },
    organizations,
  } = queries;
  const logoutSource = readFileSync('static/html/logout.html', 'utf8');
  const logoutSuccessSource = readFileSync('static/html/post-logout/index.html', 'utf8');

  const cookieConfig = Object.freeze({
    sameSite: 'lax',
    path: '/',
    signed: true,
    overwrite: true,
  } as const);

  const findPersonalApiScopes = async (clientId: string, userId: string, indicator: string) => {
    const scopes = await libraries.users.findUserScopesForResourceIndicator(userId, indicator);
    const personalOnly = { includeOrganizationResourceScopes: false };

    return shouldTreatAsCimdClient(envSet, clientId)
      ? filterResourceScopesForTheCimdClient(queries, indicator, scopes, personalOnly)
      : filterResourceScopesForTheThirdPartyApplication(
          libraries,
          clientId,
          indicator,
          scopes,
          personalOnly
        );
  };

  const findOrganizationApiScopes = async (
    clientId: string,
    userId: string,
    indicator: string,
    organizationId?: string | readonly string[]
  ) => {
    const scopes = await queries.organizations.relations.usersRoles.getUserResourceScopes(
      userId,
      indicator,
      organizationId
    );
    const organizationOnly = { includeResourceScopes: false };

    return shouldTreatAsCimdClient(envSet, clientId)
      ? filterResourceScopesForTheCimdClient(queries, indicator, scopes, organizationOnly)
      : filterResourceScopesForTheThirdPartyApplication(
          libraries,
          clientId,
          indicator,
          scopes,
          organizationOnly
        );
  };

  const shouldRestrictToConsentedOrganizations = async ({
    treatAsCimdClient,
    hasConsentResult,
    existingGrantId,
  }: {
    treatAsCimdClient: boolean;
    hasConsentResult: boolean;
    existingGrantId: string | undefined;
  }) => {
    if (treatAsCimdClient) {
      return false;
    }

    if (hasConsentResult) {
      return true;
    }

    if (!existingGrantId) {
      return false;
    }

    const grant = await oidc.Grant.find(existingGrantId);
    return Boolean(grant?.getOIDCScope().split(' ').includes(UserScope.Organizations));
  };

  /**
   * The API scopes a registered third-party app enables for user consent on `indicator`: its
   * personal configuration, plus its organization configuration when the request asks for
   * `UserScope.Organizations`. Live roles are not read; token issuance trims by them.
   */
  const findEnabledConsentApiScopes = async (
    clientId: string,
    indicator: string,
    includeOrganizationScopes: boolean
  ) => {
    const {
      getApplicationUserConsentResourceScopes,
      getApplicationUserConsentOrganizationResourceScopes,
    } = libraries.applications;
    const [personalResources, organizationResources] = await Promise.all([
      getApplicationUserConsentResourceScopes(clientId),
      includeOrganizationScopes
        ? getApplicationUserConsentOrganizationResourceScopes(clientId)
        : [],
    ]);
    const findScopes = (resources: typeof personalResources) =>
      resources.find(({ resource }) => resource.indicator === indicator)?.scopes ?? [];

    return deduplicateByKey(
      [...findScopes(personalResources), ...findScopes(organizationResources)],
      'id'
    );
  };

  /**
   * Resolve consent/authorization-stage API scopes for third-party and CIMD clients.
   *
   * With dev features on, registered third-party apps offer every scope they enable (see
   * {@link findEnabledConsentApiScopes}). Otherwise this returns only personal scopes when
   * `requestsOrganizationsScope` is false, and else unions `(globalRoles ∩ personalConfig)` with
   * `(orgRoles(targetOrganizations) ∩ orgConfig)`, narrowing registered apps to consented
   * organizations on post-consent resume or repeat auth whose Grant already holds
   * `UserScope.Organizations`.
   */
  const findConsentStageApiScopes = async ({
    clientId,
    userId,
    indicator,
    organizationId,
    treatAsCimdClient,
    hasConsentResult,
    existingGrantId,
    requestsOrganizationsScope,
  }: {
    clientId: string;
    userId: string | undefined;
    indicator: string;
    organizationId: string | undefined;
    treatAsCimdClient: boolean;
    hasConsentResult: boolean;
    existingGrantId: string | undefined;
    requestsOrganizationsScope: boolean;
  }) => {
    if (!userId) {
      return [];
    }

    // Registered third-party apps offer every API scope they enable, regardless of live roles, so a
    // scope the user gains a role for later is already consented and an organization-only approval
    // never stands in for a personal one.
    // DEV: Incremental organization consent
    if (EnvSet.values.isDevFeaturesEnabled && !treatAsCimdClient) {
      return findEnabledConsentApiScopes(clientId, indicator, requestsOrganizationsScope);
    }

    if (!requestsOrganizationsScope) {
      return findPersonalApiScopes(clientId, userId, indicator);
    }

    const restrictToConsentedOrganizations = await shouldRestrictToConsentedOrganizations({
      treatAsCimdClient,
      hasConsentResult,
      existingGrantId,
    });
    const targetOrganizations = restrictToConsentedOrganizations
      ? await queries.applications.userConsentOrganizations.findOrganizationIds(
          clientId,
          userId,
          organizationId
        )
      : organizationId;

    const [personalScopes, organizationScopes] = await Promise.all([
      findPersonalApiScopes(clientId, userId, indicator),
      findOrganizationApiScopes(clientId, userId, indicator, targetOrganizations),
    ]);

    return deduplicateByKey([...personalScopes, ...organizationScopes], 'id');
  };
  /**
   * Resolve consent/authorization-stage scopes of reserved resources (such as
   * `ReservedResource.Organization`) for third-party and CIMD clients.
   */
  const findConsentStageReservedScopes = async ({
    clientId,
    userId,
    indicator,
    organizationId,
    treatAsCimdClient,
    requestsOrganizationsScope,
  }: {
    clientId: string;
    userId: string | undefined;
    indicator: string;
    organizationId: string | undefined;
    treatAsCimdClient: boolean;
    requestsOrganizationsScope: boolean;
  }): Promise<ReadonlyArray<{ name: string }>> => {
    // Offer the org scopes the app enables, and none when the request lacks
    // `UserScope.Organizations` (`organization_id` alone only brands the sign-in), matching what
    // the incremental consent submission grants.
    // DEV: Incremental organization consent
    if (EnvSet.values.isDevFeaturesEnabled && !treatAsCimdClient) {
      return requestsOrganizationsScope
        ? libraries.applications.getApplicationUserConsentOrganizationScopes(clientId)
        : [];
    }

    const scopes = await findResourceScopes({
      queries,
      libraries,
      indicator,
      findFromOrganizations: true,
      organizationId,
      applicationId: clientId,
      userId,
    });

    return treatAsCimdClient
      ? filterResourceScopesForTheCimdClient(queries, indicator, scopes)
      : filterResourceScopesForTheThirdPartyApplication(libraries, clientId, indicator, scopes);
  };

  const getResourceServerInfoCore = async ({
    indicator,
    clientId,
    userId,
    organizationId,
    grantIssuedAt,
    route = '',
    hasConsentResult,
    existingGrantId,
    requestsOrganizationsScope,
  }: {
    indicator: string;
    clientId: string | undefined;
    userId: string | undefined;
    organizationId: string | undefined;
    grantIssuedAt: number | undefined;
    route: string | undefined;
    hasConsentResult: boolean;
    existingGrantId: string | undefined;
    requestsOrganizationsScope: boolean;
  }): Promise<Pick<ResourceServer, 'accessTokenFormat' | 'jwt' | 'accessTokenTTL' | 'scope'>> => {
    /**
     * Built-in device demo app is unremovable and uses Device Flow without `redirect_uri`
     * protection; never allow it to obtain API resource access tokens on any tenant.
     */
    if (clientId === deviceDemoAppApplicationId) {
      throw new errors.InvalidTarget('device demo app is not allowed to request API resources');
    }

    const resourceServer = await findResource(queries, indicator);

    if (!resourceServer) {
      throw new errors.InvalidTarget();
    }

    const { accessTokenTtl: accessTokenTTL } = resourceServer;
    const treatAsCimdClient = shouldTreatAsCimdClient(envSet, clientId);
    const isThirdParty =
      treatAsCimdClient ||
      (clientId !== undefined && (await isThirdPartyApplication(queries, clientId)));

    if (isThirdParty && clientId) {
      if (!consentAuthorizationRoutes.has(route)) {
        const resolvedScopes = await resolveIssuableResourceScopes({
          envSet,
          queries,
          libraries,
          clientId,
          userId,
          indicator,
          organizationId,
          grantIssuedAt,
        });

        return {
          ...getSharedResourceServerData(envSet),
          accessTokenTTL,
          scope: resolvedScopes.join(' '),
        };
      }

      if (!isReservedResource(indicator)) {
        const resolvedScopes = await findConsentStageApiScopes({
          clientId,
          userId,
          indicator,
          organizationId,
          treatAsCimdClient,
          hasConsentResult,
          existingGrantId,
          requestsOrganizationsScope,
        });

        return {
          ...getSharedResourceServerData(envSet),
          accessTokenTTL,
          scope: resolvedScopes.map(({ name }) => name).join(' '),
        };
      }

      const reservedScopes = await findConsentStageReservedScopes({
        clientId,
        userId,
        indicator,
        organizationId,
        treatAsCimdClient,
        requestsOrganizationsScope,
      });

      return {
        ...getSharedResourceServerData(envSet),
        accessTokenTTL,
        scope: reservedScopes.map(({ name }) => name).join(' '),
      };
    }

    const scopes = await findResourceScopes({
      queries,
      libraries,
      indicator,
      findFromOrganizations: true,
      organizationId,
      applicationId: clientId,
      userId,
    });

    return {
      ...getSharedResourceServerData(envSet),
      accessTokenTTL,
      scope: scopes.map(({ name }) => name).join(' '),
    };
  };

  // Do NOT deconstruct variables from `envSet` earlier, since we might reload `envSet` on the fly,
  // and keeping the reference of the `envSet` object helps dynamically update oidc provider configs.
  const oidc = new Provider(envSet.oidc.issuer, {
    adapter: postgresAdapter.bind(null, envSet, queries),
    // The provider's `error_handler.js` only calls `renderError` when the request prefers HTML, and
    // sets the same body otherwise. Its `authorization_error_handler.js` calls it for any `Accept`.
    // Either way the object reaches `koaOidcErrorHandler`, the one place that decides the format,
    // unless `koaCompress` has already compressed a large one (see the handler's known limit).
    //
    // See https://github.com/panva/node-oidc-provider/blob/37d0a6cfb3c618141a44cbb904ce45659438f821/lib/shared/error_handler.js#L48-L55
    renderError: (ctx, out, _error) => {
      ctx.body = out;
    },
    cookies: {
      keys: envSet.oidc.cookieKeys,
      long: cookieConfig,
      short: cookieConfig,
    },
    jwks: {
      keys: envSet.oidc.privateJwks,
    },
    /**
     * Clients that skip the adapter's metadata force-write (e.g. CIMD) fall back to the
     * built-in `RS256` default, which EC-keystore tenants cannot sign. Align the default
     * with the tenant signing key; RSA tenants keep the built-in `RS256`.
     */
    ...conditional(
      envSet.oidc.jwkSigningAlg && {
        clientDefaults: {
          id_token_signed_response_alg: envSet.oidc.jwkSigningAlg,
        },
      }
    ),
    enabledJWA: {
      authorizationSigningAlgValues: [...supportedSigningAlgs],
      userinfoSigningAlgValues: [...supportedSigningAlgs],
      idTokenSigningAlgValues: [...supportedSigningAlgs],
      introspectionSigningAlgValues: [...supportedSigningAlgs],
    },
    conformIdTokenClaims: false,
    ...getProviderFetchConfig(),
    // In oidc-provider v9, `jwks_uri` and `sector_identifier_uri` default to no limit.
    fetchResponseBodyLimits: {
      'client_id metadata document': 5 * 1024,
      jwks_uri: 64 * 1024,
      sector_identifier_uri: 64 * 1024,
    },
    features: {
      userinfo: { enabled: true },
      revocation: { enabled: true },
      introspection: { enabled: true },
      devInteractions: { enabled: false },
      clientCredentials: { enabled: true },
      /**
       * The upstream enables DPoP by default since v9. Keep it off to preserve the behavior of
       * the previous oidc-provider version until Logto officially supports DPoP.
       */
      dPoP: { enabled: false },
      backchannelLogout: { enabled: true },
      deviceFlow: deviceFlowConfig,
      ...buildClientIdMetadataDocumentFeature(envSet, queries),
      rpInitiatedLogout: {
        logoutSource: (ctx, form) => {
          // eslint-disable-next-line no-template-curly-in-string
          ctx.body = logoutSource.replace('${form}', form);
        },
        postLogoutSuccessSource(ctx) {
          // eslint-disable-next-line no-restricted-syntax -- detect if i18n is available in the context @see {koaI18next middleware}
          const i18n = 'i18n' in ctx ? (ctx.i18n as i18n) : i18next;

          ctx.body = logoutSuccessSource.replace(
            // eslint-disable-next-line no-template-curly-in-string
            '${message}',
            i18n.t<string, I18nKey>('oidc.logout_success')
          );
        },
      },
      // https://github.com/panva/node-oidc-provider/blob/main/docs/README.md#featuresresourceindicators
      resourceIndicators: {
        enabled: true,
        defaultResource: async (_ctx, client) => {
          if (client.clientId === deviceDemoAppApplicationId) {
            // eslint-disable-next-line @typescript-eslint/no-non-null-assertion -- Matches oidc-provider's default implementation returning `undefined`.
            return undefined!;
          }

          const resource = await findDefaultResource();
          // The default implementation returns `undefined` - https://github.com/panva/node-oidc-provider/blob/0c52469f08b0a4a1854d90a96546a3f7aa090e5e/lib/helpers/defaults.js#L195
          // eslint-disable-next-line @typescript-eslint/no-non-null-assertion
          return resource?.indicator ?? undefined!;
        },
        // Disable the auto use of authorization_code granted resource feature
        useGrantedResource: () => false,
        getResourceServerInfo: async (ctx, indicator) => {
          const { client, params, session, entities, route, result } = ctx.oidc;
          const userId = session?.accountId ?? entities.Account?.accountId;
          const organizationId =
            typeof params?.organization_id === 'string' ? params.organization_id : undefined;
          const requestsOrganizationsScope =
            typeof params?.scope === 'string' &&
            params.scope.split(' ').includes(UserScope.Organizations);

          return getResourceServerInfoCore({
            indicator,
            clientId: client?.clientId,
            userId,
            organizationId,
            grantIssuedAt: entities.Grant?.iat,
            route,
            hasConsentResult: Boolean(result?.consent),
            existingGrantId: conditional(client && session?.grantIdFor(client.clientId)),
            requestsOrganizationsScope,
          });
        },
      },
    },
    issueRefreshToken: (_, client, code) => {
      if (!client.grantTypeAllowed('refresh_token')) {
        return false;
      }

      return (
        code.scopes.has('offline_access') ||
        (client.applicationType === 'web' && Boolean(client.metadata().alwaysIssueRefreshToken))
      );
    },
    interactions: {
      // Evaluate `acr_values` and `max_age` strictly and route step-up prompts; without the policy
      // the provider ignores `acr_values`, which OIDC treats as voluntary.
      policy: buildInteractionPolicy({ envSet, queries, libraries }),
      url: async (ctx, { params: { client_id: appId }, prompt }) => {
        const params = trySafe(() => extraParamsObjectGuard.parse(ctx.oidc.params ?? {})) ?? {};
        const resolvedAppId = readOptionalQueryString(appId);
        const sharedParams = {
          appId: resolvedAppId,
          organizationId: params.organization_id,
          uiLocales: params.ui_locales,
          theme: readOptionalTheme(params.theme),
        };

        /**
         * A CIMD identifier can span 2048 characters — omitting `appId` keeps the URL out of a
         * second browser cookie, and with no per-application overrides to resolve, the cookie
         * consumers (experience SSR, verification-code template context) fall back to the
         * tenant default sign-in experience without any application lookup.
         */
        const cookieParams = shouldTreatAsCimdClient(envSet, resolvedAppId)
          ? { ...sharedParams, appId: undefined }
          : sharedParams;

        const isLoginPrompt = prompt.name === 'login';

        // Cookies are required to apply the correct server-side rendering. The login prompt also
        // writes the entry guard's step-up hint here, before the SPA loads, so a normal entry page
        // does not need a second interaction read. Core still enforces the route allow-list.
        ctx.cookies.set(
          logtoCookieKey,
          JSON.stringify({
            ...buildSharedExperienceCookie(cookieParams),
            ...(isLoginPrompt && { isStepUp: isStepUpPrompt(prompt.details) }),
          }),
          {
            sameSite: 'lax',
            overwrite: true,
            httpOnly: false,
          }
        );

        if (params[ExtraParamsKey.GoogleOneTapCredential]) {
          ctx.cookies.set(
            logtoGoogleOneTapCookieKey,
            params[ExtraParamsKey.GoogleOneTapCredential],
            {
              sameSite: 'lax',
              overwrite: true,
              httpOnly: false,
              maxAge: 10 * 1000, // 10s
            }
          );
        }

        switch (prompt.name) {
          // Single-session account selection: lets the user continue with the active session or
          // sign in with another account (which signs out and replaces the active session).
          case selectAccountPrompt: {
            return '/' + buildSelectAccountPromptUrl(sharedParams);
          }

          case 'login': {
            // Third-party and CIMD clients usually show the consent screen after sign-in, which
            // already holds the session open. Re-authentication with an existing grant can skip
            // consent and redirect right away; that falls back to the default behavior.
            const { [ExtraParamsKey.ConfirmRedirectPolicy]: confirmRedirectPolicy, ...rest } =
              params;
            const shouldDropConfirmRedirect =
              confirmRedirectPolicy !== undefined &&
              resolvedAppId !== undefined &&
              (await isThirdPartyApplication(queries, resolvedAppId));

            return (
              '/' +
              buildLoginPromptUrl(
                shouldDropConfirmRedirect ? rest : params,
                sharedParams,
                prompt.details
              )
            );
          }

          case 'consent': {
            return '/' + buildConsentPromptUrl(appId);
          }

          default: {
            throw new Error(`Prompt not supported: ${prompt.name}`);
          }
        }
      },
    },
    loadExistingGrant: async (ctx) => {
      const { account, client, provider, result, session } = ctx.oidc;
      const treatAsCimdClient = shouldTreatAsCimdClient(envSet, client?.clientId);
      /**
       * The `result.consent.grantId` branch stays: it is this same authorization's grant on the
       * post-consent resume.
       */
      const grantId =
        // eslint-disable-next-line @typescript-eslint/prefer-nullish-coalescing -- Keep oidc-provider's default loadExistingGrant fallback semantics.
        result?.consent?.grantId ||
        (client &&
          canReuseSessionGrant(envSet, client.clientId) &&
          session?.grantIdFor(client.clientId));

      if (!grantId || shouldDeferGrantLoad(ctx)) {
        return;
      }

      const shouldCheckApplicationAccess =
        account &&
        client &&
        /**
         * Application-level access control only applies to registered applications; the
         * access-control library's fallback lookup would query the applications table with the
         * CIMD identifier URL and deny on not-found.
         */
        !treatAsCimdClient &&
        !hasAppLevelAccessControlChecked(result, client.clientId, account.accountId);

      if (shouldCheckApplicationAccess) {
        await assertUserHasApplicationAccessForOidc(
          libraries.applicationAccessControl,
          client.clientId,
          account.accountId,
          client.metadata().appLevelAccessControlEnabled
        );
        markAppLevelAccessControlCheckedForOidcContext(
          ctx.oidc,
          client.clientId,
          account.accountId
        );
      }

      const grant = await provider.Grant.find(String(grantId));

      /**
       * The resume and device verification stacks reload the client but never re-run
       * `check_scope`, and the consent prompt counts scopes already in the Grant as encountered.
       * Reject the way a new authorization request for the same scopes would be.
       */
      const scopesNoLongerAllowed = getOidcScopesNoLongerAllowed(
        grant,
        client,
        ctx.oidc.requestParamScopes
      );

      if (scopesNoLongerAllowed.length > 0) {
        throw new errors.InvalidScope(
          'requested scope is no longer allowed for the client',
          scopesNoLongerAllowed.join(' ')
        );
      }

      return grant;
    },
    extraParams: {
      ...Object.fromEntries(Object.values(ExtraParamsKey).map((key) => [key, null])),
      // DEV: Default scope for CIMD clients
      ...(EnvSet.values.isDevFeaturesEnabled && { scope: assignCimdDefaultScope(envSet) }),
    },
    extraTokenClaims: async (ctx, token) => {
      const authenticationContextClaims = getExtraTokenClaimsForAuthenticationContext(ctx, token);
      const [tokenExchangeClaims, organizationApiResourceClaims, jwtCustomizedClaims] =
        await Promise.all([
          getExtraTokenClaimsForTokenExchange(ctx, token),
          getExtraTokenClaimsForOrganizationApiResource(ctx, token, { envSet, queries }),
          getExtraTokenClaimsForJwtCustomization(
            // eslint-disable-next-line no-restricted-syntax -- see `oidc.use(koaAuditLog(queries))` below;
            ctx as KoaContextWithOIDC & WithLogContext,
            token,
            {
              envSet,
              queries,
              libraries,
              logtoConfigs,
            }
          ),
        ]);

      if (
        !authenticationContextClaims &&
        !organizationApiResourceClaims &&
        !jwtCustomizedClaims &&
        !tokenExchangeClaims
      ) {
        return;
      }

      return {
        ...tokenExchangeClaims,
        ...organizationApiResourceClaims,
        ...authenticationContextClaims,
        ...jwtCustomizedClaims,
      };
    },
    extraClientMetadata: {
      properties: [...extraClientMetadataKeys],
      validator: (_, key, value) => {
        if (key === appLevelAccessControlMetadataKey) {
          if (value === undefined) {
            return;
          }

          if (typeof value !== 'boolean') {
            throw new errors.InvalidClientMetadata(appLevelAccessControlMetadataKey);
          }

          return;
        }

        validateCustomClientMetadata(key, value);
      },
    },
    // https://github.com/panva/node-oidc-provider/blob/main/recipes/client_based_origins.md
    /**
     * Use `ctx.URL.origin` (`protocol://host`) instead of `ctx.request.origin` — in Koa 3 the
     * latter returns the request's `Origin` header, which would degenerate this check into
     * allow-all. `ctx.URL.origin` behaves identically on both Koa majors.
     */
    clientBasedCORS: (ctx, origin, client) =>
      ctx.URL.origin === origin || isOriginAllowed(origin, client.metadata(), client.redirectUris),
    // https://github.com/panva/node-oidc-provider/blob/main/recipes/claim_configuration.md
    // Note node-provider will append `claims` here to the default claims instead of overriding
    claims:
      // The provider only puts a claim into the ID token when some granted scope lists it (or the
      // request asks for it through `claims` / `acr_values` / `max_age`). Listing the
      // authentication context under `openid` makes every ID token carry `acr`, `amr`, and
      // `auth_time` from the session, and advertises them in `claims_supported`.
      { ...userClaims, openid: ['sub', 'acr', 'amr', 'auth_time'] },
    // Advertise the Logto ACR classes as `acr_values_supported`; the provider also re-adds the
    // built-in `acr` claim to `claims_supported` once at least one value is configured.
    acrValues: [...logtoAcrValues],
    // https://github.com/panva/node-oidc-provider/tree/main/docs#findaccount
    findAccount: async ({ oidc }, sub) => {
      const user = await findUserById(sub).catch((error: unknown) => {
        if (!(error instanceof NotFoundError)) {
          throw new errors.InvalidGrant('user not found');
        }
      });

      if (!user || user.isSuspended) {
        const { route, session, provider } = oidc;
        if (sessionAccountRoutes.has(route) && session?.accountId === sub) {
          // Returning undefined skips grant loading, but the login policy still checks the
          // session's accountId. Replace the whole session so no stale grant or ACR is reused.
          await session.destroy();
          const anonymousSession = new provider.Session();
          // eslint-disable-next-line @silverhand/fp/no-mutating-assign -- replace the provider's mutable session for the rest of this request
          Object.assign(oidc, { session: anonymousSession });
          oidc.entity('Session', anonymousSession);
          return;
        }

        throw new errors.InvalidGrant(user ? 'user is suspended' : 'user not found');
      }

      return {
        accountId: sub,
        /**
         * The third argument `_claims` is not used since
         * [Claims Parameter](https://github.com/panva/node-oidc-provider/tree/main/docs#featuresclaimsparameter)
         * is not enabled.
         */
        claims: async (use, scope, _claims, rejected) => {
          assert(
            use === 'id_token' || use === 'userinfo',
            'use should be either `id_token` or `userinfo`'
          );

          // Get the ID token config to determine which extended claims are enabled
          const idTokenConfig =
            use === 'id_token' ? await queries.logtoConfigs.getIdTokenConfig() : undefined;

          const acceptedClaims = getAcceptedUserClaims({
            use,
            scope,
            rejected,
            enabledExtendedIdTokenClaims: idTokenConfig?.enabledExtendedClaims,
          });

          const oidcConformanceConfig = acceptedClaims.includes('updated_at')
            ? await logtoConfigs.getOidcConformanceConfig()
            : undefined;

          return snakecaseKeys(
            {
              /**
               * The manual `sub` assignment is required because:
               * 1. TypeScript will complain since `Object.fromEntries()` has a fixed key type `string`
               * 2. Scope `openid` is removed from `UserScope` enum
               */
              sub,
              ...Object.fromEntries(
                await getUserClaimsData(user, acceptedClaims, {
                  userLibrary: libraries.users,
                  organizationQueries: organizations,
                  updatedAtInSeconds: oidcConformanceConfig?.updatedAtInSeconds ?? false,
                })
              ),
            },
            {
              deep: false,
            }
          );
        },
      };
    },
    ttl: {
      /**
       * [OIDC Provider Default Settings](https://github.com/panva/node-oidc-provider/blob/main/docs/README.md#ttl)
       */
      IdToken: (_ctx, _token, client) => {
        const { idTokenTtl } = client.metadata();

        return idTokenTtl ?? customClientMetadataDefault.idTokenTtl;
      },
      RefreshToken: (ctx, token, client) => {
        const defaultTtl = defaults.refreshTokenTtl(ctx, token, client);

        if (defaultTtl !== undefined) {
          return defaultTtl;
        }

        /**
         * A CIMD document declares its own `application_type` and auth method, so the default
         * branch above can't be trusted to apply. Keep the expiration from the first issuance on
         * every CIMD rotation, so the configured lifetime stays fixed.
         */
        const { RotatedRefreshToken: rotatedRefreshToken } = ctx.oidc.entities;
        if (rotatedRefreshToken && shouldTreatAsCimdClient(envSet, client.clientId)) {
          return rotatedRefreshToken.remainingTTL;
        }

        /** Customized logic for Refresh Token TTL */
        const { refreshTokenTtlInDays, refreshTokenTtl } = client.metadata();

        if (refreshTokenTtlInDays !== undefined) {
          return refreshTokenTtlInDays * inSeconds.oneDay;
        }

        return (
          refreshTokenTtl ?? customClientMetadataDefault.refreshTokenTtlInDays * inSeconds.oneDay
        );
      },
      AccessToken: (ctx, token) => {
        if (token.resourceServer) {
          return token.resourceServer.accessTokenTTL ?? 60 * 60; // 1 hour in seconds
        }

        return 60 * 60; // 1 hour in seconds
      },
      DeviceCode: defaultDeviceCodeTtl,
      Interaction: 3600 /* 1 hour in seconds */,
      Session: envSet.oidc.sessionTtl ?? defaults.sessionTtl /* 14 days in seconds */,
      // Set this to the longest allowed duration of the refresh token
      Grant: 180 * 3600 * 24 /* 180 days in seconds */,
    },
    rotateRefreshToken: (ctx) => {
      const { Client: client } = ctx.oidc.entities;

      // Directly return false only when `rotateRefreshToken` has been explicitly set to `false`.
      if (
        !(client?.metadata().rotateRefreshToken ?? customClientMetadataDefault.rotateRefreshToken)
      ) {
        return false;
      }

      /**
       * These clients can refresh with or without a client assertion. The default rule keeps the
       * token after a signed refresh, so a leaked copy would stay redeemable without an assertion.
       */
      if (client && isOpenAiPluginClient(client.clientId)) {
        return true;
      }

      return defaults.rotateRefreshToken(ctx);
    },
    pkce: {
      required: (ctx, client) => {
        return client.clientAuthMethod !== 'client_secret_basic';
      },
    },
  });

  installWildcardRedirectUriMatching(oidc);
  addOidcEventListeners(tenantId, oidc, queries, libraries.hooks.triggerEvent);
  registerGrants(oidc, envSet, queries, libraries);

  // Register first so all downstream cookie operations go through the rebound instance
  oidc.use(koaOidcCookies(oidc));

  // Provide audit log context for event listeners
  oidc.use(koaAuditLog(queries));
  /**
   * `oidc-provider` [strictly checks](https://github.com/panva/node-oidc-provider/blob/6a0bcbcd35ed3e6179e81f0ab97a45f5e4e58f48/lib/shared/selective_body.js#L11)
   * the `content-type` header for further processing.
   *
   * It will [directly use the `ctx.req.body` or `ctx.request.body` for parsing](https://github.com/panva/node-oidc-provider/blob/6a0bcbcd35ed3e6179e81f0ab97a45f5e4e58f48/lib/shared/selective_body.js#L39)
   * so there's no need to change the raw request body if we parse the JSON here.
   *
   * However, this is not recommended for other routes rather since it causes a header-body format mismatch.
   */
  oidc.use(async (ctx, next) => {
    const jsonContentType = 'application/json';
    const formUrlEncodedContentType = 'application/x-www-form-urlencoded';
    const nullByte = String.fromCodePoint(0);

    // Replicate the behavior of `oidc-provider` for parsing the request body
    if (ctx.req.readable) {
      const charset = ctx.headers['content-type']
        ?.split(';')
        .map((part) => part.trim().split('='))
        .find(([key]) => key?.trim() === 'charset')?.[1];

      const body = await getRawBody(ctx.req, {
        length: ctx.request.length,
        limit: '56kb',
        encoding: charset ?? 'utf8',
      });

      // Reject null bytes: they are invalid in request bodies and, once parsed, a value can reach
      // the `jsonb` audit log column, which PostgreSQL rejects (error `22P05`) and surfaces as a 500
      // instead of a clean client error. `InvalidRequest` is rendered as a 400 by `koaOidcErrorHandler`.
      if (body.includes(nullByte)) {
        throw new errors.InvalidRequest('null bytes are not allowed in the request body');
      }

      // WARNING: [Registration actions](https://github.com/panva/node-oidc-provider/blob/6a0bcbcd35ed3e6179e81f0ab97a45f5e4e58f48/lib/actions/registration.js#L4) are using
      // 'application/json' for body parsing. Update relatively when we enable that feature.
      if (ctx.is(jsonContentType)) {
        ctx.headers['content-type'] = formUrlEncodedContentType;
        // eslint-disable-next-line no-restricted-syntax
        ctx.request.body = trySafe(() => JSON.parse(body) as Json);
      } else if (ctx.is(formUrlEncodedContentType)) {
        /**
         * `querystring.parse()` only produces string/string[] values at runtime — its
         * `ParsedUrlQuery` return type marks values as possibly `undefined` merely by the
         * index-signature convention. Narrow that away so the JSON-typed `Request.body`
         * (from koa-body) accepts the assignment.
         */
        // eslint-disable-next-line no-restricted-syntax
        ctx.request.body = querystring.parse(body) as Record<string, string | string[]>;
      }
    }

    return next();
  });

  /**
   * Register before `koaOidcPostToGet()` so it observes the restored POST method and keeps
   * ETag/304 semantics off forwarded POST requests — they only apply to real GET requests.
   */
  oidc.use(koaBodyEtag());
  oidc.use(koaOidcPostToGet());
  // Register after `koaOidcPostToGet()` so form POST authorization requests are covered too.
  oidc.use(koaCimdOfflineAccessConsentPrompt(envSet, queries));
  // DEV: Ignore unavailable user scopes
  if (EnvSet.values.isDevFeaturesEnabled) {
    oidc.use(koaCimdIgnoreUnavailableUserScopes(envSet, queries));
  }
  /**
   * Check if the request URL contains comma separated `resource` query parameter. If yes, split the values and
   * reconstruct the URL with multiple `resource` query parameters.
   * E.g. `?resource=foo,bar` => `?resource=foo&resource=bar`
   */
  oidc.use(koaResourceParam());

  oidc.use(koaAppSecretTranspilation(queries));
  oidc.use(koaJwksCacheControl());

  if (EnvSet.values.isCloud) {
    oidc.use(koaTokenUsageGuard(subscription));
  }

  // Register last so it splices directly around the provider's internal router
  oidc.use(koaOidcUnrecognizedRoute());

  return oidc;
}
/* eslint-enable max-lines */

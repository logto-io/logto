import { ReservedScope, UserScope } from '@logto/core-kit';
import type { CreateApplication } from '@logto/schemas';
import {
  ApplicationType,
  accountCenterApplicationId,
  adminConsoleApplicationId,
  demoAppApplicationId,
  deviceDemoAppApplicationId,
} from '@logto/schemas';
import { appendPath, tryThat, conditional } from '@silverhand/essentials';
import { addSeconds } from 'date-fns';
import type { AdapterFactory, AllClientMetadata } from 'oidc-provider';
import { errors } from 'oidc-provider';
import snakecaseKeys from 'snakecase-keys';

import { EnvSet } from '#src/env-set/index.js';
import { getTenantUrls } from '#src/env-set/utils.js';
import { getDemoAppsConfig, isDemoAppAllowedForTenant } from '#src/libraries/demo-apps.js';
import type Queries from '#src/tenants/Queries.js';

import { appLevelAccessControlMetadataKey } from './application-access-control.js';
import { shouldTreatAsCimdClient } from './cimd/index.js';
import { getConstantClientMetadata } from './utils.js';

/**
 * Append `redirect_uris` and `post_logout_redirect_uris` for Admin Console
 * as Admin Console is attached to the admin tenant in OSS and its endpoints are dynamic (from env variable).
 */
const transpileMetadata = (clientId: string, data: AllClientMetadata): AllClientMetadata => {
  if (clientId !== adminConsoleApplicationId) {
    return data;
  }

  const { adminUrlSet, cloudUrlSet } = EnvSet.values;

  const urls = [
    ...adminUrlSet.deduplicated().map((url) => appendPath(url, '/console')),
    ...cloudUrlSet.deduplicated(),
  ];

  return {
    ...data,
    redirect_uris: [
      ...(data.redirect_uris ?? []),
      ...urls.map((url) => appendPath(url, '/callback').href),
    ],
    post_logout_redirect_uris: [...(data.post_logout_redirect_uris ?? []), ...urls.map(String)],
  };
};

const buildDemoAppClientMetadata = (envSet: EnvSet): AllClientMetadata => {
  const urlStrings = getTenantUrls(envSet.tenantId, EnvSet.values, envSet.endpoint).map(
    (url) => appendPath(url, '/demo-app').href
  );

  return {
    ...getConstantClientMetadata(envSet, ApplicationType.SPA),
    client_id: demoAppApplicationId,
    client_name: 'Live Preview',
    redirect_uris: urlStrings,
    post_logout_redirect_uris: urlStrings,
  };
};

/**
 * Built-in device demo app is restricted to basic OIDC scopes because Device Flow does not
 * validate a `redirect_uri` — an unrestricted built-in client could be abused to request
 * sensitive user scopes or organization access on any tenant.
 */
const deviceDemoAppAllowedScopes = [
  ReservedScope.OpenId,
  ReservedScope.OfflineAccess,
  UserScope.Profile,
  UserScope.Email,
] as const;

/**
 * Real device flow clients (TVs, CLIs) cannot perform RP-Initiated Logout because they have no
 * browser redirect capability — they can only revoke tokens locally.
 *
 * However, since this demo app runs in a browser to simulate a device, we register
 * `post_logout_redirect_uris` so the "Sign out" button can end the OIDC session and redirect back,
 * providing a smooth demo experience.
 */
const buildDeviceDemoAppClientMetadata = (envSet: EnvSet): AllClientMetadata => {
  const urlStrings = getTenantUrls(envSet.tenantId, EnvSet.values, envSet.endpoint).map(
    (url) => appendPath(url, '/device-demo-app').href
  );

  return {
    ...getConstantClientMetadata(envSet, ApplicationType.Native, { isDeviceFlow: true }),
    client_id: deviceDemoAppApplicationId,
    client_name: 'Device Flow Preview',
    scope: deviceDemoAppAllowedScopes.join(' '),
    post_logout_redirect_uris: urlStrings,
  };
};

const buildAccountCenterClientMetadata = (envSet: EnvSet): AllClientMetadata => {
  const urlStrings = getTenantUrls(envSet.tenantId, EnvSet.values, envSet.endpoint).map(
    (url) => appendPath(url, '/account').href
  );

  return {
    ...getConstantClientMetadata(envSet, ApplicationType.SPA),
    client_id: accountCenterApplicationId,
    client_name: 'Account Center',
    redirect_uris: urlStrings,
    post_logout_redirect_uris: urlStrings,
    alwaysIssueRefreshToken: true,
  };
};

/**
 * Restrict third-party client OP scopes to the app-level enabled user claims scopes
 *
 * client OP scopes include:
 * - OIDC scopes: openid, offline_access
 * - custom scopes: @see {@link https://github.com/panva/node-oidc-provider/blob/main/docs/README.md#scopes}
 * - scopes defined in user claims: @see {@link https://github.com/panva/node-oidc-provider/blob/main/docs/README.md#claims}
 *
 * @remark
 * We use the client metadata scope metadata to restrict the third-party client scopes,
 *
 * - @see {@link https://github.com/panva/node-oidc-provider/blob/main/docs/README.md#clients}
 * - client metadata scope must be a valid OP scope, otherwise a invalid metadata error will be thrown. @see{@link https://github.com/panva/node-oidc-provider/blob/main/lib/helpers/client_schema.js#L626}
 * - resource scopes (including Logto organization scopes) are not include in the OP scope, it won't be validate by the client metadata scope as well. @see {@link https://github.com/panva/node-oidc-provider/blob/main/lib/actions/authorization/check_scope.js#L47}
 * - resource scopes (including Logto organization scopes) will be filtered in the resource server's scopes fetching method. @see {@link https://github.com/panva/node-oidc-provider/blob/main/docs/README.md#getresourceserverinfo}
 *
 * Auth request will be rejected if the requested scopes are not included in the client scope metadata.
 */
const getThirdPartyClientScopes = async (
  { userConsentUserScopes }: Queries['applications'],
  applicationId: string
) => {
  const availableUserScopes = await userConsentUserScopes.findAllByApplicationId(applicationId);
  const clientScopes = ['openid', 'offline_access', ...availableUserScopes];

  // ClientScopes does not support prefix matching, so we need to include all the scopes.
  // Resource scopes name are not unique, we need to deduplicate them.
  // Requested resource scopes and organization scopes will be validated in resource server fetching method exclusively.
  return clientScopes;
};

export default function postgresAdapter(
  envSet: EnvSet,
  queries: Queries,
  modelName: string
): ReturnType<AdapterFactory> {
  const {
    applications,
    applications: { findApplicationById },
    oidcModelInstances: {
      consumeInstanceById,
      destroyInstanceById,
      findPayloadById,
      findPayloadByUid,
      findPayloadByUserCode,
      revokeInstanceByGrantId,
      upsertInstance,
    },
  } = queries;

  if (modelName === 'Client') {
    const reject = async () => {
      throw new Error('Not implemented');
    };

    const transpileClient = (
      {
        id: client_id,
        secret: client_secret,
        name: client_name,
        type,
        oidcClientMetadata,
        customClientMetadata,
        appLevelAccessControlEnabled,
      }: CreateApplication,
      clientScopes?: string[]
    ): AllClientMetadata => ({
      client_id,
      client_secret,
      client_name,
      [appLevelAccessControlMetadataKey]: appLevelAccessControlEnabled,
      ...getConstantClientMetadata(envSet, type, customClientMetadata),
      ...transpileMetadata(client_id, snakecaseKeys(oidcClientMetadata)),
      // `node-oidc-provider` won't camelCase custom parameter keys, so we need to keep the keys camelCased
      ...customClientMetadata,
      /* Third-party client scopes are restricted to the app-level enabled user scopes. */
      ...conditional(clientScopes && { scope: clientScopes.join(' ') }),
    });

    return {
      upsert: reject,
      find: async (id) => {
        if (id === demoAppApplicationId || id === deviceDemoAppApplicationId) {
          if (!isDemoAppAllowedForTenant(envSet.tenantId, id)) {
            return;
          }

          const { enabled } = await getDemoAppsConfig(envSet.tenantId, queries);
          const metadata =
            id === demoAppApplicationId
              ? buildDemoAppClientMetadata(envSet)
              : buildDeviceDemoAppClientMetadata(envSet);

          // UserInfo and introspection still need the client for previously issued access tokens.
          // Clear both lists to prevent the provider from defaulting to the authorization code flow.
          return enabled ? metadata : { ...metadata, grant_types: [], response_types: [] };
        }
        if (id === accountCenterApplicationId) {
          return buildAccountCenterClientMetadata(envSet);
        }

        /**
         * A CIMD client ID is a URL and can never name a registered application, so resolution is
         * handed over to the provider's native CIMD resolver without a database lookup — every
         * other identifier keeps folding its lookup failures into `invalid_client`.
         */
        if (shouldTreatAsCimdClient(envSet, id)) {
          return;
        }

        const application = await tryThat(
          findApplicationById(id),
          new errors.InvalidClient(`invalid client ${id}`)
        );

        if (application.isThirdParty) {
          const clientScopes = await getThirdPartyClientScopes(applications, id);
          return transpileClient(application, clientScopes);
        }

        return transpileClient(application);
      },
      findByUserCode: reject,
      findByUid: reject,
      consume: reject,
      destroy: reject,
      revokeByGrantId: reject,
    };
  }

  return {
    upsert: async (id, payload, expiresIn) =>
      upsertInstance({
        modelName,
        id,
        payload,
        expiresAt: addSeconds(Date.now(), expiresIn).valueOf(),
      }),
    find: async (id) => {
      const payload = await findPayloadById(modelName, id);
      // The provider does not check `consumed` on grants, even during a refresh token exchange.
      // Hide grants pending cleanup from every provider lookup, including `ignoreExpiration`.
      return modelName === 'Grant' && payload?.consumed ? undefined : payload;
    },
    findByUserCode: async (userCode) => findPayloadByUserCode(modelName, userCode),
    findByUid: async (uid) => findPayloadByUid(modelName, uid),
    consume: async (id) => {
      // Retries must still clean up tokens even if the grant was already marked or deleted.
      if ((await consumeInstanceById(modelName, id)) || modelName === 'Grant') {
        return;
      }

      // The provider ignores this method's result and checks `consumed` only on the instance it read
      // earlier, so throw the error it raises for an already consumed one. Unlike that path, this
      // does not revoke the grant.
      throw modelName === 'PushedAuthorizationRequest'
        ? new errors.InvalidRequestUri('request_uri is invalid, expired, or was already used')
        : new errors.InvalidGrant(`${modelName} already consumed or no longer exists`);
    },
    destroy: async (id) => destroyInstanceById(modelName, id),
    revokeByGrantId: async (grantId) => revokeInstanceByGrantId(modelName, grantId),
  };
}

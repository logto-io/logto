import { UserScope } from '@logto/core-kit';
import { type Prompt } from '@logto/node';
import {
  ApplicationType,
  GrantType,
  defaultTenantId,
  type ApplicationUserConsentOrganization,
  type MissingResourceScopes,
} from '@logto/schemas';
import { formUrlEncodedHeaders } from '@logto/shared';
import { removeUndefinedKeys } from '@silverhand/essentials';
import { sql, type DatabasePool } from '@silverhand/slonik';
import ky from 'ky';

import { deleteUser } from '#src/api/admin-user.js';
import { assignUserConsentScopes } from '#src/api/application-user-consent-scope.js';
import { createApplicationWithSecret, deleteApplication } from '#src/api/application.js';
import { createResource, deleteResource } from '#src/api/resource.js';
import { createScope } from '#src/api/scope.js';
import { ExperienceClient } from '#src/client/experience/index.js';
import { defaultConfig } from '#src/client/index.js';
import { initExperienceClient } from '#src/helpers/client.js';
import { identifyUserWithUsernamePassword } from '#src/helpers/experience/index.js';
import { createUserByAdmin } from '#src/helpers/index.js';
import { OrganizationApiTest } from '#src/helpers/organization.js';
import {
  generatePassword,
  generateResourceIndicator,
  generateResourceName,
  generateUsername,
  getAccessTokenPayload,
  randomString,
} from '#src/utils.js';

export const redirectUri = 'http://example.com';

type TokenEndpointResponse = {
  access_token: string;
  refresh_token?: string;
  scope?: string;
};

export const getResourceScopeString = (
  resources: unknown,
  indicator: string
): string | undefined => {
  if (typeof resources !== 'object' || resources === null) {
    return;
  }

  const value: unknown = Reflect.get(resources, indicator);
  return typeof value === 'string' ? value : undefined;
};

export const parseScopeSet = (payload: Record<string, unknown>): Set<string> =>
  new Set(typeof payload.scope === 'string' ? payload.scope.split(' ').filter(Boolean) : []);

export const extractScopeNames = (list: MissingResourceScopes[] | undefined, indicator: string) =>
  list?.find(({ resource }) => resource.indicator === indicator)?.scopes.map(({ name }) => name) ??
  [];

export const findConsentRow = async (
  pool: DatabasePool,
  applicationId: string,
  userId: string,
  organizationId: string
) =>
  pool.maybeOne<Pick<ApplicationUserConsentOrganization, 'resourceScopes' | 'organizationScopes'>>(
    sql`
      select resource_scopes, organization_scopes
      from application_user_consent_organizations
      where tenant_id = ${defaultTenantId}
        and application_id = ${applicationId}
        and user_id = ${userId}
        and organization_id = ${organizationId}
    `
  );

export const createTokenExchanger = (
  appId: string,
  appSecret: string,
  initialRefreshToken: string
) => {
  const basicAuth = Buffer.from(`${appId}:${appSecret}`).toString('base64');
  // eslint-disable-next-line @silverhand/fp/no-let -- follow refresh token rotation across exchanges
  let refreshToken = initialRefreshToken;

  return async (params: { resource?: string; organizationId?: string }) => {
    const response = await ky
      .post(`${defaultConfig.endpoint}/oidc/token`, {
        headers: {
          ...formUrlEncodedHeaders,
          authorization: `Basic ${basicAuth}`,
        },
        body: new URLSearchParams(
          removeUndefinedKeys({
            grant_type: GrantType.RefreshToken,
            refresh_token: refreshToken,
            resource: params.resource,
            organization_id: params.organizationId,
          })
        ),
      })
      .json<TokenEndpointResponse>();

    // eslint-disable-next-line @silverhand/fp/no-mutation -- follow refresh token rotation across exchanges
    refreshToken = response.refresh_token ?? refreshToken;
    return getAccessTokenPayload(response.access_token);
  };
};

export const startSessionAuthorization = async (
  sessionClient: ExperienceClient,
  config: {
    appId: string;
    appSecret: string;
    resources?: string[];
    scopes: string[];
    organizationId?: string;
    prompt?: Prompt;
  }
) => {
  const { appId, appSecret, resources, scopes, organizationId, prompt } = config;
  const nextClient = new ExperienceClient({
    appId,
    appSecret,
    resources,
    scopes,
    prompt,
  });
  const response = await nextClient.startAuthorization(
    redirectUri,
    organizationId ? { extraParams: { organization_id: organizationId } } : {},
    sessionClient.getCookieHeader('/oidc/auth')
  );
  nextClient.assignRawCookies([...sessionClient.rawCookies]);
  nextClient.mergeRawCookies(response.headers.getSetCookie());
  return { client: nextClient, response };
};

export const createPolicyFixture = async (prefix: string) => {
  const username = generateUsername();
  const password = generatePassword();
  const organizationApi = new OrganizationApiTest();
  const user = await createUserByAdmin({ username, password });
  const resource = await createResource(generateResourceName(), generateResourceIndicator());
  const [apiRead, apiWrite] = await Promise.all([
    createScope(resource.id, `api:read:${randomString()}`),
    createScope(resource.id, `api:write:${randomString()}`),
  ]);
  const [orgRead, orgWrite] = await Promise.all([
    organizationApi.scopeApi.create({ name: `org:read:${randomString()}` }),
    organizationApi.scopeApi.create({ name: `org:write:${randomString()}` }),
  ]);
  const app = await createApplicationWithSecret(
    `${prefix}-${randomString()}`,
    ApplicationType.Traditional,
    {
      isThirdParty: true,
      oidcClientMetadata: { redirectUris: [redirectUri], postLogoutRedirectUris: [] },
      customClientMetadata: { alwaysIssueRefreshToken: true },
    }
  );

  await assignUserConsentScopes(app.id, {
    userScopes: [UserScope.Profile, UserScope.Organizations],
    organizationScopes: [orgRead.id, orgWrite.id],
    organizationResourceScopes: [apiRead.id, apiWrite.id],
  });

  const signInToConsent = async (options: {
    resources?: string[];
    scopes: string[];
    organizationId?: string;
  }) => {
    const client = await initExperienceClient({
      config: { appId: app.id, appSecret: app.secret, ...options },
      redirectUri,
      options: options.organizationId
        ? { extraParams: { organization_id: options.organizationId } }
        : undefined,
    });
    await identifyUserWithUsernamePassword(client, username, password);
    const { redirectTo } = await client.submitInteraction();
    await client.processSession(redirectTo, false);
    return client;
  };

  const cleanUp = async () =>
    Promise.all([
      deleteApplication(app.id),
      deleteResource(resource.id),
      organizationApi.cleanUp(),
      deleteUser(user.id),
    ]);

  return {
    username,
    password,
    user,
    resource,
    apiRead,
    apiWrite,
    orgRead,
    orgWrite,
    app,
    organizationApi,
    signInToConsent,
    cleanUp,
  };
};

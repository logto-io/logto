import { UserScope } from '@logto/core-kit';
import { Prompt } from '@logto/node';
import { ApplicationType, type MissingResourceScopes } from '@logto/schemas';

import { deleteUser } from '#src/api/admin-user.js';
import { assignUserConsentScopes } from '#src/api/application-user-consent-scope.js';
import { createApplicationWithSecret, deleteApplication } from '#src/api/application.js';
import { createResource, deleteResource } from '#src/api/resource.js';
import { createScope } from '#src/api/scope.js';
import { ExperienceClient } from '#src/client/experience/index.js';
import { initExperienceClient } from '#src/helpers/client.js';
import { identifyUserWithUsernamePassword } from '#src/helpers/experience/index.js';
import { createUserByAdmin } from '#src/helpers/index.js';
import { OrganizationApiTest } from '#src/helpers/organization.js';
import {
  generatePassword,
  generateResourceIndicator,
  generateResourceName,
  generateUsername,
  randomString,
} from '#src/utils.js';

const redirectUri = 'http://example.com';

export const extractScopeNames = (list: MissingResourceScopes[] | undefined, indicator: string) =>
  list?.find(({ resource }) => resource.indicator === indicator)?.scopes.map(({ name }) => name) ??
  [];

export const expectSameScopeSet = (
  actual: readonly string[] | undefined,
  expected: readonly string[]
) => {
  expect(actual).toHaveLength(expected.length);
  expect(actual).toEqual(expect.arrayContaining([...expected]));
};

export const startPromptConsent = async (
  sessionClient: ExperienceClient,
  config: {
    appId: string;
    appSecret: string;
    resources?: string[];
    scopes: string[];
    organizationId?: string;
  }
) => {
  const { appId, appSecret, resources, scopes, organizationId } = config;
  const nextClient = new ExperienceClient({
    appId,
    appSecret,
    resources,
    scopes,
    prompt: Prompt.Consent,
  });
  const authResponse = await nextClient.startAuthorization(
    redirectUri,
    organizationId ? { extraParams: { organization_id: organizationId } } : {},
    sessionClient.getCookieHeader('/oidc/auth')
  );

  expect(authResponse.status).toBe(303);
  expect(authResponse.headers.get('location')).toBe(`/consent?app_id=${appId}`);
  nextClient.assignRawCookies([...sessionClient.rawCookies]);
  nextClient.mergeRawCookies(authResponse.headers.getSetCookie());
  return nextClient;
};

export const createIncrementalOrgConsentFixture = async (prefix: string) => {
  const username = generateUsername();
  const password = generatePassword();
  const organizationApi = new OrganizationApiTest();
  const user = await createUserByAdmin({ username, password });
  const [resource1, resource2] = await Promise.all([
    createResource(generateResourceName(), generateResourceIndicator()),
    createResource(generateResourceName(), generateResourceIndicator()),
  ]);
  const [scope1Read, scope1Write, scope2Read] = await Promise.all([
    createScope(resource1.id, `api1:read:${randomString()}`),
    createScope(resource1.id, `api1:write:${randomString()}`),
    createScope(resource2.id, `api2:read:${randomString()}`),
  ]);
  const [orgScopeRead, orgScopeWrite] = await Promise.all([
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
    organizationScopes: [orgScopeRead.id, orgScopeWrite.id],
    organizationResourceScopes: [scope1Read.id, scope1Write.id, scope2Read.id],
  });

  const signInToConsent = async (options: {
    resources: string[];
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
      deleteResource(resource1.id),
      deleteResource(resource2.id),
      organizationApi.cleanUp(),
      deleteUser(user.id),
    ]);

  return {
    user,
    resource1,
    resource2,
    scope1Read,
    scope1Write,
    scope2Read,
    orgScopeRead,
    orgScopeWrite,
    app,
    organizationApi,
    signInToConsent,
    cleanUp,
  };
};

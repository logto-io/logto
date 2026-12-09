import { UserScope } from '@logto/core-kit';
import { ApplicationType, type MissingResourceScopes } from '@logto/schemas';

import { deleteUser } from '#src/api/admin-user.js';
import { assignUserConsentScopes } from '#src/api/application-user-consent-scope.js';
import { createApplicationWithSecret, deleteApplication } from '#src/api/application.js';
import { createResource, deleteResource } from '#src/api/resource.js';
import { createScope } from '#src/api/scope.js';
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

export const createIncrementalOrgConsentFixture = async (prefix: string) => {
  const username = generateUsername();
  const password = generatePassword();
  const organizationApi = new OrganizationApiTest();
  const [user, resource1, orgScopeRead] = await Promise.all([
    createUserByAdmin({ username, password }),
    createResource(generateResourceName(), generateResourceIndicator()),
    organizationApi.scopeApi.create({ name: `org:read:${randomString()}` }),
  ]);
  const [scope1Read, app] = await Promise.all([
    createScope(resource1.id, `api1:read:${randomString()}`),
    createApplicationWithSecret(`${prefix}-${randomString()}`, ApplicationType.Traditional, {
      isThirdParty: true,
      oidcClientMetadata: { redirectUris: [redirectUri], postLogoutRedirectUris: [] },
      customClientMetadata: { alwaysIssueRefreshToken: true },
    }),
  ]);

  await assignUserConsentScopes(app.id, {
    userScopes: [UserScope.Profile, UserScope.Organizations],
    organizationScopes: [orgScopeRead.id],
    organizationResourceScopes: [scope1Read.id],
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
      organizationApi.cleanUp(),
      deleteUser(user.id),
    ]);

  return {
    user,
    resource1,
    scope1Read,
    orgScopeRead,
    organizationApi,
    signInToConsent,
    cleanUp,
  };
};

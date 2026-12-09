import { ReservedResource, UserScope } from '@logto/core-kit';
import {
  type Application,
  type ApplicationUserConsentOrganization,
  ApplicationType,
  defaultTenantId,
  SignInIdentifier,
} from '@logto/schemas';
import { assertEnv } from '@silverhand/essentials';
import { createInterceptorsPreset, createPool, sql, type DatabasePool } from '@silverhand/slonik';

import { deleteUser } from '#src/api/admin-user.js';
import { assignUserConsentScopes } from '#src/api/application-user-consent-scope.js';
import { createApplicationWithSecret, deleteApplication } from '#src/api/application.js';
import { consent, getConsentInfo } from '#src/api/interaction.js';
import { OrganizationScopeApi } from '#src/api/organization-scope.js';
import { createResource, deleteResource } from '#src/api/resource.js';
import { createScope } from '#src/api/scope.js';
import { isDevFeaturesEnabled } from '#src/constants.js';
import { initExperienceClient } from '#src/helpers/client.js';
import { OrganizationApiTest, OrganizationRoleApiTest } from '#src/helpers/organization.js';
import { enableAllPasswordSignInMethods } from '#src/helpers/sign-in-experience.js';
import { generateNewUser } from '#src/helpers/user.js';
import {
  generateResourceIndicator,
  generateResourceName,
  generateRoleName,
  generateScopeName,
  getAccessTokenPayload,
} from '#src/utils.js';

describe('consent api organization scope columns persistence', () => {
  const redirectUri = 'http://example.com';

  /* eslint-disable @silverhand/fp/no-let -- pool handle assigned in beforeAll */
  let pool: DatabasePool;
  /* eslint-enable @silverhand/fp/no-let */

  const findConsentRow = async (applicationId: string, userId: string, organizationId: string) =>
    pool.maybeOne<
      Pick<ApplicationUserConsentOrganization, 'resourceScopes' | 'organizationScopes'>
    >(sql`
      select resource_scopes, organization_scopes
      from application_user_consent_organizations
      where tenant_id = ${defaultTenantId}
        and application_id = ${applicationId}
        and user_id = ${userId}
        and organization_id = ${organizationId}
    `);

  const initClientAndSignIn = async (
    application: Application,
    userProfile: { username: string; password: string },
    config: { scopes?: string[]; resources?: string[] } = {}
  ) => {
    const client = await initExperienceClient({
      config: {
        appId: application.id,
        appSecret: application.secret,
        ...config,
      },
      redirectUri,
    });

    const { verificationId } = await client.verifyPassword({
      identifier: {
        type: SignInIdentifier.Username,
        value: userProfile.username,
      },
      password: userProfile.password,
    });

    await client.identifyUser({ verificationId });

    return client;
  };

  beforeAll(async () => {
    await enableAllPasswordSignInMethods();
    /* eslint-disable @silverhand/fp/no-mutation -- pool handle assigned in beforeAll */
    pool = await createPool(assertEnv('DB_URL'), {
      interceptors: createInterceptorsPreset(),
    });
    /* eslint-enable @silverhand/fp/no-mutation */
  });

  afterAll(async () => {
    await pool.end();
  });

  it('writes non-NULL app-enabled org-level scopes on POST /interaction/consent without altering token issuance', async () => {
    const app = await createApplicationWithSecret(
      'consent-org-scopes-persistence-app',
      ApplicationType.Traditional,
      {
        isThirdParty: true,
        oidcClientMetadata: {
          redirectUris: [redirectUri],
          postLogoutRedirectUris: [],
        },
      }
    );
    const organizationScopeApi = new OrganizationScopeApi();
    const orgScope = await organizationScopeApi.create({ name: generateScopeName() });
    const resource = await createResource(generateResourceName(), generateResourceIndicator());
    const [scope1, scope2, personalOnlyScope] = await Promise.all([
      createScope(resource.id, generateScopeName()),
      createScope(resource.id, generateScopeName()),
      createScope(resource.id, generateScopeName()),
    ]);
    const roleApi = new OrganizationRoleApiTest();
    // User holds only orgScope + scope1 in this organization (not scope2).
    const role = await roleApi.create({
      name: generateRoleName(),
      organizationScopeIds: [orgScope.id],
      resourceScopeIds: [scope1.id],
    });
    const organizationApi = new OrganizationApiTest();
    const organization = await organizationApi.create({ name: 'consent_scope_persist_org' });
    const { userProfile, user } = await generateNewUser({ username: true, password: true });

    try {
      await organizationApi.addUsers(organization.id, [user.id]);
      await organizationApi.addUserRoles(organization.id, user.id, [role.id]);

      // App enables both scope1 and scope2 at org level, plus personalOnlyScope at personal level.
      await assignUserConsentScopes(app.id, {
        organizationScopes: [orgScope.id],
        organizationResourceScopes: [scope1.id, scope2.id],
        resourceScopes: [personalOnlyScope.id],
        userScopes: [UserScope.Organizations, UserScope.Profile],
      });

      const client = await initClientAndSignIn(app, userProfile, {
        scopes: [
          UserScope.Organizations,
          UserScope.Profile,
          orgScope.name,
          scope1.name,
          scope2.name,
        ],
        resources: [resource.indicator],
      });

      const { redirectTo } = await client.submitInteraction();
      await client.processSession(redirectTo, false);

      // With dev features off, consent read stays live-role filtered (`scope1` only);
      // with dev features on, incremental org consent shows all requested app-enabled org scopes.
      const consentInfo = await client.send(getConsentInfo);
      const orgMissingScopes = consentInfo.organizations?.[0]?.missingResourceScopes ?? [];
      expect(
        orgMissingScopes
          .find(({ resource: { indicator } }) => indicator === ReservedResource.Organization)
          ?.scopes.map(({ name }) => name)
      ).toEqual([orgScope.name]);
      const apiMissingScopes = orgMissingScopes
        .find(({ resource: { indicator } }) => indicator === resource.indicator)
        ?.scopes.map(({ name }) => name);
      if (isDevFeaturesEnabled) {
        expect(apiMissingScopes).toHaveLength(2);
        expect(apiMissingScopes).toEqual(expect.arrayContaining([scope1.name, scope2.name]));
      } else {
        expect(apiMissingScopes).toEqual([scope1.name]);
      }

      const { redirectTo: consentRedirectTo } = await client.send(consent, {
        organizationIds: [organization.id],
      });
      await client.manualConsent(consentRedirectTo);

      // Persisted row must contain the app's full enabled org-level config (both scope1 & scope2,
      // not role-trimmed to scope1 alone) and exclude personal-only scopes.
      const persistedRow = await findConsentRow(app.id, user.id, organization.id);
      expect(persistedRow?.organizationScopes).toEqual([orgScope.name]);
      expect(Object.keys(persistedRow?.resourceScopes ?? {})).toEqual([resource.indicator]);
      expect(persistedRow?.resourceScopes?.[resource.indicator]).toHaveLength(2);
      expect(persistedRow?.resourceScopes?.[resource.indicator]).toEqual(
        expect.arrayContaining([scope1.name, scope2.name])
      );

      // Existing token issuance remains unchanged: Org API token gets only live-role scope1;
      // Org token gets orgScope; personal API token gets no org-only scopes.
      const orgApiToken = await client.getAccessToken(resource.indicator, organization.id);
      expect(getAccessTokenPayload(orgApiToken)).toHaveProperty('scope', scope1.name);

      const orgToken = await client.getAccessToken(undefined, organization.id);
      expect(getAccessTokenPayload(orgToken)).toHaveProperty('scope', orgScope.name);

      const personalToken = await client.getAccessToken(resource.indicator);
      expect(getAccessTokenPayload(personalToken).scope ?? '').toBe('');
    } finally {
      await Promise.all([
        deleteApplication(app.id),
        roleApi.cleanUp(),
        organizationApi.cleanUp(),
        organizationScopeApi.delete(orgScope.id),
        deleteResource(resource.id),
        deleteUser(user.id),
      ]);
    }
  });

  it('writes empty [] and {} on POST /interaction/consent when the app has no enabled org-level scopes', async () => {
    const app = await createApplicationWithSecret(
      'consent-empty-org-scopes-app',
      ApplicationType.Traditional,
      {
        isThirdParty: true,
        oidcClientMetadata: {
          redirectUris: [redirectUri],
          postLogoutRedirectUris: [],
        },
      }
    );
    const organizationApi = new OrganizationApiTest();
    const organization = await organizationApi.create({ name: 'consent_empty_scope_org' });
    const { userProfile, user } = await generateNewUser({ username: true, password: true });

    try {
      await organizationApi.addUsers(organization.id, [user.id]);
      await assignUserConsentScopes(app.id, {
        userScopes: [UserScope.Organizations, UserScope.Profile],
      });

      const client = await initClientAndSignIn(app, userProfile, {
        scopes: [UserScope.Organizations, UserScope.Profile],
      });

      const { redirectTo } = await client.submitInteraction();
      await client.processSession(redirectTo, false);

      const { redirectTo: consentRedirectTo } = await client.send(consent, {
        organizationIds: [organization.id],
      });
      await client.manualConsent(consentRedirectTo);

      await expect(findConsentRow(app.id, user.id, organization.id)).resolves.toEqual({
        organizationScopes: [],
        resourceScopes: {},
      });
    } finally {
      await Promise.all([
        deleteApplication(app.id),
        organizationApi.cleanUp(),
        deleteUser(user.id),
      ]);
    }
  });
});

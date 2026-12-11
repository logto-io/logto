import { UserScope, buildOrganizationUrn } from '@logto/core-kit';
import {
  ApplicationType,
  ApplicationUserConsentScopeType,
  GrantType,
  defaultTenantId,
} from '@logto/schemas';
import { formUrlEncodedHeaders } from '@logto/shared';
import { assert, assertEnv, removeUndefinedKeys } from '@silverhand/essentials';
import { createInterceptorsPreset, createPool, sql, type DatabasePool } from '@silverhand/slonik';
import ky from 'ky';

import { deleteUser } from '#src/api/admin-user.js';
import { postApplicationUserConsentOrganization } from '#src/api/application-user-consent-organization.js';
import {
  assignUserConsentScopes,
  deleteUserConsentScopes,
} from '#src/api/application-user-consent-scope.js';
import { createApplicationWithSecret, deleteApplication } from '#src/api/application.js';
import { consent } from '#src/api/interaction.js';
import { createResource, deleteResource } from '#src/api/resource.js';
import { assignUsersToRole, createRole, deleteRole } from '#src/api/role.js';
import { createScope } from '#src/api/scope.js';
import { defaultConfig } from '#src/client/index.js';
import { initExperienceClient, processSession } from '#src/helpers/client.js';
import { identifyUserWithUsernamePassword } from '#src/helpers/experience/index.js';
import { createUserByAdmin } from '#src/helpers/index.js';
import { OrganizationApiTest } from '#src/helpers/organization.js';
import { enableAllPasswordSignInMethods } from '#src/helpers/sign-in-experience.js';
import {
  devFeatureDisabledTest,
  devFeatureTest,
  generatePassword,
  generateResourceIndicator,
  generateResourceName,
  generateRoleName,
  generateUsername,
  getAccessTokenPayload,
  randomString,
} from '#src/utils.js';

type TokenEndpointResponse = {
  access_token: string;
  refresh_token?: string;
  scope?: string;
};

const redirectUri = 'http://example.com';

const createTokenExchanger = (appId: string, appSecret: string, initialRefreshToken: string) => {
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

const parseScopeSet = (payload: Record<string, unknown>): Set<string> =>
  new Set(typeof payload.scope === 'string' ? payload.scope.split(' ').filter(Boolean) : []);

const removeAppOrgScopes = async (appId: string, resourceScopeId: string, orgScopeId: string) =>
  Promise.all([
    deleteUserConsentScopes(
      appId,
      ApplicationUserConsentScopeType.OrganizationResourceScopes,
      resourceScopeId
    ),
    deleteUserConsentScopes(appId, ApplicationUserConsentScopeType.OrganizationScopes, orgScopeId),
  ]);

const signInAndConsent = async ({
  appId,
  appSecret,
  username,
  password,
  resources,
  scopes,
  organizationIds,
}: {
  appId: string;
  appSecret: string;
  username: string;
  password: string;
  resources: string[];
  scopes: string[];
  organizationIds: string[];
}) => {
  const client = await initExperienceClient({
    config: { appId, appSecret, resources, scopes },
    redirectUri,
  });

  await identifyUserWithUsernamePassword(client, username, password);
  const { redirectTo } = await client.submitInteraction();
  await client.processSession(redirectTo, false);
  const { redirectTo: consentRedirectTo } = await client.send(consent, { organizationIds });
  await client.manualConsent(consentRedirectTo);

  const refreshToken = await client.getRefreshToken();
  assert(refreshToken, new Error('Expected refresh token after consent'));

  return createTokenExchanger(appId, appSecret, refreshToken);
};

const createThirdPartyFixture = async (namePrefix: string, organizationCount: number) => {
  const username = generateUsername();
  const password = generatePassword();
  const organizationApi = new OrganizationApiTest();
  const user = await createUserByAdmin({ username, password });
  const resource = await createResource(generateResourceName(), generateResourceIndicator());
  const [scopeA, scopeB] = await Promise.all([
    createScope(resource.id, `api:read:${randomString()}`),
    createScope(resource.id, `api:write:${randomString()}`),
  ]);
  const app = await createApplicationWithSecret(
    `${namePrefix}-${randomString()}`,
    ApplicationType.Traditional,
    {
      isThirdParty: true,
      oidcClientMetadata: {
        redirectUris: [redirectUri],
        postLogoutRedirectUris: [],
      },
      customClientMetadata: {
        alwaysIssueRefreshToken: true,
      },
    }
  );
  const [orgScopeA, orgScopeB] = await Promise.all([
    organizationApi.scopeApi.create({ name: `org:read:${randomString()}` }),
    organizationApi.scopeApi.create({ name: `org:write:${randomString()}` }),
  ]);
  const orgRole = await organizationApi.roleApi.create({
    name: `org-role:${randomString()}`,
    resourceScopeIds: [scopeA.id, scopeB.id],
    organizationScopeIds: [orgScopeA.id, orgScopeB.id],
  });
  const organizations = await Promise.all(
    Array.from({ length: organizationCount }, async (_, index) => {
      const org = await organizationApi.create({ name: `org-${index}:${randomString()}` });
      await organizationApi.addUsers(org.id, [user.id]);
      await organizationApi.addUserRoles(org.id, user.id, [orgRole.id]);
      return org;
    })
  );

  const cleanUp = async () => {
    await Promise.all([
      deleteApplication(app.id),
      deleteResource(resource.id),
      organizationApi.cleanUp(),
      deleteUser(user.id),
    ]);
  };

  return {
    username,
    password,
    user,
    resource,
    scopeA,
    scopeB,
    orgScopeA,
    orgScopeB,
    app,
    organizations,
    cleanUp,
  };
};

beforeAll(async () => {
  await enableAllPasswordSignInMethods();
});

devFeatureTest.describe('per-organization consented scopes at token issuance', () => {
  // eslint-disable-next-line @silverhand/fp/no-let -- pool handle assigned in beforeAll
  let pool: DatabasePool;

  beforeAll(async () => {
    // eslint-disable-next-line @silverhand/fp/no-mutation -- pool handle assigned in beforeAll
    pool = await createPool(assertEnv('DB_URL'), {
      interceptors: createInterceptorsPreset(),
    });
  });

  afterAll(async () => {
    await pool.end();
  });

  it('enforces per-org isolation and explicit empty scopes across organizations sharing one Grant', async () => {
    const fixture = await createThirdPartyFixture('per-org-consent-isolation', 3);
    const { username, password, user, resource, scopeA, scopeB, orgScopeA, orgScopeB, app } =
      fixture;
    const [orgA, orgB, orgC] = fixture.organizations;
    assert(orgA && orgB && orgC, new Error('Expected three organizations'));

    const personalScope = await createScope(resource.id, `personal:read:${randomString()}`);
    const personalRole = await createRole({
      name: generateRoleName(),
      scopeIds: [personalScope.id],
    });

    try {
      await assignUsersToRole([user.id], personalRole.id);

      await assignUserConsentScopes(app.id, {
        userScopes: [UserScope.Profile, UserScope.Organizations],
        resourceScopes: [personalScope.id],
        organizationResourceScopes: [scopeA.id, scopeB.id],
        organizationScopes: [orgScopeA.id, orgScopeB.id],
      });
      await postApplicationUserConsentOrganization(app.id, user.id, {
        organizationIds: [orgA.id],
      });

      await removeAppOrgScopes(app.id, scopeB.id, orgScopeB.id);
      await postApplicationUserConsentOrganization(app.id, user.id, {
        organizationIds: [orgB.id],
      });

      await removeAppOrgScopes(app.id, scopeA.id, orgScopeA.id);
      await postApplicationUserConsentOrganization(app.id, user.id, {
        organizationIds: [orgC.id],
      });

      // Re-enable full scopes before consent so the Grant holds every scope while existing
      // per-org rows retain their persisted scopes (`on conflict do nothing`).
      await assignUserConsentScopes(app.id, {
        organizationResourceScopes: [scopeA.id, scopeB.id],
        organizationScopes: [orgScopeA.id, orgScopeB.id],
      });

      const exchange = await signInAndConsent({
        appId: app.id,
        appSecret: app.secret,
        username,
        password,
        resources: [resource.indicator],
        scopes: [
          UserScope.Organizations,
          personalScope.name,
          scopeA.name,
          scopeB.name,
          orgScopeA.name,
          orgScopeB.name,
        ],
        organizationIds: [orgA.id, orgB.id, orgC.id],
      });

      const [orgAApi, orgAOrg, orgBApi, orgBOrg, orgCApi, orgCOrg, personalApi] = [
        await exchange({ resource: resource.indicator, organizationId: orgA.id }),
        await exchange({ organizationId: orgA.id }),
        await exchange({ resource: resource.indicator, organizationId: orgB.id }),
        await exchange({ organizationId: orgB.id }),
        await exchange({ resource: resource.indicator, organizationId: orgC.id }),
        await exchange({ organizationId: orgC.id }),
        await exchange({ resource: resource.indicator }),
      ];

      expect(orgAApi).toMatchObject({ aud: resource.indicator, organization_id: orgA.id });
      expect(parseScopeSet(orgAApi)).toEqual(new Set([scopeA.name, scopeB.name]));
      expect(orgAOrg).toMatchObject({ aud: buildOrganizationUrn(orgA.id) });
      expect(parseScopeSet(orgAOrg)).toEqual(new Set([orgScopeA.name, orgScopeB.name]));

      expect(orgBApi).toMatchObject({ aud: resource.indicator, organization_id: orgB.id });
      expect(parseScopeSet(orgBApi)).toEqual(new Set([scopeA.name]));
      expect(orgBOrg).toMatchObject({ aud: buildOrganizationUrn(orgB.id) });
      expect(parseScopeSet(orgBOrg)).toEqual(new Set([orgScopeA.name]));

      expect(orgCApi).toMatchObject({ aud: resource.indicator, organization_id: orgC.id });
      expect(parseScopeSet(orgCApi)).toEqual(new Set());
      expect(orgCOrg).toMatchObject({ aud: buildOrganizationUrn(orgC.id) });
      expect(parseScopeSet(orgCOrg)).toEqual(new Set());

      expect(personalApi).toMatchObject({ aud: resource.indicator, scope: personalScope.name });
      expect(personalApi).not.toHaveProperty('organization_id');
    } finally {
      await Promise.all([deleteRole(personalRole.id), fixture.cleanUp()]);
    }
  });

  it('falls back to enabled app scopes for legacy (NULL, NULL) rows and reflects app config removals immediately', async () => {
    const fixture = await createThirdPartyFixture('per-org-consent-legacy-null', 1);
    const { username, password, user, resource, scopeA, scopeB, orgScopeA, orgScopeB, app } =
      fixture;
    const [organization] = fixture.organizations;
    assert(organization, new Error('Expected one organization'));

    try {
      await assignUserConsentScopes(app.id, {
        userScopes: [UserScope.Profile, UserScope.Organizations],
        organizationResourceScopes: [scopeA.id, scopeB.id],
        organizationScopes: [orgScopeA.id, orgScopeB.id],
      });

      const exchange = await signInAndConsent({
        appId: app.id,
        appSecret: app.secret,
        username,
        password,
        resources: [resource.indicator],
        scopes: [UserScope.Organizations, scopeA.name, scopeB.name, orgScopeA.name, orgScopeB.name],
        organizationIds: [organization.id],
      });

      await pool.query(sql`
        update application_user_consent_organizations
        set resource_scopes = null, organization_scopes = null
        where tenant_id = ${defaultTenantId}
          and application_id = ${app.id}
          and user_id = ${user.id}
          and organization_id = ${organization.id}
      `);

      const initialApiPayload = await exchange({
        resource: resource.indicator,
        organizationId: organization.id,
      });
      expect(parseScopeSet(initialApiPayload)).toEqual(new Set([scopeA.name, scopeB.name]));

      const initialOrgPayload = await exchange({ organizationId: organization.id });
      expect(parseScopeSet(initialOrgPayload)).toEqual(new Set([orgScopeA.name, orgScopeB.name]));

      await removeAppOrgScopes(app.id, scopeB.id, orgScopeB.id);

      const narrowedApiPayload = await exchange({
        resource: resource.indicator,
        organizationId: organization.id,
      });
      expect(parseScopeSet(narrowedApiPayload)).toEqual(new Set([scopeA.name]));

      const narrowedOrgPayload = await exchange({ organizationId: organization.id });
      expect(parseScopeSet(narrowedOrgPayload)).toEqual(new Set([orgScopeA.name]));
    } finally {
      await fixture.cleanUp();
    }
  });

  it('keeps first-party organization API and organization token issuance unchanged', async () => {
    const username = generateUsername();
    const password = generatePassword();
    const organizationApi = new OrganizationApiTest();
    const user = await createUserByAdmin({ username, password });
    const resource = await createResource(generateResourceName(), generateResourceIndicator());
    const scopeA = await createScope(resource.id, `api:read:${randomString()}`);

    try {
      const orgScopeA = await organizationApi.scopeApi.create({
        name: `org:read:${randomString()}`,
      });
      const orgRole = await organizationApi.roleApi.create({
        name: `org-role:${randomString()}`,
        resourceScopeIds: [scopeA.id],
        organizationScopeIds: [orgScopeA.id],
      });
      const organization = await organizationApi.create({ name: `org-fp:${randomString()}` });
      await organizationApi.addUsers(organization.id, [user.id]);
      await organizationApi.addUserRoles(organization.id, user.id, [orgRole.id]);

      const client = await initExperienceClient({
        config: {
          resources: [resource.indicator],
          scopes: [UserScope.Organizations, scopeA.name, orgScopeA.name],
        },
      });
      await identifyUserWithUsernamePassword(client, username, password);
      const { redirectTo } = await client.submitInteraction();
      await processSession(client, redirectTo);

      const orgApiToken = await client.getAccessToken(resource.indicator, organization.id);
      expect(getAccessTokenPayload(orgApiToken)).toMatchObject({
        aud: resource.indicator,
        organization_id: organization.id,
        scope: scopeA.name,
      });

      await expect(client.getOrganizationTokenClaims(organization.id)).resolves.toMatchObject({
        aud: buildOrganizationUrn(organization.id),
        scope: orgScopeA.name,
      });
    } finally {
      await Promise.all([
        deleteResource(resource.id),
        organizationApi.cleanUp(),
        deleteUser(user.id),
      ]);
    }
  });
});

devFeatureDisabledTest.describe('per-organization consented scopes disabled', () => {
  it('ignores persisted empty per-org scopes when dev features are disabled', async () => {
    const fixture = await createThirdPartyFixture('per-org-consent-disabled', 1);
    const { username, password, user, resource, scopeA, scopeB, orgScopeA, orgScopeB, app } =
      fixture;
    const [orgB] = fixture.organizations;
    assert(orgB, new Error('Expected one organization'));

    try {
      await assignUserConsentScopes(app.id, {
        userScopes: [UserScope.Profile, UserScope.Organizations],
      });
      await postApplicationUserConsentOrganization(app.id, user.id, {
        organizationIds: [orgB.id],
      });

      await assignUserConsentScopes(app.id, {
        organizationResourceScopes: [scopeA.id, scopeB.id],
        organizationScopes: [orgScopeA.id, orgScopeB.id],
      });

      const exchange = await signInAndConsent({
        appId: app.id,
        appSecret: app.secret,
        username,
        password,
        resources: [resource.indicator],
        scopes: [UserScope.Organizations, scopeA.name, scopeB.name, orgScopeA.name, orgScopeB.name],
        organizationIds: [orgB.id],
      });

      const apiPayload = await exchange({
        resource: resource.indicator,
        organizationId: orgB.id,
      });
      expect(apiPayload).toMatchObject({ aud: resource.indicator, organization_id: orgB.id });
      expect(parseScopeSet(apiPayload)).toEqual(new Set([scopeA.name, scopeB.name]));

      const orgPayload = await exchange({ organizationId: orgB.id });
      expect(orgPayload).toMatchObject({ aud: buildOrganizationUrn(orgB.id) });
      expect(parseScopeSet(orgPayload)).toEqual(new Set([orgScopeA.name, orgScopeB.name]));
    } finally {
      await fixture.cleanUp();
    }
  });
});

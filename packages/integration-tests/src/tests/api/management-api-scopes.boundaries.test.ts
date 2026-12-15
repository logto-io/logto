import assert from 'node:assert';

import {
  ApplicationType,
  defaultTenantId,
  GrantType,
  isManagementApi,
  ManagementApiScope,
  managementApiScopeCatalog,
  PredefinedScope,
  RoleType,
  type Resource,
  type Scope,
  type SubjectTokenResponse,
} from '@logto/schemas';
import { formUrlEncodedHeaders, generateStandardId } from '@logto/shared';
import { assertEnv } from '@silverhand/essentials';
import { createInterceptorsPreset, createPool, sql, type DatabasePool } from '@silverhand/slonik';

import { authedAdminApi, oidcApi } from '#src/api/api.js';
import {
  assignRolesToApplication,
  createApplicationWithSecret,
  deleteApplication,
} from '#src/api/application.js';
import { getResources } from '#src/api/resource.js';
import { assignScopesToRole, createRole, deleteRole } from '#src/api/role.js';
import { expectRejects } from '#src/helpers/index.js';
import {
  createBearerApi,
  createScopedM2mClient,
  expectForbiddenWithRequiredScopes,
  getManagementApiResourceAndScopes,
  requestRawManagementApiToken,
  type RawTokenResponse,
} from '#src/helpers/management-api-scopes.js';
import { OrganizationApiTest } from '#src/helpers/organization.js';
import { runAsTenant } from '#src/helpers/tenant-role.js';
import { UserApiTest } from '#src/helpers/user.js';
import {
  devFeatureDisabledTest,
  devFeatureTest,
  generateTestName,
  generateUsername,
  getAccessTokenPayload,
} from '#src/utils.js';

const impersonationTokenType = 'urn:logto:token-type:impersonation_token';

devFeatureTest.describe('Management API scope boundaries and impersonation isolation', () => {
  const organizationApi = new OrganizationApiTest();
  const userApi = new UserApiTest();

  /* eslint-disable @silverhand/fp/no-let -- initialized in beforeAll */
  let pool: DatabasePool;
  let resourceIndicator: string;
  let scopesByName: Map<string, Scope>;
  /* eslint-enable @silverhand/fp/no-let */

  beforeAll(async () => {
    /* eslint-disable @silverhand/fp/no-mutation -- initialized in beforeAll */
    pool = await createPool(assertEnv('DB_URL'), {
      interceptors: createInterceptorsPreset(),
    });
    const resolved = await getManagementApiResourceAndScopes();
    resourceIndicator = resolved.resource.indicator;
    scopesByName = resolved.scopesByName;
    /* eslint-enable @silverhand/fp/no-mutation */
  });

  afterAll(async () => {
    await Promise.allSettled([organizationApi.cleanUp(), userApi.cleanUp()]);
    await pool.end();
  });

  it('enforces multi-role scope union and OIDC scope intersection', async () => {
    const readUsersScope = scopesByName.get(ManagementApiScope.ReadUsers);
    const readRolesScope = scopesByName.get(ManagementApiScope.ReadRoles);
    assert(readUsersScope && readRolesScope);

    const [app, usersRole, rolesRole] = await Promise.all([
      createApplicationWithSecret(generateTestName(), ApplicationType.MachineToMachine),
      createRole({
        name: generateTestName(),
        type: RoleType.MachineToMachine,
        scopeIds: [readUsersScope.id],
      }),
      createRole({
        name: generateTestName(),
        type: RoleType.MachineToMachine,
        scopeIds: [readRolesScope.id],
      }),
    ]);

    try {
      await assignRolesToApplication(app.id, [usersRole.id, rolesRole.id]);

      // Requesting a mix of granted (across 2 roles) and ungranted scopes intersects cleanly.
      const mixedToken = await requestRawManagementApiToken(
        app,
        resourceIndicator,
        `${ManagementApiScope.ReadUsers} ${ManagementApiScope.ReadRoles} ${ManagementApiScope.DeleteUsers}`
      );
      expect(new Set((mixedToken.scope ?? '').split(' ').filter(Boolean))).toEqual(
        new Set([ManagementApiScope.ReadUsers, ManagementApiScope.ReadRoles])
      );

      const mixedApi = createBearerApi(mixedToken.access_token);
      const [usersResponse, rolesResponse] = await Promise.all([
        mixedApi.get('users'),
        mixedApi.get('roles'),
      ]);
      expect(usersResponse.status).toBe(200);
      expect(rolesResponse.status).toBe(200);
      await expectForbiddenWithRequiredScopes(mixedApi.delete('users/nonexistent-id'), [
        ManagementApiScope.DeleteUsers,
      ]);

      // Requesting `all` on a fine-only app grants no scopes and returns 403 on API calls.
      const allAttempt = await requestRawManagementApiToken(
        app,
        resourceIndicator,
        PredefinedScope.All
      );
      expect(allAttempt.scope).toBeUndefined();
      await expectRejects(createBearerApi(allAttempt.access_token).get('users'), {
        code: 'auth.forbidden',
        status: 403,
      });
    } finally {
      await Promise.allSettled([
        deleteApplication(app.id),
        deleteRole(usersRole.id),
        deleteRole(rolesRole.id),
      ]);
    }
  });

  it('isolates create:subject_tokens and blocks org-role token exchange escalation', async () => {
    const allScope = scopesByName.get(PredefinedScope.All);
    assert(allScope);

    const [subjectTokenClient, user, organization, orgUserRole, exchangeApp] = await Promise.all([
      createScopedM2mClient([ManagementApiScope.CreateSubjectTokens], {
        resourceIndicator,
        scopesByName,
      }),
      userApi.create({ username: generateUsername() }),
      organizationApi.create({ name: generateTestName() }),
      organizationApi.roleApi.create({
        name: generateTestName(),
        type: RoleType.User,
      }),
      createApplicationWithSecret(generateTestName(), ApplicationType.Traditional, {
        oidcClientMetadata: {
          redirectUris: ['http://localhost:3000/callback'],
          postLogoutRedirectUris: [],
        },
        customClientMetadata: { allowTokenExchange: true },
      }),
    ]);

    try {
      // 1. Standalone `create:subject_tokens` succeeds on POST /subject-tokens.
      const { subjectToken } = await subjectTokenClient.api
        .post('subject-tokens', { json: { userId: user.id } })
        .json<SubjectTokenResponse>();
      expect(subjectToken.length).toBeGreaterThan(0);

      // 2. Rejects other routes across domains with 403 + requiredScopes.
      await expectForbiddenWithRequiredScopes(subjectTokenClient.api.get('users'), [
        ManagementApiScope.ReadUsers,
      ]);
      await expectForbiddenWithRequiredScopes(subjectTokenClient.api.get('applications'), [
        ManagementApiScope.ReadApplications,
      ]);
      await expectForbiddenWithRequiredScopes(subjectTokenClient.api.get('roles'), [
        ManagementApiScope.ReadRoles,
      ]);
      await expectForbiddenWithRequiredScopes(subjectTokenClient.api.get('organizations'), [
        ManagementApiScope.ReadOrganizations,
      ]);
      await expectForbiddenWithRequiredScopes(
        subjectTokenClient.api.post('roles', {
          json: { name: 'should-fail', description: 'test', type: RoleType.MachineToMachine },
        }),
        [PredefinedScope.All]
      );

      // 3. Seed a legacy/bypassed Management API `all` scope on an organization user role directly
      //    in DB, then exchange the subject token for an organization token targeting Management API.
      await organizationApi.addUsers(organization.id, [user.id]);
      await organizationApi.addUserRoles(organization.id, user.id, [orgUserRole.id]);
      await runAsTenant(pool, defaultTenantId, async (tx) => {
        await tx.query(sql`
          insert into organization_role_resource_scope_relations (
            tenant_id,
            organization_role_id,
            scope_id
          )
          values (
            ${defaultTenantId},
            ${orgUserRole.id},
            ${allScope.id}
          )
        `);
      });

      const basicAuth = Buffer.from(`${exchangeApp.id}:${exchangeApp.secret}`).toString('base64');
      const exchanged = await oidcApi
        .post('token', {
          headers: {
            ...formUrlEncodedHeaders,
            Authorization: `Basic ${basicAuth}`,
          },
          body: new URLSearchParams({
            grant_type: GrantType.TokenExchange,
            subject_token: subjectToken,
            subject_token_type: impersonationTokenType,
            resource: resourceIndicator,
            organization_id: organization.id,
            scope: PredefinedScope.All,
          }),
        })
        .json<RawTokenResponse>();

      expect(exchanged.scope ?? '').toBe('');
      const exchangedPayload = getAccessTokenPayload(exchanged.access_token);
      expect(exchangedPayload.scope ?? '').toBe('');
      expect(exchangedPayload.organization_id).toBe(organization.id);

      await expectRejects(createBearerApi(exchanged.access_token).get('users'), {
        code: 'auth.forbidden',
        status: 403,
      });
    } finally {
      await Promise.allSettled([deleteApplication(exchangeApp.id), subjectTokenClient.cleanUp()]);
    }
  });
});

devFeatureDisabledTest.describe('Management API flag-off scope hiding and blocking', () => {
  /* eslint-disable @silverhand/fp/no-let -- initialized in beforeAll */
  let pool: DatabasePool;
  /* eslint-enable @silverhand/fp/no-let */

  beforeAll(async () => {
    /* eslint-disable @silverhand/fp/no-mutation -- initialized in beforeAll */
    pool = await createPool(assertEnv('DB_URL'), {
      interceptors: createInterceptorsPreset(),
    });
    /* eslint-enable @silverhand/fp/no-mutation */
  });

  afterAll(async () => {
    await pool.end();
  });

  it('hides backfilled scopes, blocks issuance, and preserves `all` when flag off', async () => {
    const resources = await getResources();
    const managementApiResource = resources.find(({ indicator }) => isManagementApi(indicator));
    assert(managementApiResource, 'Expected tenant Management API resource');

    // Verify fine-grained catalog rows exist in the DB so hiding/blocking assertions are non-vacuous.
    const databaseScopes = await runAsTenant(pool, defaultTenantId, async (tx) =>
      tx.any<{ id: string; name: string }>(sql`
        select id, name
        from scopes
        where tenant_id = ${defaultTenantId}
          and resource_id = ${managementApiResource.id}
      `)
    );
    const databaseScopeByName = new Map(databaseScopes.map((scope) => [scope.name, scope]));
    const databaseAllScope = databaseScopeByName.get(PredefinedScope.All);
    const databaseReadUsersScope = databaseScopeByName.get(ManagementApiScope.ReadUsers);
    assert(databaseAllScope, 'Expected `all` scope in DB');
    assert(databaseReadUsersScope, 'Expected seeded `read:users` scope in DB');
    expect(databaseScopes.length).toBeGreaterThanOrEqual(1 + managementApiScopeCatalog.length);

    // 1. Both resource listing endpoints expose ONLY `all` and preserve accurate pagination counts.
    const resourcesWithScopes = await authedAdminApi
      .get('resources', { searchParams: { includeScopes: 'true', hasScopes: 'true' } })
      .json<Array<Resource & { scopes: Scope[] }>>();
    const mapiWithScopes = resourcesWithScopes.find(({ id }) => id === managementApiResource.id);
    expect(mapiWithScopes).toBeDefined();
    expect(mapiWithScopes?.scopes.map(({ name }) => name)).toEqual([PredefinedScope.All]);

    const scopesResponse = await authedAdminApi.get(
      `resources/${managementApiResource.id}/scopes`,
      { searchParams: { page: '1', page_size: '100' } }
    );
    expect(scopesResponse.headers.get('total-number')).toBe('1');
    const visibleScopes = await scopesResponse.json<Scope[]>();
    expect(visibleScopes.map(({ name }) => name)).toEqual([PredefinedScope.All]);

    // 2. Role creation and scope assignment reject hidden built-in Management API scope IDs.
    await expectRejects(
      createRole({
        name: generateTestName(),
        type: RoleType.MachineToMachine,
        scopeIds: [databaseReadUsersScope.id],
      }),
      {
        code: 'entity.not_exists_with_id',
        status: 404,
      }
    );

    const [m2mApp, emptyRole, allRole, legacyAllApp] = await Promise.all([
      createApplicationWithSecret(generateTestName(), ApplicationType.MachineToMachine),
      createRole({
        name: generateTestName(),
        type: RoleType.MachineToMachine,
      }),
      createRole({
        name: generateTestName(),
        type: RoleType.MachineToMachine,
        scopeIds: [databaseAllScope.id],
      }),
      createApplicationWithSecret(generateTestName(), ApplicationType.MachineToMachine),
    ]);

    try {
      await expectRejects(assignScopesToRole([databaseReadUsersScope.id], emptyRole.id), {
        code: 'entity.not_exists_with_id',
        status: 404,
      });

      // 3. Seed a direct DB `roles_scopes` grant for `read:users` and verify OIDC refuses to issue
      //    the scope and Management API rejects the resulting token with 403.
      await assignRolesToApplication(m2mApp.id, [emptyRole.id]);
      await runAsTenant(pool, defaultTenantId, async (tx) => {
        await tx.query(sql`
          insert into roles_scopes (tenant_id, id, role_id, scope_id)
          values (
            ${defaultTenantId},
            ${generateStandardId()},
            ${emptyRole.id},
            ${databaseReadUsersScope.id}
          )
        `);
      });

      const scopedAttempt = await requestRawManagementApiToken(
        m2mApp,
        managementApiResource.indicator,
        ManagementApiScope.ReadUsers
      );
      expect(scopedAttempt.scope).toBeUndefined();
      expect(getAccessTokenPayload(scopedAttempt.access_token).scope).toBeUndefined();

      await expectRejects(createBearerApi(scopedAttempt.access_token).get('users'), {
        code: 'auth.forbidden',
        status: 403,
      });

      // 4. Legacy `all` M2M token continues working normally with flag off.
      await assignRolesToApplication(legacyAllApp.id, [allRole.id]);
      const allToken = await requestRawManagementApiToken(
        legacyAllApp,
        managementApiResource.indicator,
        PredefinedScope.All
      );
      expect(allToken.scope).toBe(PredefinedScope.All);

      const usersResponse = await createBearerApi(allToken.access_token).get('users');
      expect(usersResponse.status).toBe(200);
    } finally {
      await Promise.allSettled([
        deleteApplication(m2mApp.id),
        deleteApplication(legacyAllApp.id),
        deleteRole(emptyRole.id),
        deleteRole(allRole.id),
      ]);
    }
  });
});

import assert from 'node:assert';

import {
  ApplicationType,
  defaultTenantId,
  GrantType,
  ManagementApiScope,
  PredefinedScope,
  RoleType,
  type Scope,
  type SubjectTokenResponse,
} from '@logto/schemas';
import { formUrlEncodedHeaders } from '@logto/shared';
import { assertEnv } from '@silverhand/essentials';
import { createInterceptorsPreset, createPool, sql, type DatabasePool } from '@silverhand/slonik';

import { oidcApi } from '#src/api/api.js';
import {
  assignRolesToApplication,
  createApplicationWithSecret,
  deleteApplication,
} from '#src/api/application.js';
import { createRole, deleteRole } from '#src/api/role.js';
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
import { generateTestName, generateUsername, getAccessTokenPayload } from '#src/utils.js';

const impersonationTokenType = 'urn:logto:token-type:impersonation_token';

describe('Management API scope boundaries and impersonation isolation', () => {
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

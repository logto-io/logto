import assert from 'node:assert';

import { ApplicationType, defaultTenantId, isManagementApi, RoleType } from '@logto/schemas';
import { generateStandardId } from '@logto/shared';
import { appendPath, assertEnv } from '@silverhand/essentials';
import { createInterceptorsPreset, createPool, sql, type DatabasePool } from '@silverhand/slonik';
import { createRemoteJWKSet, jwtVerify } from 'jose';
import { HTTPError } from 'ky';

import api, { oidcApi } from '#src/api/api.js';
import {
  assignRolesToApplication,
  createApplicationWithSecret,
  deleteApplication,
} from '#src/api/application.js';
import { getResources } from '#src/api/resource.js';
import { createRole, deleteRole } from '#src/api/role.js';
import { getScopes } from '#src/api/scope.js';
import { logtoUrl } from '#src/constants.js';
import { expectRejects } from '#src/helpers/index.js';
import { OrganizationApiTest } from '#src/helpers/organization.js';
import { ScopeApiTest } from '#src/helpers/resource.js';

type TokenResponse = {
  access_token: string;
  token_type: string;
  expires_in: number;
  scope?: string;
};

const randomId = () => generateStandardId(4);

describe('organization role Management API boundary', () => {
  const jwkSet = createRemoteJWKSet(appendPath(new URL(logtoUrl), 'oidc/jwks'));
  const organizationApi = new OrganizationApiTest();
  const scopeApi = new ScopeApiTest();

  /* eslint-disable @silverhand/fp/no-let -- pool handle assigned in beforeAll */
  let pool: DatabasePool;
  /* eslint-enable @silverhand/fp/no-let */

  beforeAll(async () => {
    await scopeApi.initResource();
    /* eslint-disable @silverhand/fp/no-mutation -- pool handle assigned in beforeAll */
    pool = await createPool(assertEnv('DB_URL'), {
      interceptors: createInterceptorsPreset(),
    });
    /* eslint-enable @silverhand/fp/no-mutation */
  });

  afterAll(async () => {
    await Promise.all([organizationApi.cleanUp(), scopeApi.cleanUp(), pool.end()]);
  });

  afterEach(async () => {
    await organizationApi.roleApi.cleanUp();
  });

  it('rejects assigning Management API scopes to organization roles while allowing same-named customer API scopes', async () => {
    const resources = await getResources();
    const managementApiResource = resources.find(({ indicator }) => isManagementApi(indicator));
    assert(managementApiResource, 'Expected tenant Management API resource');
    const managementApiScopes = await getScopes(managementApiResource.id);
    const managementApiAllScope = managementApiScopes.find(({ name }) => name === 'all');
    assert(managementApiAllScope, 'Expected Management API `all` scope');

    const customerAllScope = await scopeApi.create({ name: 'all' });

    for (const type of [RoleType.User, RoleType.MachineToMachine]) {
      const name = 'test' + randomId();
      // eslint-disable-next-line no-await-in-loop -- sequential API assertions per role type
      const createError: unknown = await organizationApi.roleApi
        .create({
          name,
          type,
          resourceScopeIds: [managementApiAllScope.id],
        })
        .catch((error: unknown) => error);

      assert(createError instanceof HTTPError);
      expect(createError.response.status).toBe(422);
      // eslint-disable-next-line no-await-in-loop -- read JSON error body per role type
      expect(await createError.response.json()).toMatchObject({
        code: 'role.management_api_scopes_not_assignable_to_organization_role',
      });

      // eslint-disable-next-line no-await-in-loop -- sequential role creation per role type
      const role = await organizationApi.roleApi.create({
        name,
        type,
        resourceScopeIds: [customerAllScope.id],
      });

      // eslint-disable-next-line no-await-in-loop -- sequential scope assignment test
      const addError: unknown = await organizationApi.roleApi
        .addResourceScopes(role.id, [managementApiAllScope.id])
        .catch((error: unknown) => error);
      assert(addError instanceof HTTPError);
      expect(addError.response.status).toBe(422);
      // eslint-disable-next-line no-await-in-loop -- read JSON error body
      expect(await addError.response.json()).toMatchObject({
        code: 'role.management_api_scopes_not_assignable_to_organization_role',
      });

      // eslint-disable-next-line no-await-in-loop -- sequential scope replacement test
      const replaceError: unknown = await organizationApi.roleApi
        .replaceResourceScopes(role.id, [customerAllScope.id, managementApiAllScope.id])
        .catch((error: unknown) => error);
      assert(replaceError instanceof HTTPError);
      expect(replaceError.response.status).toBe(422);
      // eslint-disable-next-line no-await-in-loop -- read JSON error body
      expect(await replaceError.response.json()).toMatchObject({
        code: 'role.management_api_scopes_not_assignable_to_organization_role',
      });
    }
  });

  it('strips Management API scopes and rejects organization-scoped tokens on the Management API', async () => {
    const resources = await getResources();
    const managementApiResource = resources.find(({ indicator }) => isManagementApi(indicator));
    assert(managementApiResource, 'Expected tenant Management API resource');
    const managementApiScopes = await getScopes(managementApiResource.id);
    const managementApiAllScope = managementApiScopes.find(({ name }) => name === 'all');
    assert(managementApiAllScope, 'Expected Management API `all` scope');

    const organization = await organizationApi.create({ name: 'test-org-' + randomId() });
    const app = await createApplicationWithSecret(
      'test-m2m-' + randomId(),
      ApplicationType.MachineToMachine
    );
    const role = await createRole({
      name: 'test-mapi-role-' + randomId(),
      type: RoleType.MachineToMachine,
      scopeIds: [managementApiAllScope.id],
    });
    const organizationRole = await organizationApi.roleApi.create({
      name: 'test-org-mapi-role-' + randomId(),
      type: RoleType.MachineToMachine,
    });

    try {
      await assignRolesToApplication(app.id, [role.id]);
      await organizationApi.applications.add(organization.id, [app.id]);
      // Seed a legacy/bypassed Management API scope relation directly in the database so this test
      // exercises runtime OIDC scope stripping rather than an empty organization role.
      await pool.query(sql`
        insert into organization_role_resource_scope_relations (
          tenant_id,
          organization_role_id,
          scope_id
        )
        values (
          ${defaultTenantId},
          ${organizationRole.id},
          ${managementApiAllScope.id}
        )
      `);
      await organizationApi.addApplicationRoles(organization.id, app.id, [organizationRole.id]);

      // Sanity check: a global M2M token without `organization_id` still receives `all` and works.
      const globalTokenResponse = await oidcApi
        .post('token', {
          body: new URLSearchParams({
            client_id: app.id,
            client_secret: app.secret,
            grant_type: 'client_credentials',
            resource: managementApiResource.indicator,
            scope: 'all',
          }),
        })
        .json<TokenResponse>();

      expect(globalTokenResponse.scope).toBe('all');
      const globalVerified = await jwtVerify(globalTokenResponse.access_token, jwkSet, {
        audience: managementApiResource.indicator,
      });
      expect(globalVerified.payload.scope).toBe('all');
      expect(globalVerified.payload.organization_id).toBeUndefined();

      const globalResponse = await api.get('applications', {
        headers: { authorization: `Bearer ${globalTokenResponse.access_token}` },
      });
      expect(globalResponse.status).toBe(200);

      // Organization-scoped `client_credentials` targeting the Management API must strip
      // Management API scopes and be rejected by Management API `koaAuth` with 403.
      const orgTokenResponse = await oidcApi
        .post('token', {
          body: new URLSearchParams({
            client_id: app.id,
            client_secret: app.secret,
            grant_type: 'client_credentials',
            resource: managementApiResource.indicator,
            organization_id: organization.id,
            scope: 'all',
          }),
        })
        .json<TokenResponse>();

      expect(orgTokenResponse.scope).toBeUndefined();
      const orgVerified = await jwtVerify(orgTokenResponse.access_token, jwkSet, {
        audience: managementApiResource.indicator,
      });
      expect(orgVerified.payload.scope).toBeUndefined();
      expect(orgVerified.payload.organization_id).toBe(organization.id);

      await expectRejects(
        api.get('applications', {
          headers: { authorization: `Bearer ${orgTokenResponse.access_token}` },
        }),
        {
          code: 'auth.forbidden',
          status: 403,
        }
      );
    } finally {
      await Promise.all([deleteApplication(app.id), deleteRole(role.id)]);
    }
  });
});

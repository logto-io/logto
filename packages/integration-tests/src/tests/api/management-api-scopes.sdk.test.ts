import assert from 'node:assert';

import {
  ClientCredentialsError,
  createManagementApi,
  readonlyManagementApiScopes,
} from '@logto/api/management';
import {
  ApplicationType,
  defaultTenantId,
  isManagementApi,
  ManagementApiScope,
  managementApiScopeDescriptions,
  RoleType,
  type Scope,
} from '@logto/schemas';
import { generateStandardId } from '@logto/shared';
import { assertEnv } from '@silverhand/essentials';
import { createInterceptorsPreset, createPool, sql, type DatabasePool } from '@silverhand/slonik';

import {
  assignRolesToApplication,
  createApplicationWithSecret,
  deleteApplication,
} from '#src/api/application.js';
import { getResources } from '#src/api/resource.js';
import { assignScopesToRole, createRole, deleteRole } from '#src/api/role.js';
import { getScopes } from '#src/api/scope.js';
import { logtoUrl } from '#src/constants.js';
import { UserApiTest } from '#src/helpers/user.js';
import { devFeatureTest, generateTestName, generateUsername } from '#src/utils.js';

const { jest } = import.meta;

const requiredTestScopes = [
  ManagementApiScope.ReadUsers,
  ManagementApiScope.ReadRoles,
  ManagementApiScope.CreateSubjectTokens,
] as const;

type UntypedManagementClient = {
  get: (path: string) => Promise<{ data?: unknown; error?: unknown; response: Response }>;
  post: (
    path: string,
    init: { body: unknown }
  ) => Promise<{ data?: unknown; error?: unknown; response: Response }>;
};

devFeatureTest.describe('@logto/api explicit Management API scopes', () => {
  const userApi = new UserApiTest();
  const insertedScopeIds: string[] = [];

  /* eslint-disable @silverhand/fp/no-let -- initialized in beforeAll */
  let pool: DatabasePool;
  let scopesByName: Map<ManagementApiScope, Scope>;
  /* eslint-enable @silverhand/fp/no-let */

  beforeAll(async () => {
    /* eslint-disable @silverhand/fp/no-mutation -- initialized in beforeAll */
    pool = await createPool(assertEnv('DB_URL'), {
      interceptors: createInterceptorsPreset(),
    });
    /* eslint-enable @silverhand/fp/no-mutation */

    const resources = await getResources();
    const managementApiResource = resources.find(({ indicator }) => isManagementApi(indicator));
    assert(managementApiResource, 'Expected tenant Management API resource');

    // Ensure the built-in scopes exercised by this suite exist even before OSS seeding/backfill
    // lands; track only rows inserted here so afterAll leaves pre-seeded scopes intact.
    for (const scopeName of requiredTestScopes) {
      // eslint-disable-next-line no-await-in-loop -- small fixed setup list
      const inserted = await pool.maybeOne<{ id: string }>(sql`
        insert into scopes (tenant_id, id, resource_id, name, description)
        values (
          ${defaultTenantId},
          ${generateStandardId()},
          ${managementApiResource.id},
          ${scopeName},
          ${managementApiScopeDescriptions[scopeName]}
        )
        on conflict (tenant_id, resource_id, name) do nothing
        returning id
      `);

      if (inserted) {
        // eslint-disable-next-line @silverhand/fp/no-mutating-methods -- track created fixture IDs for cleanup
        insertedScopeIds.push(inserted.id);
      }
    }

    const managementApiScopes = await getScopes(managementApiResource.id, {
      searchParams: { page_size: '100' },
    });

    /* eslint-disable @silverhand/fp/no-mutation -- initialized in beforeAll */
    scopesByName = new Map(
      requiredTestScopes.map((name) => {
        const found = managementApiScopes.find((scope) => scope.name === name);
        assert(found, `Expected Management API scope ${name}`);
        return [name, found];
      })
    );
    /* eslint-enable @silverhand/fp/no-mutation */
  });

  afterAll(async () => {
    await userApi.cleanUp();

    if (insertedScopeIds.length > 0) {
      await pool.query(sql`
        delete from scopes
        where tenant_id = ${defaultTenantId}
          and id = any(${sql.array(insertedScopeIds, 'varchar')})
      `);
    }

    await pool.end();
  });

  it('supports explicit scopes and readonlyManagementApiScopes subset validation', async () => {
    const readUsersScope = scopesByName.get(ManagementApiScope.ReadUsers);
    assert(readUsersScope);

    const m2mApp = await createApplicationWithSecret(
      generateTestName(),
      ApplicationType.MachineToMachine
    );
    const role = await createRole({
      name: generateTestName(),
      type: RoleType.MachineToMachine,
      scopeIds: [readUsersScope.id],
    });
    // eslint-disable-next-line @typescript-eslint/no-empty-function -- silence expected subset warning
    const warnSpy = jest.spyOn(console, 'warn').mockImplementation(() => {});

    try {
      await assignRolesToApplication(m2mApp.id, [role.id]);

      const { apiClient } = createManagementApi(defaultTenantId, {
        clientId: m2mApp.id,
        clientSecret: m2mApp.secret,
        baseUrl: logtoUrl,
        scopes: [ManagementApiScope.ReadUsers, ManagementApiScope.ReadUsers],
      });
      const client = apiClient as unknown as UntypedManagementClient;

      const usersResponse = await client.get('/api/users');
      expect(usersResponse.response.status).toBe(200);
      expect(Array.isArray(usersResponse.data)).toBe(true);

      const forbiddenWrite = await client.post('/api/users', {
        body: { username: generateUsername() },
      });
      expect(forbiddenWrite.response.status).toBe(403);

      const forbiddenRoles = await client.get('/api/roles');
      expect(forbiddenRoles.response.status).toBe(403);
      expect(warnSpy).not.toHaveBeenCalled();

      // Requesting the full readonly preset with a `read:users`-only app succeeds via subset
      // validation, warns once about missing scopes, and still enforces 403 on ungranted routes.
      const { apiClient: readonlyApiClient } = createManagementApi(defaultTenantId, {
        clientId: m2mApp.id,
        clientSecret: m2mApp.secret,
        baseUrl: logtoUrl,
        scopes: readonlyManagementApiScopes,
      });
      const readonlyClient = readonlyApiClient as unknown as UntypedManagementClient;

      const firstReadonlyUsers = await readonlyClient.get('/api/users');
      const secondReadonlyUsers = await readonlyClient.get('/api/users');
      const readonlyForbiddenRoles = await readonlyClient.get('/api/roles');

      expect(firstReadonlyUsers.response.status).toBe(200);
      expect(secondReadonlyUsers.response.status).toBe(200);
      expect(readonlyForbiddenRoles.response.status).toBe(403);
      expect(warnSpy).toHaveBeenCalledTimes(1);
      expect(String(warnSpy.mock.calls[0]?.[0])).toContain(ManagementApiScope.ReadRoles);
    } finally {
      warnSpy.mockRestore();
      await Promise.all([deleteApplication(m2mApp.id), deleteRole(role.id)]);
    }
  });

  it('supports standalone create:subject_tokens without falling back to all', async () => {
    const createSubjectTokensScope = scopesByName.get(ManagementApiScope.CreateSubjectTokens);
    assert(createSubjectTokensScope);

    const user = await userApi.create({ username: generateUsername() });
    const m2mApp = await createApplicationWithSecret(
      generateTestName(),
      ApplicationType.MachineToMachine
    );
    const role = await createRole({
      name: generateTestName(),
      type: RoleType.MachineToMachine,
      scopeIds: [createSubjectTokensScope.id],
    });

    try {
      await assignRolesToApplication(m2mApp.id, [role.id]);

      const { apiClient } = createManagementApi(defaultTenantId, {
        clientId: m2mApp.id,
        clientSecret: m2mApp.secret,
        baseUrl: logtoUrl,
        scopes: [ManagementApiScope.CreateSubjectTokens],
      });
      const client = apiClient as unknown as UntypedManagementClient;

      const subjectTokenResponse = await client.post('/api/subject-tokens', {
        body: { userId: user.id },
      });
      expect(subjectTokenResponse.response.status).toBe(201);
      expect(subjectTokenResponse.data).toEqual(
        expect.objectContaining({
          // eslint-disable-next-line @typescript-eslint/no-unsafe-assignment -- Jest's asymmetric matcher is typed as any.
          subjectToken: expect.any(String),
        })
      );

      const forbiddenUsers = await client.get('/api/users');
      expect(forbiddenUsers.response.status).toBe(403);
    } finally {
      await Promise.all([deleteApplication(m2mApp.id), deleteRole(role.id)]);
    }
  });

  it('rejects empty granted scopes without caching and recovers once granted', async () => {
    const readRolesScope = scopesByName.get(ManagementApiScope.ReadRoles);
    assert(readRolesScope);

    const m2mApp = await createApplicationWithSecret(
      generateTestName(),
      ApplicationType.MachineToMachine
    );
    const role = await createRole({
      name: generateTestName(),
      type: RoleType.MachineToMachine,
    });

    try {
      await assignRolesToApplication(m2mApp.id, [role.id]);

      const { apiClient } = createManagementApi(defaultTenantId, {
        clientId: m2mApp.id,
        clientSecret: m2mApp.secret,
        baseUrl: logtoUrl,
        scopes: [ManagementApiScope.ReadRoles],
      });
      const client = apiClient as unknown as UntypedManagementClient;

      await expect(client.get('/api/roles')).rejects.toBeInstanceOf(ClientCredentialsError);

      await assignScopesToRole([readRolesScope.id], role.id);

      const rolesResponse = await client.get('/api/roles');
      expect(rolesResponse.response.status).toBe(200);
      expect(Array.isArray(rolesResponse.data)).toBe(true);
    } finally {
      await Promise.all([deleteApplication(m2mApp.id), deleteRole(role.id)]);
    }
  });
});

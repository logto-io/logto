import { getManagementApiResourceIndicator, type Role, type Scope } from '@logto/schemas';
import { pickDefault } from '@logto/shared/esm';

import {
  mockAdminUserRole,
  mockResource,
  mockScope,
  mockScopeWithResource,
} from '#src/__mocks__/index.js';
import { resetDevFeaturesEnabled, setDevFeaturesEnabled } from '#src/test-utils/dev-features.js';
import { mockId, mockIdGenerators } from '#src/test-utils/nanoid.js';
import { createMockQuotaLibrary } from '#src/test-utils/quota.js';
import { MockTenant } from '#src/test-utils/tenant.js';
import { createRequester } from '#src/utils/test-utils.js';

const { jest } = import.meta;

await mockIdGenerators();

const roles = {
  findRoles: jest.fn(async (): Promise<Role[]> => [mockAdminUserRole]),
  countRoles: jest.fn(async () => ({ count: 10 })),
  insertRole: jest.fn(async (data) => ({
    ...data,
    id: mockAdminUserRole.id,
  })),
  findRoleById: jest.fn(),
  updateRoleById: jest.fn(async (id, data) => ({
    ...mockAdminUserRole,
    ...data,
  })),
  findRolesByRoleIds: jest.fn(),
};
const { findRoleById } = roles;

const scopes = {
  findScopeById: jest.fn(),
  findScopesByIds: jest.fn(),
  findScopesByIdsAndResourceIndicator: jest.fn(async (): Promise<readonly Scope[]> => []),
  countScopesByScopeIds: jest.fn(async () => ({ count: 1 })),
  searchScopesByScopeIds: jest.fn(async () => [mockScope]),
};
const { findScopesByIds, findScopesByIdsAndResourceIndicator } = scopes;

const resources = {
  findResourcesByIds: jest.fn(async () => [mockResource]),
};

const rolesScopes = {
  insertRolesScopes: jest.fn(),
  findRolesScopesByRoleId: jest.fn(),
  deleteRolesScope: jest.fn(),
  replaceRolesScopes: jest.fn(),
};
const { insertRolesScopes, findRolesScopesByRoleId, replaceRolesScopes } = rolesScopes;

const users = {
  findUserById: jest.fn(),
};

const rolesScopesLibrary = {
  validateRoleScopeAssignment: jest.fn(),
  validateRoleScopes: jest.fn(),
};
const { validateRoleScopeAssignment, validateRoleScopes } = rolesScopesLibrary;

const quotaLibrary = createMockQuotaLibrary();

const roleRoutes = await pickDefault(import('./role.scope.js'));

const tenantContext = new MockTenant(
  undefined,
  {
    users,
    rolesScopes,
    resources,
    scopes,
    roles,
  },
  undefined,
  {
    quota: quotaLibrary,
    roleScopes: rolesScopesLibrary,
  }
);

describe('role scope routes', () => {
  const roleRequester = createRequester({ authedRoutes: roleRoutes, tenantContext });

  beforeEach(() => {
    jest.clearAllMocks();
    findScopesByIdsAndResourceIndicator.mockResolvedValue([]);
  });

  afterEach(() => {
    resetDevFeaturesEnabled();
  });

  it('GET /roles/:id/scopes', async () => {
    findRoleById.mockResolvedValueOnce(mockAdminUserRole);
    findRolesScopesByRoleId.mockResolvedValueOnce([]);
    findScopesByIds.mockResolvedValueOnce([mockScope]);
    const response = await roleRequester.get(`/roles/${mockAdminUserRole.id}/scopes`);
    expect(response.status).toEqual(200);
    expect(response.body).toEqual([mockScopeWithResource]);
  });

  it('GET /roles/:id/scopes (with pagination)', async () => {
    findRoleById.mockResolvedValueOnce(mockAdminUserRole);
    findRolesScopesByRoleId.mockResolvedValueOnce([]);
    findScopesByIds.mockResolvedValueOnce([mockScope]);
    const response = await roleRequester.get(`/roles/${mockAdminUserRole.id}/scopes?page=1`);
    expect(response.status).toEqual(200);
    expect(response.body).toEqual([mockScopeWithResource]);
  });

  it('POST /roles/:id/scopes', async () => {
    findRolesScopesByRoleId.mockResolvedValue([]);
    findScopesByIds.mockResolvedValueOnce([]);
    const response = await roleRequester.post(`/roles/${mockAdminUserRole.id}/scopes`).send({
      scopeIds: [mockScope.id],
    });
    expect(response.status).toEqual(201);
    expect(quotaLibrary.guardTenantUsageByKey).toHaveBeenCalledWith('scopesPerRoleLimit', {
      entityId: mockAdminUserRole.id,
      consumeUsageCount: 1,
    });
    expect(validateRoleScopeAssignment).toHaveBeenCalledWith([mockScope.id], mockAdminUserRole.id);
    expect(insertRolesScopes).toHaveBeenCalledWith([
      { id: mockId, roleId: mockAdminUserRole.id, scopeId: mockScope.id },
    ]);
  });

  it('POST /roles/:id/scopes skips scopesPerRoleLimit when all scopes belong to Management API and dev features are enabled', async () => {
    setDevFeaturesEnabled(true);
    const mapiScopeA = { ...mockScope, id: 'mapi-scope-a' };
    const mapiScopeB = { ...mockScope, id: 'mapi-scope-b' };
    findScopesByIdsAndResourceIndicator.mockResolvedValueOnce([mapiScopeA, mapiScopeB]);
    findRolesScopesByRoleId.mockResolvedValueOnce([]);
    findScopesByIds.mockResolvedValueOnce([]);

    const response = await roleRequester.post(`/roles/${mockAdminUserRole.id}/scopes`).send({
      scopeIds: [mapiScopeA.id, mapiScopeB.id],
    });

    expect(response.status).toEqual(201);
    expect(findScopesByIdsAndResourceIndicator).toHaveBeenCalledWith(
      [mapiScopeA.id, mapiScopeB.id],
      getManagementApiResourceIndicator(tenantContext.id)
    );
    expect(quotaLibrary.guardTenantUsageByKey).not.toHaveBeenCalled();
  });

  it('POST /roles/:id/scopes counts only non-Management API scopes toward scopesPerRoleLimit when dev features are enabled', async () => {
    setDevFeaturesEnabled(true);
    const mapiScope = { ...mockScope, id: 'mapi-scope' };
    const customScopeId = 'custom-scope';
    findScopesByIdsAndResourceIndicator.mockResolvedValueOnce([mapiScope]);
    findRolesScopesByRoleId.mockResolvedValueOnce([]);
    findScopesByIds.mockResolvedValueOnce([]);

    const response = await roleRequester.post(`/roles/${mockAdminUserRole.id}/scopes`).send({
      scopeIds: [mapiScope.id, customScopeId],
    });

    expect(response.status).toEqual(201);
    expect(quotaLibrary.guardTenantUsageByKey).toHaveBeenCalledWith('scopesPerRoleLimit', {
      entityId: mockAdminUserRole.id,
      consumeUsageCount: 1,
    });
  });

  it('POST /roles/:id/scopes counts all scopes toward scopesPerRoleLimit when dev features are disabled', async () => {
    setDevFeaturesEnabled(false);
    const mapiScopeId = 'mapi-scope';
    const customScopeId = 'custom-scope';
    findRolesScopesByRoleId.mockResolvedValueOnce([]);
    findScopesByIds.mockResolvedValueOnce([]);

    const response = await roleRequester.post(`/roles/${mockAdminUserRole.id}/scopes`).send({
      scopeIds: [mapiScopeId, customScopeId],
    });

    expect(response.status).toEqual(201);
    expect(findScopesByIdsAndResourceIndicator).not.toHaveBeenCalled();
    expect(quotaLibrary.guardTenantUsageByKey).toHaveBeenCalledWith('scopesPerRoleLimit', {
      entityId: mockAdminUserRole.id,
      consumeUsageCount: 2,
    });
  });

  it('DELETE /roles/:id/scopes/:scopeId', async () => {
    findRoleById.mockResolvedValueOnce(mockAdminUserRole);
    findRolesScopesByRoleId.mockResolvedValueOnce([]);
    const response = await roleRequester.delete(
      `/roles/${mockAdminUserRole.id}/scopes/${mockScope.id}`
    );
    expect(response.status).toEqual(204);
  });

  describe('PUT /roles/:id/scopes', () => {
    beforeEach(() => {
      findRoleById.mockReset();
      findRolesScopesByRoleId.mockReset();
    });

    it('replaces role scopes atomically and validates only added scopes', async () => {
      findRoleById.mockResolvedValueOnce(mockAdminUserRole);
      findRolesScopesByRoleId.mockResolvedValueOnce([
        { id: 'rs-1', roleId: mockAdminUserRole.id, scopeId: 'keep-scope', tenantId: 'default' },
        { id: 'rs-2', roleId: mockAdminUserRole.id, scopeId: 'remove-scope', tenantId: 'default' },
      ]);

      const response = await roleRequester.put(`/roles/${mockAdminUserRole.id}/scopes`).send({
        scopeIds: ['keep-scope', 'add-scope-1', 'add-scope-1', 'add-scope-2'],
      });

      expect(response.status).toEqual(204);
      expect(validateRoleScopes).toHaveBeenCalledWith(
        ['add-scope-1', 'add-scope-2'],
        mockAdminUserRole.type
      );
      expect(quotaLibrary.guardTenantUsageByKey).toHaveBeenCalledWith('scopesPerRoleLimit', {
        entityId: mockAdminUserRole.id,
        consumeUsageCount: 1,
      });
      expect(replaceRolesScopes).toHaveBeenCalledWith(
        mockAdminUserRole.id,
        ['add-scope-1', 'add-scope-2'],
        ['remove-scope']
      );
    });

    it('allows clearing all role scopes without validation or quota checks', async () => {
      findRoleById.mockResolvedValueOnce(mockAdminUserRole);
      findRolesScopesByRoleId.mockResolvedValueOnce([
        { id: 'rs-1', roleId: mockAdminUserRole.id, scopeId: 'remove-scope', tenantId: 'default' },
      ]);

      const response = await roleRequester.put(`/roles/${mockAdminUserRole.id}/scopes`).send({
        scopeIds: [],
      });

      expect(response.status).toEqual(204);
      expect(validateRoleScopes).not.toHaveBeenCalled();
      expect(quotaLibrary.guardTenantUsageByKey).not.toHaveBeenCalled();
      expect(replaceRolesScopes).toHaveBeenCalledWith(mockAdminUserRole.id, [], ['remove-scope']);
    });

    it('skips quota guard when only Management API scopes are added', async () => {
      const mapiScope = { ...mockScope, id: 'mapi-read-users' };
      findRoleById.mockResolvedValueOnce(mockAdminUserRole);
      findRolesScopesByRoleId.mockResolvedValueOnce([
        {
          id: 'rs-1',
          roleId: mockAdminUserRole.id,
          scopeId: 'custom-existing',
          tenantId: 'default',
        },
      ]);
      findScopesByIdsAndResourceIndicator.mockResolvedValueOnce([mapiScope]);

      const response = await roleRequester.put(`/roles/${mockAdminUserRole.id}/scopes`).send({
        scopeIds: ['custom-existing', mapiScope.id],
      });

      expect(response.status).toEqual(204);
      expect(findScopesByIdsAndResourceIndicator).toHaveBeenCalledWith(
        [mapiScope.id],
        getManagementApiResourceIndicator(tenantContext.id)
      );
      expect(quotaLibrary.guardTenantUsageByKey).not.toHaveBeenCalled();
      expect(replaceRolesScopes).toHaveBeenCalledWith(mockAdminUserRole.id, [mapiScope.id], []);
    });

    it('uses net non-Management API delta for quota when swapping scopes', async () => {
      const removedMapiScope = { ...mockScope, id: 'mapi-old' };
      findRoleById.mockResolvedValueOnce(mockAdminUserRole);
      findRolesScopesByRoleId.mockResolvedValueOnce([
        { id: 'rs-1', roleId: mockAdminUserRole.id, scopeId: 'custom-old', tenantId: 'default' },
        {
          id: 'rs-2',
          roleId: mockAdminUserRole.id,
          scopeId: removedMapiScope.id,
          tenantId: 'default',
        },
      ]);
      findScopesByIdsAndResourceIndicator.mockResolvedValueOnce([removedMapiScope]);

      const response = await roleRequester.put(`/roles/${mockAdminUserRole.id}/scopes`).send({
        scopeIds: ['custom-new'],
      });

      expect(response.status).toEqual(204);
      expect(quotaLibrary.guardTenantUsageByKey).toHaveBeenCalledWith('scopesPerRoleLimit', {
        entityId: mockAdminUserRole.id,
        consumeUsageCount: 0,
      });
      expect(replaceRolesScopes).toHaveBeenCalledWith(
        mockAdminUserRole.id,
        ['custom-new'],
        ['custom-old', removedMapiScope.id]
      );
    });

    it('is not mounted when dev features are disabled', async () => {
      setDevFeaturesEnabled(false);
      const disabledRequester = createRequester({ authedRoutes: roleRoutes, tenantContext });

      const response = await disabledRequester.put(`/roles/${mockAdminUserRole.id}/scopes`).send({
        scopeIds: [],
      });

      expect([404, 405]).toContain(response.status);
    });
  });
});

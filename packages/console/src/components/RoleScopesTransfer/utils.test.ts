import {
  getManagementApiResourceIndicator,
  managementApiScopeCatalog,
  ManagementApiScope,
  PredefinedScope,
  readonlyManagementApiScopes,
  type Resource,
  type ScopeResponse,
} from '@logto/schemas';

import { type EnvTestUtils, mockEnv, resetMockEnv } from '@/test-utils/env';

import {
  countQuotaScopes,
  getManagementApiScopeDescription,
  groupManagementApiScopes,
  toggleScopesSelection,
} from './utils';

jest.mock('@/consts/env', () => jest.requireActual<EnvTestUtils>('@/test-utils/env').mockEnvModule);

const managementApiResource: Resource = {
  tenantId: 'default',
  id: 'management-api',
  indicator: getManagementApiResourceIndicator('default'),
  name: 'Logto Management API',
  accessTokenTtl: 3600,
  isDefault: false,
};

const customApiResource: Resource = {
  tenantId: 'default',
  id: 'custom-api',
  indicator: 'https://api.example.com',
  name: 'Example API',
  accessTokenTtl: 3600,
  isDefault: false,
};

const makeScope = (
  id: string,
  name: string,
  resource: Resource = managementApiResource
): ScopeResponse => ({
  tenantId: 'default',
  id,
  resourceId: resource.id,
  name,
  description: `Description for ${name}`,
  createdAt: 0,
  resource,
});

describe('RoleScopesTransfer utils', () => {
  beforeEach(() => {
    resetMockEnv();
  });

  describe('groupManagementApiScopes', () => {
    it('groups full-access, read-only, write, and legacy scopes in catalog order', () => {
      const allScope = makeScope('scope-all', PredefinedScope.All);
      const legacyScope = makeScope('scope-legacy', 'custom:legacy');
      const catalogScopes = managementApiScopeCatalog.map((_, index) => {
        const entry = managementApiScopeCatalog[managementApiScopeCatalog.length - 1 - index]!;
        return makeScope(`scope-${index}`, entry.name);
      });

      const grouped = groupManagementApiScopes([legacyScope, ...catalogScopes, allScope]);
      const expectedWriteCount =
        managementApiScopeCatalog.length - readonlyManagementApiScopes.length;

      expect(grouped.fullAccess.map(({ name }) => name)).toEqual([PredefinedScope.All]);
      expect(grouped.readOnly.map(({ name }) => name)).toEqual([...readonlyManagementApiScopes]);
      expect(grouped.readOnly).toHaveLength(readonlyManagementApiScopes.length);
      expect(grouped.write).toHaveLength(expectedWriteCount);
      expect(grouped.write.every(({ name }) => !name.startsWith('read:'))).toBe(true);
      expect(grouped.write[0]?.name).toBe(ManagementApiScope.CreateUsers);
      expect(grouped.other.map(({ name }) => name)).toEqual(['custom:legacy']);
    });
  });

  describe('toggleScopesSelection', () => {
    const readUsers = makeScope('read-users', ManagementApiScope.ReadUsers);
    const readRoles = makeScope('read-roles', ManagementApiScope.ReadRoles);
    const updateUsers = makeScope('update-users', ManagementApiScope.UpdateUsers);
    const customScope = makeScope('custom-1', 'read:orders', customApiResource);

    it('selects all target scopes while preserving non-target selections', () => {
      const result = toggleScopesSelection([customScope, readUsers], [readUsers, readRoles]);

      expect(result.map(({ id }) => id)).toEqual(['read-users', 'read-roles', 'custom-1']);
    });

    it('deselects all target scopes when every target is already selected', () => {
      const result = toggleScopesSelection(
        [readUsers, readRoles, updateUsers, customScope],
        [readUsers, readRoles]
      );

      expect(result.map(({ id }) => id)).toEqual(['update-users', 'custom-1']);
    });
  });

  describe('countQuotaScopes', () => {
    const mapiRead = makeScope('mapi-read', ManagementApiScope.ReadUsers);
    const mapiWrite = makeScope('mapi-write', ManagementApiScope.UpdateUsers);
    const customScope = makeScope('custom-1', 'read:orders', customApiResource);

    it('excludes Management API scopes when isDevFeaturesEnabled is true', () => {
      mockEnv({ isDevFeaturesEnabled: true });

      expect(countQuotaScopes([mapiRead, mapiWrite])).toBe(0);
      expect(countQuotaScopes([mapiRead, mapiWrite, customScope])).toBe(1);
    });

    it('includes Management API scopes when isDevFeaturesEnabled is false', () => {
      mockEnv({ isDevFeaturesEnabled: false });

      expect(countQuotaScopes([mapiRead, mapiWrite])).toBe(2);
      expect(countQuotaScopes([mapiRead, mapiWrite, customScope])).toBe(3);
    });
  });

  describe('getManagementApiScopeDescription', () => {
    const mapiRead = makeScope('mapi-read', ManagementApiScope.ReadUsers);
    const customScope = makeScope('custom-1', 'read:orders', customApiResource);

    it('returns description only for Management API scopes when flag is on', () => {
      mockEnv({ isDevFeaturesEnabled: true });

      expect(getManagementApiScopeDescription(mapiRead)).toBe(mapiRead.description);
      expect(getManagementApiScopeDescription({ ...mapiRead, description: '' })).toBeUndefined();
      expect(getManagementApiScopeDescription(customScope)).toBeUndefined();
    });

    it('returns undefined when flag is off', () => {
      mockEnv({ isDevFeaturesEnabled: false });

      expect(getManagementApiScopeDescription(mapiRead)).toBeUndefined();
    });
  });
});

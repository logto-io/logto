import {
  getManagementApiResourceIndicator,
  ManagementApiScope,
  PredefinedScope,
  RoleType,
  type Scope,
  Scopes,
} from '@logto/schemas';

import { mockResource, mockScope } from '#src/__mocks__/index.js';
import RequestError from '#src/errors/RequestError/index.js';
import { resetDevFeaturesEnabled, setDevFeaturesEnabled } from '#src/test-utils/dev-features.js';
import { MockQueries } from '#src/test-utils/tenant.js';

import { createRoleScopeLibrary } from './role-scope.js';

const { jest } = import.meta;

const managementApiResource = {
  ...mockResource,
  id: 'mapi-resource',
  indicator: getManagementApiResourceIndicator('default'),
};

const customApiResource = {
  ...mockResource,
  id: 'custom-resource',
  indicator: 'https://api.example.com',
};

const mapiAllScope = {
  ...mockScope,
  id: 'mapi-all',
  resourceId: managementApiResource.id,
  name: PredefinedScope.All,
};

const mapiReadUsersScope = {
  ...mockScope,
  id: 'mapi-read-users',
  resourceId: managementApiResource.id,
  name: ManagementApiScope.ReadUsers,
};

const customReadUsersScope = {
  ...mockScope,
  id: 'custom-read-users',
  resourceId: customApiResource.id,
  name: ManagementApiScope.ReadUsers,
};

const m2mRole = {
  tenantId: 'default',
  id: 'm2m-role',
  name: 'M2M role',
  description: 'M2M role',
  type: RoleType.MachineToMachine,
  isDefault: false,
};

const userRole = {
  tenantId: 'default',
  id: 'user-role',
  name: 'User role',
  description: 'User role',
  type: RoleType.User,
  isDefault: false,
};

const scopeById = new Map<string, Scope>([
  [mapiAllScope.id, mapiAllScope],
  [mapiReadUsersScope.id, mapiReadUsersScope],
  [customReadUsersScope.id, customReadUsersScope],
]);

const resourceById = new Map([
  [managementApiResource.id, managementApiResource],
  [customApiResource.id, customApiResource],
]);

const roleById = new Map([
  [m2mRole.id, m2mRole],
  [userRole.id, userRole],
]);

const createLibrary = () => {
  const queries = new MockQueries({
    roles: {
      findRoleById: jest.fn(async (id: string) => {
        const role = roleById.get(id);
        if (!role) {
          throw new Error(`Unexpected role ${id}`);
        }
        return role;
      }),
    },
    scopes: {
      findScopeById: jest.fn(async (id: string) => {
        const scope = scopeById.get(id);
        if (!scope) {
          throw new RequestError({
            code: 'entity.not_exists_with_id',
            name: Scopes.table,
            id,
            status: 404,
          });
        }
        return scope;
      }),
    },
    resources: {
      findResourceById: jest.fn(async (id: string) => {
        const resource = resourceById.get(id);
        if (!resource) {
          throw new Error(`Unexpected resource ${id}`);
        }
        return resource;
      }),
    },
    rolesScopes: {
      findRolesScopesByRoleId: jest.fn(async () => []),
    },
  });

  return createRoleScopeLibrary(queries);
};

describe('validateRoleScopeAssignment', () => {
  afterEach(() => {
    resetDevFeaturesEnabled();
  });

  it('rejects assigning non-`all` built-in Management API scopes to M2M and user roles when dev features are off', async () => {
    setDevFeaturesEnabled(false);
    const { validateRoleScopeAssignment } = createLibrary();

    const expectedError = new RequestError({
      code: 'entity.not_exists_with_id',
      name: Scopes.table,
      id: mapiReadUsersScope.id,
      status: 404,
    });

    await expect(
      validateRoleScopeAssignment([mapiReadUsersScope.id], m2mRole.id)
    ).rejects.toMatchError(expectedError);
    await expect(
      validateRoleScopeAssignment([mapiReadUsersScope.id], userRole.id)
    ).rejects.toMatchError(expectedError);
  });

  it('allows `all` on M2M roles and same-named customer API scopes when dev features are off', async () => {
    setDevFeaturesEnabled(false);
    const { validateRoleScopeAssignment } = createLibrary();

    await expect(
      validateRoleScopeAssignment([mapiAllScope.id, customReadUsersScope.id], m2mRole.id)
    ).resolves.toBeUndefined();
    await expect(
      validateRoleScopeAssignment([customReadUsersScope.id], userRole.id)
    ).resolves.toBeUndefined();
    await expect(validateRoleScopeAssignment([mapiAllScope.id], userRole.id)).rejects.toMatchError(
      new RequestError('role.management_api_scopes_not_assignable_to_user_role')
    );
  });

  it('allows non-`all` Management API scopes on M2M roles and blocks them on user roles when dev features are on', async () => {
    setDevFeaturesEnabled(true);
    const { validateRoleScopeAssignment } = createLibrary();

    await expect(
      validateRoleScopeAssignment([mapiReadUsersScope.id], m2mRole.id)
    ).resolves.toBeUndefined();
    await expect(
      validateRoleScopeAssignment([mapiReadUsersScope.id], userRole.id)
    ).rejects.toMatchError(
      new RequestError('role.management_api_scopes_not_assignable_to_user_role')
    );
  });
});

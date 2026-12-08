import {
  accountCenterApplicationId,
  Applications,
  demoAppApplicationId,
  deviceDemoAppApplicationId,
  getManagementApiResourceIndicator,
  ManagementApiScope,
  PredefinedScope,
  type Application,
} from '@logto/schemas';
import { createMockPool, createMockQueryResult } from '@silverhand/slonik';

import { mockApplication, mockScope } from '#src/__mocks__/index.js';
import RequestError from '#src/errors/RequestError/index.js';
import { createApplicationLibrary } from '#src/libraries/application.js';
import { ApplicationRoleRelationQueries } from '#src/queries/organization/application-role-relations.js';
import { UserRoleRelationQueries } from '#src/queries/organization/user-role-relations.js';
import { resetDevFeaturesEnabled, setDevFeaturesEnabled } from '#src/test-utils/dev-features.js';
import { MockQueries, MockTenant } from '#src/test-utils/tenant.js';

import {
  findResourceScopes,
  isThirdPartyApplication,
  resolveIsThirdPartyApplication,
} from './resource.js';

const { jest } = import.meta;

describe('isThirdPartyApplication()', () => {
  const findApplicationById = jest.fn(async (): Promise<Application> => mockApplication);
  const queries = new MockQueries({ applications: { findApplicationById } });

  afterEach(() => {
    findApplicationById.mockClear();
  });

  it.each([demoAppApplicationId, accountCenterApplicationId])(
    'should treat the built-in client %s as first-party without a database lookup',
    async (applicationId) => {
      await expect(isThirdPartyApplication(queries, applicationId)).resolves.toBe(false);
      expect(findApplicationById).not.toHaveBeenCalled();
    }
  );

  it('should treat the built-in device-demo-app client as third-party without a database lookup', async () => {
    await expect(isThirdPartyApplication(queries, deviceDemoAppApplicationId)).resolves.toBe(true);
    expect(findApplicationById).not.toHaveBeenCalled();
  });

  it('should return the stored flag for a registered application', async () => {
    findApplicationById.mockResolvedValueOnce({ ...mockApplication, isThirdParty: true });
    await expect(isThirdPartyApplication(queries, mockApplication.id)).resolves.toBe(true);

    findApplicationById.mockResolvedValueOnce({ ...mockApplication, isThirdParty: false });
    await expect(isThirdPartyApplication(queries, mockApplication.id)).resolves.toBe(false);
  });

  it('should treat a CIMD client identifier as third-party without a database lookup', async () => {
    await expect(
      isThirdPartyApplication(queries, 'https://client.example.com/metadata.json')
    ).resolves.toBe(true);
    expect(findApplicationById).not.toHaveBeenCalled();
  });

  it('should fail closed to third-party when the application cannot be resolved', async () => {
    findApplicationById.mockRejectedValueOnce(new Error('not found'));
    await expect(isThirdPartyApplication(queries, 'deleted_application_id')).resolves.toBe(true);
  });
});

describe('resolveIsThirdPartyApplication()', () => {
  const findApplicationById = jest.fn(async (): Promise<Application> => mockApplication);
  const queries = new MockQueries({ applications: { findApplicationById } });

  afterEach(() => {
    findApplicationById.mockClear();
  });

  it.each([demoAppApplicationId, accountCenterApplicationId])(
    'should treat the built-in client %s as first-party without a database lookup',
    async (applicationId) => {
      await expect(resolveIsThirdPartyApplication(queries, applicationId)).resolves.toBe(false);
      expect(findApplicationById).not.toHaveBeenCalled();
    }
  );

  it('should treat the built-in device-demo-app client as third-party without a database lookup', async () => {
    await expect(resolveIsThirdPartyApplication(queries, deviceDemoAppApplicationId)).resolves.toBe(
      true
    );
    expect(findApplicationById).not.toHaveBeenCalled();
  });

  it('should treat a CIMD client identifier as third-party without a database lookup', async () => {
    await expect(
      resolveIsThirdPartyApplication(queries, 'https://client.example.com/metadata.json')
    ).resolves.toBe(true);
    expect(findApplicationById).not.toHaveBeenCalled();
  });

  it('should return the stored flag for a registered application', async () => {
    findApplicationById.mockResolvedValueOnce({ ...mockApplication, isThirdParty: true });
    await expect(resolveIsThirdPartyApplication(queries, mockApplication.id)).resolves.toBe(true);

    findApplicationById.mockResolvedValueOnce({ ...mockApplication, isThirdParty: false });
    await expect(resolveIsThirdPartyApplication(queries, mockApplication.id)).resolves.toBe(false);
  });

  it('should return undefined when the application does not exist', async () => {
    findApplicationById.mockRejectedValueOnce(
      new RequestError({
        code: 'entity.not_exists_with_id',
        name: Applications.table,
        id: 'deleted_application_id',
        status: 404,
      })
    );

    await expect(
      resolveIsThirdPartyApplication(queries, 'deleted_application_id')
    ).resolves.toBeUndefined();
  });

  /** A transient failure must stay distinguishable from a client that genuinely does not exist. */
  it('should rethrow an unexpected lookup failure', async () => {
    const error = new Error('connection terminated unexpectedly');
    findApplicationById.mockRejectedValueOnce(error);

    await expect(resolveIsThirdPartyApplication(queries, mockApplication.id)).rejects.toBe(error);
  });
});

describe('Management API organization-role scope isolation', () => {
  const managementApiIndicator = getManagementApiResourceIndicator('default');

  it('short-circuits organization role resource scope queries for Management API indicators', async () => {
    const querySpy = jest.fn(async () => createMockQueryResult([]));
    const pool = createMockPool({ query: querySpy });
    const userRoleRelations = new UserRoleRelationQueries(pool);
    const appRoleRelations = new ApplicationRoleRelationQueries(pool);

    await expect(
      userRoleRelations.getUserResourceScopes('user-1', managementApiIndicator, 'org-1')
    ).resolves.toEqual([]);
    await expect(
      appRoleRelations.getApplicationResourceScopes('org-1', 'm2m-app', managementApiIndicator)
    ).resolves.toEqual([]);
    expect(querySpy).not.toHaveBeenCalled();
  });
});

describe('findResourceScopes Management API flag-off filtering and M2M union', () => {
  const managementApiIndicator = getManagementApiResourceIndicator('default');
  const customerApiIndicator = 'https://api.example.com';

  const allScope = { ...mockScope, id: 'scope-all', name: PredefinedScope.All };
  const legacyCustomScope = { ...mockScope, id: 'scope-legacy-custom', name: 'custom:legacy' };
  const readUsersScope = {
    ...mockScope,
    id: 'scope-read-users',
    name: ManagementApiScope.ReadUsers,
  };
  const readRolesScope = {
    ...mockScope,
    id: 'scope-read-roles',
    name: ManagementApiScope.ReadRoles,
  };

  afterEach(() => {
    resetDevFeaturesEnabled();
  });

  it('filters out unreleased built-in Management API scopes when dev features are off while preserving `all`, legacy custom scopes, and customer API scopes', async () => {
    setDevFeaturesEnabled(false);

    const findApplicationScopesForResourceIndicator = jest
      .fn()
      .mockResolvedValue([allScope, legacyCustomScope, readUsersScope, readRolesScope]);
    const tenant = new MockTenant(undefined, undefined, undefined, {
      applications: { findApplicationScopesForResourceIndicator },
    });

    await expect(
      findResourceScopes({
        queries: tenant.queries,
        libraries: tenant.libraries,
        applicationId: 'm2m-app',
        indicator: managementApiIndicator,
        findFromOrganizations: false,
      })
    ).resolves.toEqual([allScope, legacyCustomScope]);

    await expect(
      findResourceScopes({
        queries: tenant.queries,
        libraries: tenant.libraries,
        applicationId: 'm2m-app',
        indicator: customerApiIndicator,
        findFromOrganizations: false,
      })
    ).resolves.toEqual([allScope, legacyCustomScope, readUsersScope, readRolesScope]);
  });

  it('returns the union of Management API scopes across multiple M2M roles when dev features are enabled', async () => {
    setDevFeaturesEnabled(true);

    const findApplicationsRolesByApplicationId = jest.fn().mockResolvedValue([
      { tenantId: 'default', id: 'ar-1', applicationId: 'm2m-app', roleId: 'role-1' },
      { tenantId: 'default', id: 'ar-2', applicationId: 'm2m-app', roleId: 'role-2' },
    ]);
    const findRolesScopesByRoleIds = jest.fn().mockResolvedValue([
      { tenantId: 'default', id: 'rs-1', roleId: 'role-1', scopeId: readUsersScope.id },
      { tenantId: 'default', id: 'rs-2', roleId: 'role-2', scopeId: readRolesScope.id },
    ]);
    const findScopesByIdsAndResourceIndicator = jest
      .fn()
      .mockResolvedValue([readUsersScope, readRolesScope]);

    const queries = new MockQueries({
      applicationsRoles: { findApplicationsRolesByApplicationId },
      rolesScopes: { findRolesScopesByRoleIds },
      scopes: { findScopesByIdsAndResourceIndicator },
    });
    const applicationsLibrary = createApplicationLibrary(queries);
    const tenant = new MockTenant(undefined, undefined, undefined, {
      applications: applicationsLibrary,
    });

    await expect(
      findResourceScopes({
        queries,
        libraries: tenant.libraries,
        applicationId: 'm2m-app',
        indicator: managementApiIndicator,
        findFromOrganizations: false,
      })
    ).resolves.toEqual([readUsersScope, readRolesScope]);
    expect(findRolesScopesByRoleIds).toHaveBeenCalledWith(['role-1', 'role-2']);
    expect(findScopesByIdsAndResourceIndicator).toHaveBeenCalledWith(
      [readUsersScope.id, readRolesScope.id],
      managementApiIndicator
    );
  });
});

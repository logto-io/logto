import {
  accountCenterApplicationId,
  Applications,
  demoAppApplicationId,
  deviceDemoAppApplicationId,
  getManagementApiResourceIndicator,
  type Application,
} from '@logto/schemas';
import { createMockPool, createMockQueryResult } from '@silverhand/slonik';

import { mockApplication, mockScope } from '#src/__mocks__/index.js';
import RequestError from '#src/errors/RequestError/index.js';
import { ApplicationRoleRelationQueries } from '#src/queries/organization/application-role-relations.js';
import { UserRoleRelationQueries } from '#src/queries/organization/user-role-relations.js';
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
  const customerApiIndicator = 'https://api.example.com';

  it('returns empty scopes for organization M2M requests targeting a Management API', async () => {
    const getApplicationResourceScopes = jest.fn(async () => [mockScope]);
    const tenant = new MockTenant();
    // eslint-disable-next-line @silverhand/fp/no-mutation -- spy on org app-role scope lookup
    tenant.queries.organizations.relations.appsRoles.getApplicationResourceScopes =
      getApplicationResourceScopes;

    await expect(
      findResourceScopes({
        queries: tenant.queries,
        libraries: tenant.libraries,
        indicator: managementApiIndicator,
        findFromOrganizations: false,
        applicationId: 'm2m-app',
        organizationId: 'org-1',
      })
    ).resolves.toEqual([]);
    expect(getApplicationResourceScopes).not.toHaveBeenCalled();

    await expect(
      findResourceScopes({
        queries: tenant.queries,
        libraries: tenant.libraries,
        indicator: customerApiIndicator,
        findFromOrganizations: false,
        applicationId: 'm2m-app',
        organizationId: 'org-1',
      })
    ).resolves.toEqual([mockScope]);
    expect(getApplicationResourceScopes).toHaveBeenCalledWith(
      'org-1',
      'm2m-app',
      customerApiIndicator
    );
  });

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

import type { UserWithOrganizationRoles } from '@logto/schemas';
import { pickDefault } from '@logto/shared/esm';

import { mockUserResponse } from '#src/__mocks__/user.js';
import { createMockQuotaLibrary } from '#src/test-utils/quota.js';
import { MockTenant } from '#src/test-utils/tenant.js';

const { jest } = import.meta;

const users: UserWithOrganizationRoles[] = [
  {
    ...mockUserResponse,
    organizationRoles: [{ id: 'organization-role-id', name: 'Member' }],
    hasPassword: false,
  },
];
const getUsersByOrganizationId = jest.fn(
  async (): Promise<[number, UserWithOrganizationRoles[]]> => [4, users]
);

const getSelfComputedUsageByKey = jest.fn(async () => 0);
const replaceWithDelta = jest.fn(async () => ({ added: [], removed: [] }));
const quota = createMockQuotaLibrary();

const tenantContext = new MockTenant(undefined, undefined, undefined, { quota });
const { createRequester } = await import('#src/utils/test-utils.js');
const organizationRoutes = await pickDefault(import('../index.js'));

/* eslint-disable @silverhand/fp/no-mutation -- stub query methods for route tests */
tenantContext.queries.organizations.relations.users.getUsersByOrganizationId =
  getUsersByOrganizationId;
tenantContext.queries.organizations.relations.users.replaceWithDelta = replaceWithDelta;
quota.queries.tenantUsage.getSelfComputedUsageByKey = getSelfComputedUsageByKey;
/* eslint-enable @silverhand/fp/no-mutation */
const getEntities = jest.spyOn(tenantContext.queries.organizations.relations.users, 'getEntities');

const organizationRequest = createRequester({
  authedRoutes: (router, tenant) => {
    router.use(async (ctx, next) => {
      ctx.appendDataHookContext = jest.fn();
      return next();
    });
    organizationRoutes(router, tenant);
  },
  tenantContext,
});

describe('organization user routes', () => {
  afterEach(() => {
    jest.clearAllMocks();
  });

  it('GET /organizations/:id/users should return paginated organization users', async () => {
    const response = await organizationRequest
      .get('/organizations/organization-id/users')
      .query({ page: '1', page_size: '3' });

    expect(response.status).toEqual(200);
    expect(response.header['total-number']).toEqual('4');
    expect(getUsersByOrganizationId).toHaveBeenCalledWith(
      'organization-id',
      expect.objectContaining({ limit: 3, offset: 0, disabled: false }),
      undefined,
      {}
    );
    expect(response.body).toMatchObject([
      {
        id: mockUserResponse.id,
        organizationRoles: [{ id: 'organization-role-id' }],
        hasPassword: false,
      },
    ]);
  });

  it('GET /organizations/:id/users should filter by organization role', async () => {
    const response = await organizationRequest
      .get('/organizations/organization-id/users')
      .query({ page: '1', page_size: '3', organizationRoleId: 'organization-role-id' });

    expect(response.status).toEqual(200);
    expect(getUsersByOrganizationId).toHaveBeenCalledWith(
      'organization-id',
      expect.objectContaining({ limit: 3, offset: 0, disabled: false }),
      undefined,
      { organizationRoleId: 'organization-role-id' }
    );
  });

  it('GET /organizations/:id/users should reject empty organization role filter', async () => {
    const response = await organizationRequest
      .get('/organizations/organization-id/users')
      .query({ page: '1', page_size: '3', organizationRoleId: '' });

    expect(response.status).toEqual(400);
    expect(getUsersByOrganizationId).not.toHaveBeenCalled();
  });

  it('PUT /organizations/:id/users should count the current members without reading them', async () => {
    const response = await organizationRequest
      .put('/organizations/organization-id/users')
      .send({ userIds: ['user-1'] });

    expect(response.status).toEqual(204);
    expect(getSelfComputedUsageByKey).toHaveBeenCalledWith(
      quota.tenantId,
      'usersPerOrganizationLimit',
      'organization-id'
    );
    expect(getEntities).not.toHaveBeenCalled();
  });

  it('PUT /organizations/:id/users should consume quota for the net member increase', async () => {
    getSelfComputedUsageByKey.mockResolvedValueOnce(2);

    const response = await organizationRequest
      .put('/organizations/organization-id/users')
      .send({ userIds: ['user-1', 'user-2', 'user-3', 'user-3'] });

    expect(response.status).toEqual(204);
    expect(quota.guardTenantUsageByKey).toHaveBeenCalledTimes(1);
    expect(quota.guardTenantUsageByKey).toHaveBeenCalledWith('usersPerOrganizationLimit', {
      entityId: 'organization-id',
      consumeUsageCount: 1,
    });
    expect(replaceWithDelta).toHaveBeenCalledWith('organization-id', [
      'user-1',
      'user-2',
      'user-3',
    ]);
  });

  it.each([
    { change: 'unchanged', currentCount: 2 },
    { change: 'reduced', currentCount: 3 },
  ])(
    'PUT /organizations/:id/users should not check quota when the member count is $change',
    async ({ currentCount }) => {
      getSelfComputedUsageByKey.mockResolvedValueOnce(currentCount);

      const response = await organizationRequest
        .put('/organizations/organization-id/users')
        .send({ userIds: ['user-1', 'user-2'] });

      expect(response.status).toEqual(204);
      expect(quota.guardTenantUsageByKey).not.toHaveBeenCalled();
      expect(replaceWithDelta).toHaveBeenCalledWith('organization-id', ['user-1', 'user-2']);
    }
  );
});

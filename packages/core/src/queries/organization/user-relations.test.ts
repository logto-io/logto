import { createMockCommonQueryMethods, expectSqlString } from '#src/test-utils/query.js';

import { UserRelationQueries } from './user-relations.js';

const { jest } = import.meta;

describe('UserRelationQueries', () => {
  afterEach(() => {
    jest.clearAllMocks();
  });

  it('getUsersByOrganizationId should filter users by organization role', async () => {
    const pool = createMockCommonQueryMethods();
    const users = [{ id: 'user-id', organizationRoles: [{ id: 'role-id', name: 'Role' }] }];
    pool.one.mockResolvedValueOnce({ count: '12' });
    pool.any.mockResolvedValueOnce(users);

    const queries = new UserRelationQueries(pool);
    const result = await queries.getUsersByOrganizationId(
      'organization-id',
      { limit: 3, offset: 0 },
      undefined,
      { organizationRoleId: 'organization-role-id' }
    );

    expect(result).toEqual([12, users]);
    expect(pool.one).toHaveBeenCalledWith(expectSqlString('organization_role_user_relations'));
    expect(pool.one).toHaveBeenCalledWith(expectSqlString('organization_role_id'));
    expect(pool.any).toHaveBeenCalledWith(expectSqlString('limit'));
  });

  it('checks whether any organization disallows trusted devices for the user', async () => {
    const pool = createMockCommonQueryMethods();
    pool.exists.mockResolvedValueOnce(true);

    const queries = new UserRelationQueries(pool);

    await expect(queries.hasUserDisallowedTrustedDeviceOrganization('user-id')).resolves.toBe(true);
    expect(pool.exists).toHaveBeenCalledWith(
      expectSqlString('"organizations"."is_trusted_device_allowed" = false')
    );
  });

  it('getOrganizationIdsAndNamesByUserId should select only id and name ordered deterministically', async () => {
    const pool = createMockCommonQueryMethods();
    const organizations = [
      { id: 'org-1', name: 'Org One' },
      { id: 'org-2', name: 'Org Two' },
    ];
    pool.any.mockResolvedValueOnce(organizations);

    const queries = new UserRelationQueries(pool);
    const expectedSql = `
      select
        "organizations"."id",
        "organizations"."name"
      from "organization_user_relations"
      join "organizations"
        on "organization_user_relations"."organization_id" = "organizations"."id"
      where "organization_user_relations"."user_id" = $1
      order by "organizations"."created_at", "organizations"."id"
    `;

    await expect(queries.getOrganizationIdsAndNamesByUserId('user-id')).resolves.toEqual(
      organizations
    );
    expect(pool.any).toHaveBeenCalledTimes(1);
    expect(pool.any).toHaveBeenCalledWith(expectSqlString(expectedSql));
    expect(pool.any).toHaveBeenCalledWith(expect.objectContaining({ values: ['user-id'] }));
  });

  it('hasOrganizationsByUserId should check existence with plain user_id predicate', async () => {
    const pool = createMockCommonQueryMethods();
    pool.exists.mockResolvedValueOnce(true);

    const queries = new UserRelationQueries(pool);
    const expectedSql = `
      select 1
      from "organization_user_relations"
      where "organization_user_relations"."user_id" = $1
    `;

    await expect(queries.hasOrganizationsByUserId('user-id')).resolves.toBe(true);
    expect(pool.exists).toHaveBeenCalledTimes(1);
    expect(pool.exists).toHaveBeenCalledWith(expectSqlString(expectedSql));
    expect(pool.exists).toHaveBeenCalledWith(expect.objectContaining({ values: ['user-id'] }));
  });
});

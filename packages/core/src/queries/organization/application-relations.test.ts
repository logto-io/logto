import { createMockCommonQueryMethods, expectSqlString } from '#src/test-utils/query.js';

import { ApplicationRelationQueries } from './application-relations.js';

describe('ApplicationRelationQueries', () => {
  it('getOrganizationsByApplicationId orders pages by name and id', async () => {
    const pool = createMockCommonQueryMethods();
    pool.one.mockResolvedValueOnce({ count: '0' });
    pool.any.mockResolvedValueOnce([]);

    const queries = new ApplicationRelationQueries(pool);
    await queries.getOrganizationsByApplicationId('application-id', { limit: 20, offset: 40 });

    expect(pool.any).toHaveBeenCalledWith(
      expectSqlString('order by "organizations"."name", "organizations"."id"')
    );
  });

  it('getApplicationsByOrganizationId orders pages by name and id', async () => {
    const pool = createMockCommonQueryMethods();
    pool.one.mockResolvedValueOnce({ count: '0' });
    pool.any.mockResolvedValueOnce([]);

    const queries = new ApplicationRelationQueries(pool);
    await queries.getApplicationsByOrganizationId('organization-id', { limit: 20, offset: 40 });

    expect(pool.any).toHaveBeenCalledWith(
      expectSqlString('order by "applications"."name", "applications"."id"')
    );
  });
});

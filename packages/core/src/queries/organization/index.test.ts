import { createMockCommonQueryMethods, expectSqlString } from '#src/test-utils/query.js';

import OrganizationQueries from './index.js';

describe('OrganizationQueries', () => {
  it('findAll orders pages by creation time and id', async () => {
    const pool = createMockCommonQueryMethods();
    pool.one.mockResolvedValueOnce({ count: 0 });

    await new OrganizationQueries(pool).findAll(20, 40);

    expect(pool.query).toHaveBeenCalledWith(expectSqlString('order by "created_at" desc, "id"'));
  });
});

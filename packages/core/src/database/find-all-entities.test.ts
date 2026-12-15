import { Hooks } from '@logto/schemas';

import { createMockCommonQueryMethods, expectSqlString } from '#src/test-utils/query.js';

import { buildFindAllEntitiesWithPool } from './find-all-entities.js';

describe('buildFindAllEntitiesWithPool()', () => {
  it('orders by id when no order is given', async () => {
    const pool = createMockCommonQueryMethods();

    await buildFindAllEntitiesWithPool(pool)(Hooks)(20, 40);

    expect(pool.query).toHaveBeenCalledWith(expectSqlString('order by "id"'));
  });

  it('breaks ties of the given order by id', async () => {
    const pool = createMockCommonQueryMethods();

    await buildFindAllEntitiesWithPool(pool)(Hooks, [{ field: 'createdAt', order: 'desc' }])(
      20,
      40
    );

    expect(pool.query).toHaveBeenCalledWith(expectSqlString('order by "created_at" desc, "id"'));
  });
});

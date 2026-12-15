import { createMockCommonQueryMethods, expectSqlString } from '#src/test-utils/query.js';

import SsoConnectorQueries from './sso-connectors.js';

describe('SsoConnectorQueries', () => {
  it('findAll orders pages by connector name and id', async () => {
    const pool = createMockCommonQueryMethods();
    pool.one.mockResolvedValueOnce({ count: 0 });

    await new SsoConnectorQueries(pool).findAll(20, 40);

    expect(pool.query).toHaveBeenCalledWith(expectSqlString('order by "connector_name" asc, "id"'));
  });
});

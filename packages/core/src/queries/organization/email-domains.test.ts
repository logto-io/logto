import { createMockCommonQueryMethods, expectSqlString } from '#src/test-utils/query.js';

import { EmailDomainQueries } from './email-domains.js';

describe('EmailDomainQueries', () => {
  it('getEntities orders pages by email domain', async () => {
    const pool = createMockCommonQueryMethods();
    pool.one.mockResolvedValueOnce({ count: '0' });
    pool.any.mockResolvedValueOnce([]);

    await new EmailDomainQueries(pool).getEntities('organization-id', { limit: 20, offset: 40 });

    expect(pool.any).toHaveBeenCalledWith(expectSqlString('order by "email_domain"'));
  });

  it('getEntities does not sort without pagination', async () => {
    const pool = createMockCommonQueryMethods();
    pool.any.mockResolvedValueOnce([]);

    await new EmailDomainQueries(pool).getEntities('organization-id');

    expect(pool.any).toHaveBeenCalledTimes(1);
    expect(pool.any).not.toHaveBeenCalledWith(expectSqlString('order by'));
  });
});

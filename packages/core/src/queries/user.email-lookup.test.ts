import { createMockPool, createMockQueryResult } from '@silverhand/slonik';

import type { QueryType } from '#src/utils/test-utils.js';

const { jest } = import.meta;

const mockQuery: jest.MockedFunction<QueryType> = jest.fn();
const pool = createMockPool({
  query: async (sql, values) => mockQuery(sql, values),
});
const { createUserQueries } = await import('./user.js');
const { findUserByEmail } = createUserQueries(pool);

describe('findUserByEmail', () => {
  it.each([
    ['FOO@LOGTO.IO', 'foo@logto.io'],
    ['ÜNÏCODE@Logto.io', 'ünïcode@logto.io'],
  ])('matches %s to a user with %s', async (email, primaryEmail) => {
    const row = { id: 'id', primaryEmail };
    mockQuery.mockImplementationOnce(async () => createMockQueryResult([row]));

    await expect(findUserByEmail(email)).resolves.toEqual(row);
  });

  // Some database locales lower-case each pair alike, so the query can return the row.
  it.each([
    ['foo@logto.İo', 'foo@logto.io'],
    ['foo@logto.io', 'foo@logto.İo'],
    ['user@ΑΒΣ-x.gr', 'user@αβς-x.gr'],
    ['user@ΑΒΣ-x.gr', 'user@αβσ-x.gr'],
  ])('ignores %s for a user with %s', async (email, primaryEmail) => {
    mockQuery.mockImplementationOnce(async () =>
      createMockQueryResult([{ id: 'id', primaryEmail }])
    );

    await expect(findUserByEmail(email)).resolves.toBeNull();
  });
});

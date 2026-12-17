import { OidcModelInstances } from '@logto/schemas';
import { createMockPool, createMockQueryResult, sql } from '@silverhand/slonik';

import { convertToIdentifiers } from '#src/utils/sql.js';
import type { QueryType } from '#src/utils/test-utils.js';
import { expectSqlAssert } from '#src/utils/test-utils.js';

const { jest } = import.meta;

const mockQuery: jest.MockedFunction<QueryType> = jest.fn();

const pool = createMockPool({
  query: async (sql, values) => {
    return mockQuery(sql, values);
  },
});

const { createOidcModelInstanceQueries } = await import('./oidc-model-instance.js');
const {
  findUserGrantsByClientId,
  findUserActiveSessionAuthorizations,
  removeUserSessionAuthorization,
  findUserActiveSessionUidByGrantId,
} = createOidcModelInstanceQueries(pool);

describe('user grant lookups', () => {
  const { table, fields } = convertToIdentifiers(OidcModelInstances);
  const userId = 'user-id';

  afterEach(() => {
    mockQuery.mockReset();
  });

  it('returns unexpired grants including those pending cleanup for revocation retries', async () => {
    const expectSql = sql`
      select ${fields.id}, ${fields.payload}, ${fields.expiresAt}, ${fields.consumedAt}
      from ${table}
      where ${fields.modelName}='Grant'
        and ${fields.payloadAccountId}=$1
        and ${fields.payload}->>'clientId'=$2
        and ${fields.expiresAt} > to_timestamp($3)
    `;

    const grants = [
      { id: 'active', consumedAt: null },
      { id: 'pending', consumedAt: 1_700_000_000_000 },
    ];
    mockQuery.mockImplementationOnce(async (sql, values) => {
      expectSqlAssert(sql, expectSql.sql);
      expect(values).toEqual([userId, 'client-id', expect.any(Number)]);

      return createMockQueryResult(grants);
    });

    await expect(findUserGrantsByClientId(userId, 'client-id')).resolves.toEqual(grants);
    expect(mockQuery).toHaveBeenCalledTimes(1);
  });

  it('finds TaskBoard in Alice’s active sessions even without a grant', async () => {
    const authorizations = [{ sessionUid: 'session-laptop', grantId: null }];
    mockQuery.mockImplementationOnce(async (statement, values) => {
      expectSqlAssert(
        statement,
        sql`
        select ${fields.payload} ->> 'uid' as "sessionUid",
               ${fields.payload} -> 'authorizations' -> $1::text ->> 'grantId' as "grantId"
        from ${table}
        where ${fields.modelName} = $2
          and ${fields.payloadAccountId} = $3
          and ${fields.expiresAt} > to_timestamp($4)
          and ${fields.payload} -> 'authorizations' ? $5
      `.sql
      );
      expect(values).toEqual([
        'app-taskboard',
        'Session',
        'user-alice',
        expect.any(Number),
        'app-taskboard',
      ]);
      return createMockQueryResult(authorizations);
    });

    await expect(
      findUserActiveSessionAuthorizations('user-alice', 'app-taskboard')
    ).resolves.toEqual(authorizations);
  });

  it('removes only TaskBoard from Alice’s laptop session, preserving other apps', async () => {
    mockQuery.mockImplementationOnce(async (statement, values) => {
      expectSqlAssert(
        statement,
        sql`
        update ${table}
        set ${fields.payload} = ${fields.payload} #- $1::"text"[]
        where ${fields.modelName} = $2
          and ${fields.payloadUid} = $3
          and ${fields.payloadAccountId} = $4
          and ${fields.expiresAt} > to_timestamp($5)
      `.sql
      );
      expect(values).toEqual([
        ['authorizations', 'app-taskboard'],
        'Session',
        'session-laptop',
        'user-alice',
        expect.any(Number),
      ]);
      return createMockQueryResult([]);
    });

    await removeUserSessionAuthorization('user-alice', 'session-laptop', 'app-taskboard');
    expect(mockQuery).toHaveBeenCalledTimes(1);
  });

  it('finds the session of a grant by the account id column', async () => {
    const expectSql = sql`
      select ${fields.payload} ->> 'uid' as "sessionUid"
      from ${table}
      where ${fields.modelName} = $1
        and ${fields.payloadAccountId} = $2
        and ${fields.expiresAt} > to_timestamp($3)
        and exists (
          select 1
          from jsonb_each(${fields.payload} -> 'authorizations') as authorization_entry
          where authorization_entry.value ->> 'grantId' = $4
        )
      limit 1
    `;

    mockQuery.mockImplementationOnce(async (sql, values) => {
      expectSqlAssert(sql, expectSql.sql);
      expect(values).toEqual(['Session', userId, expect.any(Number), 'grant-id']);

      return createMockQueryResult([{ sessionUid: 'session-uid' }]);
    });

    await expect(findUserActiveSessionUidByGrantId(userId, 'grant-id')).resolves.toEqual({
      sessionUid: 'session-uid',
    });
  });
});

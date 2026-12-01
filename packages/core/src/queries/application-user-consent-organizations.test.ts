import {
  createMockPool,
  createMockQueryResult,
  sql,
  type QueryResultRow,
} from '@silverhand/slonik';
import { type PrimitiveValueExpression } from '@silverhand/slonik/dist/src/types.js';

import { expectSqlAssert } from '#src/utils/test-utils.js';

import ApplicationUserConsentOrganizationsQuery from './application-user-consent-organizations.js';

const createCapturingPool = (responses: QueryResultRow[]) => {
  const captured: Array<{ sql: string; values: readonly PrimitiveValueExpression[] }> = [];
  // eslint-disable-next-line @silverhand/fp/no-let -- cursor advances per captured query
  let cursor = 0;

  const pool = createMockPool({
    query: async (statement, values) => {
      // eslint-disable-next-line @silverhand/fp/no-mutating-methods -- collect executed statements
      captured.push({ sql: statement, values });
      const row = responses[cursor];
      if (row === undefined) {
        throw new Error(`Unexpected query #${cursor + 1}: ${statement}`);
      }
      // eslint-disable-next-line @silverhand/fp/no-mutation -- cursor advances per captured query
      cursor += 1;
      return createMockQueryResult([row]);
    },
  });

  return { pool, captured };
};

describe('ApplicationUserConsentOrganizationsQuery', () => {
  it('insert() is a no-op when called with no entries', async () => {
    const { pool, captured } = createCapturingPool([]);
    const query = new ApplicationUserConsentOrganizationsQuery(pool);

    await expect(query.insert()).resolves.toBeUndefined();
    expect(captured).toHaveLength(0);
  });

  it('insert() writes paired JSONB scopes with on conflict do nothing', async () => {
    const { pool, captured } = createCapturingPool([{}]);
    const query = new ApplicationUserConsentOrganizationsQuery(pool);

    await query.insert({
      applicationId: 'app-1',
      userId: 'user-1',
      organizationId: 'org-1',
      resourceScopes: { 'https://api.example.com': ['read:project'] },
      organizationScopes: ['manage:member'],
    });

    expect(captured).toHaveLength(1);
    expectSqlAssert(
      captured[0]?.sql ?? '',
      sql`
        insert into "application_user_consent_organizations" (
          "application_id",
          "user_id",
          "organization_id",
          "resource_scopes",
          "organization_scopes"
        ) values ($1, $2, $3, $4::jsonb, $5::jsonb)
        on conflict do nothing
      `.sql
    );
    expect(captured[0]?.values).toEqual([
      'app-1',
      'user-1',
      'org-1',
      JSON.stringify({ 'https://api.example.com': ['read:project'] }),
      JSON.stringify(['manage:member']),
    ]);
  });
});

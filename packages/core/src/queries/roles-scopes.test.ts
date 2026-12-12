import { createMockPool, createMockQueryResult, sql } from '@silverhand/slonik';
import { type PrimitiveValueExpression } from '@silverhand/slonik/dist/src/types.js';

import { expectSqlAssert } from '#src/utils/test-utils.js';

import { createRolesScopesQueries } from './roles-scopes.js';

const createCapturingPool = () => {
  const captured: Array<{ sql: string; values: readonly PrimitiveValueExpression[] }> = [];

  const pool = createMockPool({
    query: async (statement, values) => {
      // eslint-disable-next-line @silverhand/fp/no-mutating-methods -- collect executed SQL statements
      captured.push({ sql: statement, values });
      return createMockQueryResult([]);
    },
  });

  return { pool, captured };
};

describe('createRolesScopesQueries.replaceRolesScopes', () => {
  it('locks role, deletes deselected rows, and inserts deduplicated scopes idempotently', async () => {
    const { pool, captured } = createCapturingPool();
    const { replaceRolesScopes } = createRolesScopesQueries(pool);

    await replaceRolesScopes('role-1', ['scope-keep', 'scope-new', 'scope-new']);

    expect(captured).toHaveLength(3);
    expectSqlAssert(
      captured[0]?.sql ?? '',
      sql`
        select "id"
        from "roles"
        where "id" = $1
        for update
      `.sql
    );
    expect(captured[0]?.values).toEqual(['role-1']);

    expectSqlAssert(
      captured[1]?.sql ?? '',
      sql`
        delete from "roles_scopes"
        where "role_id" = $1
        and not ("scope_id" = any($2::"varchar"[]))
      `.sql
    );
    expect(captured[1]?.values).toEqual(['role-1', ['scope-keep', 'scope-new']]);

    expectSqlAssert(
      captured[2]?.sql ?? '',
      sql`
        insert into "roles_scopes" ("id", "scope_id", "role_id") values
        ($1, $2, $3), ($4, $5, $6)
        on conflict ("tenant_id", "role_id", "scope_id") do nothing
      `.sql
    );
    expect(captured[2]?.values).toEqual([
      expect.any(String),
      'scope-keep',
      'role-1',
      expect.any(String),
      'scope-new',
      'role-1',
    ]);
  });

  it('locks role, deletes all rows, and skips insert when scopeIds is empty', async () => {
    const { pool, captured } = createCapturingPool();
    const { replaceRolesScopes } = createRolesScopesQueries(pool);

    await replaceRolesScopes('role-1', []);

    expect(captured).toHaveLength(2);
    expectSqlAssert(
      captured[0]?.sql ?? '',
      sql`
        select "id"
        from "roles"
        where "id" = $1
        for update
      `.sql
    );
    expectSqlAssert(
      captured[1]?.sql ?? '',
      sql`
        delete from "roles_scopes"
        where "role_id" = $1
        and not ("scope_id" = any($2::"varchar"[]))
      `.sql
    );
    expect(captured[1]?.values).toEqual(['role-1', []]);
  });
});

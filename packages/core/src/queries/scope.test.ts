import {
  managementApiIndicatorPattern,
  Resources,
  RolesScopes,
  Scopes,
  SearchJointMode,
  SearchMatchMode,
} from '@logto/schemas';
import { createMockPool, createMockQueryResult, sql } from '@silverhand/slonik';

import { mockScope } from '#src/__mocks__/index.js';
import { resetDevFeaturesEnabled, setDevFeaturesEnabled } from '#src/test-utils/dev-features.js';
import { fineGrainedManagementApiScopeNames } from '#src/utils/resource.js';
import { convertToIdentifiers } from '#src/utils/sql.js';
import type { QueryType } from '#src/utils/test-utils.js';
import { expectSqlAssert } from '#src/utils/test-utils.js';

const { jest } = import.meta;

const mockQuery: jest.MockedFunction<QueryType> = jest.fn();

const pool = createMockPool({
  query: async (sql, values) => mockQuery(sql, values),
});

const { createScopeQueries } = await import('./scope.js');
const {
  countScopesByResourceId,
  countScopesByScopeIds,
  findScopesByResourceId,
  findScopesByResourceIds,
  searchScopesByResourceId,
  searchScopesByScopeIds,
} = createScopeQueries(pool);

describe('scope queries flag-off Management API scope hiding', () => {
  const { table, fields } = convertToIdentifiers(Scopes, true);
  const resources = convertToIdentifiers(Resources, true);
  const rolesScopes = convertToIdentifiers(RolesScopes, true);

  const emptySearch = {
    matches: [],
    joint: SearchJointMode.Or,
    isCaseSensitive: false,
  };

  afterEach(() => {
    mockQuery.mockClear();
    resetDevFeaturesEnabled();
  });

  it('hides built-in Management API scopes in countScopesByResourceId when dev features are off', async () => {
    setDevFeaturesEnabled(false);

    const expectSql = sql`
      select count(*)
      from ${table}
      where ${fields.resourceId}=${'res-1'}
      and not (
        ${fields.name} = any(${sql.array(fineGrainedManagementApiScopeNames, 'varchar')})
        and exists (
          select 1
          from ${resources.table}
          where ${resources.fields.id} = ${fields.resourceId}
          and ${resources.fields.indicator} ~ ${managementApiIndicatorPattern}
        )
      )
    `;

    mockQuery.mockImplementationOnce(async (querySql, values) => {
      expectSqlAssert(querySql, expectSql.sql);
      expect(values).toEqual(expectSql.values);

      return createMockQueryResult([{ count: '1' }]);
    });

    await expect(countScopesByResourceId('res-1', emptySearch)).resolves.toEqual({ count: 1 });
  });

  it('hides built-in Management API scopes and parenthesizes multi-term OR search conditions in searchScopesByResourceId when dev features are off', async () => {
    setDevFeaturesEnabled(false);
    const nameKeyword = '%read%';
    const idKeyword = '%';

    const expectSql = sql`
      select ${sql.join(Object.values(fields), sql`, `)}
      from ${table}
      where ${fields.resourceId}=${'res-1'}
      and not (
        ${fields.name} = any(${sql.array(fineGrainedManagementApiScopeNames, 'varchar')})
        and exists (
          select 1
          from ${resources.table}
          where ${resources.fields.id} = ${fields.resourceId}
          and ${resources.fields.indicator} ~ ${managementApiIndicatorPattern}
        )
      )
      and ((${sql.identifier(['name'])} ~~* ${nameKeyword}) or (${sql.identifier(['id'])} ~~* ${idKeyword}))
      order by ${fields.name}, ${fields.id}
      limit ${20}
      offset ${10}
    `;

    mockQuery.mockImplementationOnce(async (querySql, values) => {
      expectSqlAssert(querySql, expectSql.sql);
      expect(values).toEqual(expectSql.values);

      return createMockQueryResult([mockScope]);
    });

    await expect(
      searchScopesByResourceId(
        'res-1',
        {
          matches: [
            { mode: SearchMatchMode.Like, field: 'name', values: [nameKeyword] },
            { mode: SearchMatchMode.Like, field: 'id', values: [idKeyword] },
          ],
          joint: SearchJointMode.Or,
          isCaseSensitive: false,
        },
        20,
        10
      )
    ).resolves.toEqual([mockScope]);
  });

  it('hides built-in Management API scopes in findScopesByResourceId and findScopesByResourceIds when dev features are off', async () => {
    setDevFeaturesEnabled(false);

    const expectByIdSql = sql`
      select ${sql.join(Object.values(fields), sql`, `)}
      from ${table}
      where ${fields.resourceId}=${'res-1'}
      and not (
        ${fields.name} = any(${sql.array(fineGrainedManagementApiScopeNames, 'varchar')})
        and exists (
          select 1
          from ${resources.table}
          where ${resources.fields.id} = ${fields.resourceId}
          and ${resources.fields.indicator} ~ ${managementApiIndicatorPattern}
        )
      )
    `;

    mockQuery.mockImplementationOnce(async (querySql, values) => {
      expectSqlAssert(querySql, expectByIdSql.sql);
      expect(values).toEqual(expectByIdSql.values);

      return createMockQueryResult([mockScope]);
    });

    await expect(findScopesByResourceId('res-1')).resolves.toEqual([mockScope]);

    const expectByIdsSql = sql`
      select ${sql.join(Object.values(fields), sql`, `)}
      from ${table}
      where ${fields.resourceId} = any(${sql.array(['res-1', 'res-2'], 'varchar')})
      and not (
        ${fields.name} = any(${sql.array(fineGrainedManagementApiScopeNames, 'varchar')})
        and exists (
          select 1
          from ${resources.table}
          where ${resources.fields.id} = ${fields.resourceId}
          and ${resources.fields.indicator} ~ ${managementApiIndicatorPattern}
        )
      )
      and not exists (
        select 1
        from ${rolesScopes.table}
        where ${rolesScopes.fields.roleId} = ${'role-1'}
        and ${rolesScopes.fields.scopeId} = ${fields.id}
      )
    `;

    mockQuery.mockImplementationOnce(async (querySql, values) => {
      expectSqlAssert(querySql, expectByIdsSql.sql);
      expect(values).toEqual(expectByIdsSql.values);

      return createMockQueryResult([mockScope]);
    });

    await expect(findScopesByResourceIds(['res-1', 'res-2'], 'role-1')).resolves.toEqual([
      mockScope,
    ]);
  });

  it('does not add hidden Management API scope filter when dev features are enabled', async () => {
    setDevFeaturesEnabled(true);

    const expectSql = sql`
      select count(*)
      from ${table}
      where ${fields.resourceId}=$1
    `;

    mockQuery.mockImplementationOnce(async (querySql, values) => {
      expectSqlAssert(querySql, expectSql.sql);
      expect(values).toEqual(['res-1']);

      return createMockQueryResult([{ count: '31' }]);
    });

    await expect(countScopesByResourceId('res-1', emptySearch)).resolves.toEqual({ count: 31 });
  });

  it('keeps role-assigned scope queries unfiltered when dev features are off for rollback cleanup', async () => {
    setDevFeaturesEnabled(false);

    const expectCountSql = sql`
      select count(*)
      from ${table}
      where ${fields.id} in ($1)
    `;

    mockQuery.mockImplementationOnce(async (querySql, values) => {
      expectSqlAssert(querySql, expectCountSql.sql);
      expect(values).toEqual(['scope-1']);

      return createMockQueryResult([{ count: 1 }]);
    });

    await expect(countScopesByScopeIds(['scope-1'], emptySearch)).resolves.toEqual({ count: 1 });

    const expectSearchSql = sql`
      select ${sql.join(Object.values(fields), sql`, `)}
      from ${table}
      where ${fields.id} in ($1)
      order by ${fields.name}, ${fields.id}
    `;

    mockQuery.mockImplementationOnce(async (querySql, values) => {
      expectSqlAssert(querySql, expectSearchSql.sql);
      expect(values).toEqual(['scope-1']);

      return createMockQueryResult([mockScope]);
    });

    await expect(searchScopesByScopeIds(['scope-1'], emptySearch)).resolves.toEqual([mockScope]);
  });

  it('orders paginated searchScopesByResourceId deterministically by name and id', async () => {
    setDevFeaturesEnabled(true);

    const expectSql = sql`
      select ${sql.join(Object.values(fields), sql`, `)}
      from ${table}
      where ${fields.resourceId}=${'res-1'}
      order by ${fields.name}, ${fields.id}
      limit ${20}
      offset ${20}
    `;

    mockQuery.mockImplementationOnce(async (querySql, values) => {
      expectSqlAssert(querySql, expectSql.sql);
      expect(values).toEqual(expectSql.values);

      return createMockQueryResult([mockScope]);
    });

    await expect(searchScopesByResourceId('res-1', emptySearch, 20, 20)).resolves.toEqual([
      mockScope,
    ]);
  });

  it('orders paginated searchScopesByScopeIds deterministically by name and id', async () => {
    const expectSql = sql`
      select ${sql.join(Object.values(fields), sql`, `)}
      from ${table}
      where ${fields.id} in (${'scope-1'}, ${'scope-2'})
      order by ${fields.name}, ${fields.id}
      limit ${20}
      offset ${20}
    `;

    mockQuery.mockImplementationOnce(async (querySql, values) => {
      expectSqlAssert(querySql, expectSql.sql);
      expect(values).toEqual(expectSql.values);

      return createMockQueryResult([mockScope]);
    });

    await expect(
      searchScopesByScopeIds(['scope-1', 'scope-2'], emptySearch, 20, 20)
    ).resolves.toEqual([mockScope]);
  });
});

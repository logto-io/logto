import { getManagementApiResourceIndicator, Resources, RolesScopes, Scopes } from '@logto/schemas';
import { createMockPool, createMockQueryResult, sql } from '@silverhand/slonik';

import { resetDevFeaturesEnabled, setDevFeaturesEnabled } from '#src/test-utils/dev-features.js';
import { convertToIdentifiers } from '#src/utils/sql.js';
import type { QueryType } from '#src/utils/test-utils.js';
import { expectSqlAssert } from '#src/utils/test-utils.js';

import TenantUsageQuery from './index.js';

const { jest } = import.meta;

const mockQuery: jest.MockedFunction<QueryType> = jest.fn();

const pool = createMockPool({
  query: async (querySql, values) => mockQuery(querySql, values),
});

describe('TenantUsageQuery', () => {
  const tenantUsageQuery = new TenantUsageQuery(pool);
  const { table: rolesScopesTable, fields: rolesScopesFields } = convertToIdentifiers(
    RolesScopes,
    true
  );
  const { table: scopesTable, fields: scopesFields } = convertToIdentifiers(Scopes, true);
  const { table: resourcesTable, fields: resourcesFields } = convertToIdentifiers(Resources, true);

  afterEach(() => {
    mockQuery.mockClear();
    resetDevFeaturesEnabled();
  });

  it('excludes built-in Management API scopes in scopesPerRoleLimit count when dev features are enabled', async () => {
    setDevFeaturesEnabled(true);
    const tenantId = 'tenant-1';
    const roleId = 'role-1';
    const expectSql = sql`
      select count(*) as count
      from ${rolesScopesTable}
      join ${scopesTable} on ${rolesScopesFields.scopeId} = ${scopesFields.id}
      join ${resourcesTable} on ${scopesFields.resourceId} = ${resourcesFields.id}
      where ${rolesScopesFields.roleId} = ${roleId}
      and ${resourcesFields.indicator} != ${getManagementApiResourceIndicator(tenantId)}
    `;

    mockQuery.mockImplementationOnce(async (querySql, values) => {
      expectSqlAssert(querySql, expectSql.sql);
      expect(values).toEqual(expectSql.values);

      return createMockQueryResult([{ count: '2' }]);
    });

    await expect(
      tenantUsageQuery.getSelfComputedUsageByKey(tenantId, 'scopesPerRoleLimit', roleId)
    ).resolves.toBe(2);
  });

  it('counts all role scopes in scopesPerRoleLimit when dev features are disabled', async () => {
    setDevFeaturesEnabled(false);
    const tenantId = 'tenant-1';
    const roleId = 'role-1';
    const expectSql = sql`
      select
        count(*)
      from ${rolesScopesTable}
      where ${rolesScopesFields.roleId} = ${roleId}
    `;

    mockQuery.mockImplementationOnce(async (querySql, values) => {
      expectSqlAssert(querySql, expectSql.sql);
      expect(values).toEqual(expectSql.values);

      return createMockQueryResult([{ count: '3' }]);
    });

    await expect(
      tenantUsageQuery.getSelfComputedUsageByKey(tenantId, 'scopesPerRoleLimit', roleId)
    ).resolves.toBe(3);
  });
});

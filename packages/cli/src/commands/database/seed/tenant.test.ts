import {
  defaultManagementApi,
  defaultTenantId,
  managementApiScopeCatalog,
  materializeManagementApiScopes,
  PredefinedScope,
} from '@logto/schemas';
import { createMockPool, createMockQueryResult } from '@silverhand/slonik';
import { describe, expect, it, vi } from 'vitest';

import { seedAdminData } from './tenant.js';

describe('seedAdminData()', () => {
  it('inserts additional Management API scopes without granting them to the admin role', async () => {
    const query = vi.fn(async (_statement: string, _values: readonly unknown[]) =>
      createMockQueryResult([])
    );
    const pool = createMockPool({ query });
    const additionalScopes = materializeManagementApiScopes(
      defaultTenantId,
      defaultManagementApi.resource.id
    );

    await seedAdminData(pool, defaultManagementApi, ...additionalScopes);

    const calls = query.mock.calls.map(([statement, values]) => ({
      statement,
      values,
    }));
    const resourceInserts = calls.filter(({ statement }) =>
      statement.includes('insert into "resources"')
    );
    const scopeInserts = calls.filter(({ statement }) =>
      statement.includes('insert into "scopes"')
    );
    const roleInserts = calls.filter(({ statement }) => statement.includes('insert into "roles"'));
    const roleScopeInserts = calls.filter(({ statement }) =>
      statement.includes('insert into "roles_scopes"')
    );

    const defaultAllScope = defaultManagementApi.scopes[0];

    expect(defaultAllScope).toBeDefined();
    expect(resourceInserts).toHaveLength(1);
    expect(roleInserts).toHaveLength(1);
    expect(scopeInserts).toHaveLength(
      defaultManagementApi.scopes.length + managementApiScopeCatalog.length
    );
    expect(roleScopeInserts).toHaveLength(defaultManagementApi.scopes.length);
    expect(roleScopeInserts[0]?.values).toContain(defaultAllScope?.id);

    const insertedScopeNames = new Set(scopeInserts.flatMap(({ values }) => values));

    expect(insertedScopeNames.has(PredefinedScope.All)).toBe(true);
    for (const { name } of managementApiScopeCatalog) {
      expect(insertedScopeNames.has(name)).toBe(true);
    }
  });

  it('rejects additional scopes belonging to a different tenant', async () => {
    const query = vi.fn(async () => createMockQueryResult([]));
    const pool = createMockPool({ query });
    const mismatchedScopes = materializeManagementApiScopes(
      'other-tenant',
      defaultManagementApi.resource.id
    );

    await expect(seedAdminData(pool, defaultManagementApi, ...mismatchedScopes)).rejects.toThrow(
      'All data should have the same tenant ID'
    );
    expect(query).not.toHaveBeenCalled();
  });
});

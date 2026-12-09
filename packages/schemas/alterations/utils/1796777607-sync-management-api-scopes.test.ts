import { setTimeout as sleep } from 'node:timers/promises';

import { createMockPool, createMockQueryResult } from '@silverhand/slonik';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import {
  type ManagementApiScopeCatalogEntry,
  removeManagementApiScopes,
  syncManagementApiScopes,
  verifyManagementApiScopes,
} from './1796777607-sync-management-api-scopes.js';

vi.mock('node:timers/promises', () => ({ setTimeout: vi.fn() }));

const sampleCatalog: readonly ManagementApiScopeCatalogEntry[] = Object.freeze([
  { name: 'read:users', description: 'Read users.' },
  { name: 'create:users', description: 'Create users.' },
]);

type PendingRow = {
  tenantId: string;
  resourceId: string;
  name: string;
  description: string;
};

type SyncFixture = {
  conflictCount?: number;
  conflictSamples?: string[];
  pendingCount: number;
  tenantBatches?: Array<Array<{ id: string }>>;
  pendingBatches?: PendingRow[][];
  upsertRowCounts?: number[];
};

const createSyncPool = ({
  conflictCount = 0,
  conflictSamples = [],
  pendingCount,
  tenantBatches = [],
  pendingBatches = [],
  upsertRowCounts = [],
}: SyncFixture) => {
  const tenantBatchResults = tenantBatches.values();
  const pendingBatchResults = pendingBatches.values();
  const upsertResults = upsertRowCounts.values();

  const query = vi.fn(async (statement: string, _values: readonly unknown[]) => {
    if (statement.includes('conflict_count')) {
      return createMockQueryResult([{ conflictCount, conflictSamples }]);
    }

    if (statement.includes('as pending')) {
      return createMockQueryResult([{ pending: pendingCount }]);
    }

    if (statement.includes('from tenants') && statement.includes('order by id')) {
      const { value: batch } = tenantBatchResults.next();

      if (!batch) {
        throw new Error('Requested more tenant batches than fixture provides.');
      }

      return createMockQueryResult(batch);
    }

    if (statement.includes('insert into scopes')) {
      const { value: rowCount } = upsertResults.next();

      if (rowCount === undefined) {
        throw new Error('Executed more upserts than fixture provides.');
      }

      return { ...createMockQueryResult([]), rowCount };
    }

    if (statement.includes('from resources') && statement.includes('cross join catalog')) {
      const { value: rows } = pendingBatchResults.next();

      if (!rows) {
        throw new Error('Requested more pending-row lookups than fixture provides.');
      }

      return createMockQueryResult(rows);
    }

    throw new Error(`Unexpected SQL statement: ${statement}`);
  });

  const callsMatching = (marker: string) =>
    query.mock.calls.filter(([statement]) => statement.includes(marker));

  return {
    pool: createMockPool({ query }),
    query,
    collisionCalls: () => callsMatching('conflict_count'),
    countCalls: () => callsMatching('as pending'),
    tenantBatchCalls: () => callsMatching('order by id'),
    pendingLookupCalls: () => callsMatching('where resources.tenant_id = any'),
    upsertCalls: () => callsMatching('insert into scopes'),
  };
};

describe('syncManagementApiScopes()', () => {
  beforeEach(() => {
    vi.spyOn(console, 'log').mockImplementation(vi.fn());
    vi.mocked(sleep).mockClear();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('fails before any writes if an existing built-in scope name already has role grants', async () => {
    const { pool, collisionCalls, countCalls, tenantBatchCalls, upsertCalls } = createSyncPool({
      conflictCount: 2,
      conflictSamples: ['default:create:subject_tokens', 'tenant-2:read:users'],
      pendingCount: 5,
    });

    await expect(syncManagementApiScopes(pool, sampleCatalog)).rejects.toThrow(
      /Found 2 existing Management API scope\(s\) with built-in catalog names that already have role grants \(sample tenant:scope: default:create:subject_tokens, tenant-2:read:users\)/
    );

    expect(collisionCalls()).toHaveLength(1);
    expect(collisionCalls()[0]?.[0]).toContain('from roles_scopes');
    expect(collisionCalls()[0]?.[0]).toContain(
      "resources.indicator = 'https://' || tenants.id || '.logto.app/api'"
    );
    expect(countCalls()).toEqual([]);
    expect(tenantBatchCalls()).toEqual([]);
    expect(upsertCalls()).toEqual([]);
  });

  it('skips batch scans and writes nothing when all eligible tenants are already up to date', async () => {
    const { pool, collisionCalls, countCalls, tenantBatchCalls, upsertCalls } = createSyncPool({
      pendingCount: 0,
    });

    await syncManagementApiScopes(pool, sampleCatalog);

    expect(collisionCalls()).toHaveLength(1);
    expect(countCalls()).toHaveLength(1);
    expect(tenantBatchCalls()).toEqual([]);
    expect(upsertCalls()).toEqual([]);
    expect(sleep).not.toHaveBeenCalled();
  });

  it('walks non-admin tenants in indexed id keyset batches and upserts only pending rows', async () => {
    const firstBatch = Array.from({ length: 100 }, (_, index) => ({
      id: `tenant-${String(index + 1).padStart(3, '0')}`,
    }));
    const secondBatch = [{ id: 'tenant-101' }, { id: 'tenant-102' }];

    const { pool, tenantBatchCalls, pendingLookupCalls, upsertCalls } = createSyncPool({
      pendingCount: 3,
      tenantBatches: [firstBatch, secondBatch],
      pendingBatches: [
        [
          {
            tenantId: 'tenant-001',
            resourceId: 'res-001',
            name: 'read:users',
            description: 'Read users.',
          },
        ],
        [
          {
            tenantId: 'tenant-101',
            resourceId: 'res-101',
            name: 'read:users',
            description: 'Read users.',
          },
          {
            tenantId: 'tenant-101',
            resourceId: 'res-101',
            name: 'create:users',
            description: 'Create users.',
          },
        ],
      ],
      upsertRowCounts: [1, 2],
    });

    await syncManagementApiScopes(pool, sampleCatalog);

    // First batch omits `id >`, second batch resumes strictly after `tenant-100`.
    expect(tenantBatchCalls()).toHaveLength(2);
    expect(tenantBatchCalls()[0]?.[0]).toContain('where id <> $1');
    expect(tenantBatchCalls()[0]?.[0]).not.toContain('and id >');
    expect(tenantBatchCalls()[0]?.[1]).toEqual(['admin', 100]);
    expect(tenantBatchCalls()[1]?.[0]).toContain('and id > $2');
    expect(tenantBatchCalls()[1]?.[1]).toEqual(['admin', 'tenant-100', 100]);

    // Pending lookups target only canonical tenant-local Management API resources.
    expect(pendingLookupCalls()).toHaveLength(2);
    for (const [statement] of pendingLookupCalls()) {
      expect(statement).toContain(
        "resources.indicator = 'https://' || resources.tenant_id || '.logto.app/api'"
      );
      expect(statement).toContain('scopes.description is distinct from catalog.description');
    }

    // Upserts preserve existing scope IDs/grants and refresh only drifted descriptions.
    expect(upsertCalls()).toHaveLength(2);
    for (const [statement] of upsertCalls()) {
      expect(statement).toContain('on conflict (tenant_id, resource_id, name) do update');
      expect(statement).toContain('set description = excluded.description');
      expect(statement).toContain('where scopes.description is distinct from excluded.description');
    }

    // Generated IDs are distinct 21-char lowercase alphanumeric IDs.
    const secondUpsertValues = upsertCalls()[1]?.[1];
    const generatedIds = secondUpsertValues?.[0];
    expect(Array.isArray(generatedIds)).toBe(true);
    expect(generatedIds).toHaveLength(2);
    expect(new Set(generatedIds as string[]).size).toBe(2);
    for (const id of generatedIds as string[]) {
      expect(id).toMatch(/^[\da-z]{21}$/);
    }

    // Sleeps after the first full batch that wrote rows, not after the final short batch.
    expect(sleep).toHaveBeenCalledTimes(1);
  });

  it('skips upsert and sleep for full batches that already have all scopes up to date', async () => {
    const firstBatch = Array.from({ length: 100 }, (_, index) => ({
      id: `tenant-${String(index + 1).padStart(3, '0')}`,
    }));
    const secondBatch = [{ id: 'tenant-101' }];

    const { pool, upsertCalls } = createSyncPool({
      pendingCount: 1,
      tenantBatches: [firstBatch, secondBatch],
      pendingBatches: [
        [],
        [
          {
            tenantId: 'tenant-101',
            resourceId: 'res-101',
            name: 'read:users',
            description: 'Read users.',
          },
        ],
      ],
      upsertRowCounts: [1],
    });

    await syncManagementApiScopes(pool, sampleCatalog);

    expect(upsertCalls()).toHaveLength(1);
    expect(sleep).not.toHaveBeenCalled();
  });
});

const createVerifyPool = (summary: {
  missingResourceCount: number;
  missingResourceTenants: string[];
  missingScopeCount: number;
  missingScopeTenants: string[];
}) => {
  const query = vi.fn(async (statement: string) => {
    if (statement.includes('set local statement_timeout = 0')) {
      return createMockQueryResult([]);
    }

    if (statement.includes('missing_resource_count')) {
      return createMockQueryResult([summary]);
    }

    throw new Error(`Unexpected SQL statement: ${statement}`);
  });

  return { pool: createMockPool({ query }), query };
};

describe('verifyManagementApiScopes()', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('passes when every non-admin tenant has its canonical local MAPI resource and all scopes', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(vi.fn());
    const { pool, query } = createVerifyPool({
      missingResourceCount: 0,
      missingResourceTenants: [],
      missingScopeCount: 0,
      missingScopeTenants: [],
    });

    await expect(verifyManagementApiScopes(pool, sampleCatalog)).resolves.toBeUndefined();

    expect(warn).not.toHaveBeenCalled();
    expect(query).toHaveBeenCalledTimes(2);
    expect(query.mock.calls[0]?.[0]).toContain('set local statement_timeout = 0');
    expect(query.mock.calls[1]?.[0]).toContain(
      "resources.indicator = 'https://' || tenants.id || '.logto.app/api'"
    );
    expect(query.mock.calls[1]?.[0]).toContain('where tenants.id <> $2');
  });

  it('warns without throwing when tenants are missing their canonical local MAPI resource', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(vi.fn());
    const { pool } = createVerifyPool({
      missingResourceCount: 2,
      missingResourceTenants: ['tenant-a', 'tenant-b'],
      missingScopeCount: 0,
      missingScopeTenants: [],
    });

    await expect(verifyManagementApiScopes(pool, sampleCatalog)).resolves.toBeUndefined();

    expect(warn).toHaveBeenCalledWith(
      '2 eligible tenant(s) have no canonical local Management API resource and were skipped (sample tenants: tenant-a, tenant-b).'
    );
  });

  it('throws when any eligible tenant is missing catalog scopes', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(vi.fn());
    const { pool } = createVerifyPool({
      missingResourceCount: 1,
      missingResourceTenants: ['tenant-a'],
      missingScopeCount: 5,
      missingScopeTenants: ['tenant-c'],
    });

    await expect(verifyManagementApiScopes(pool, sampleCatalog)).rejects.toThrow(
      /5 missing Management API scope row\(s\) \(sample tenants: tenant-c\)/
    );
    expect(warn).toHaveBeenCalledWith(
      '1 eligible tenant(s) have no canonical local Management API resource and were skipped (sample tenants: tenant-a).'
    );
  });
});

const createRemovePool = ({
  tenantBatches = [],
  deleteRowCounts = [],
}: {
  tenantBatches?: Array<Array<{ id: string }>>;
  deleteRowCounts?: number[];
}) => {
  const tenantBatchResults = tenantBatches.values();
  const deleteResults = deleteRowCounts.values();

  const query = vi.fn(async (statement: string, _values: readonly unknown[]) => {
    if (statement.includes('from tenants') && statement.includes('order by id')) {
      const { value: batch } = tenantBatchResults.next();

      if (!batch) {
        throw new Error('Requested more tenant batches than fixture provides.');
      }

      return createMockQueryResult(batch);
    }

    if (statement.includes('delete from scopes')) {
      const { value: rowCount } = deleteResults.next();

      if (rowCount === undefined) {
        throw new Error('Executed more deletes than fixture provides.');
      }

      return { ...createMockQueryResult([]), rowCount };
    }

    throw new Error(`Unexpected SQL statement: ${statement}`);
  });

  const callsMatching = (marker: string) =>
    query.mock.calls.filter(([statement]) => statement.includes(marker));

  return {
    pool: createMockPool({ query }),
    tenantBatchCalls: () => callsMatching('order by id'),
    deleteCalls: () => callsMatching('delete from scopes'),
  };
};

describe('removeManagementApiScopes()', () => {
  beforeEach(() => {
    vi.spyOn(console, 'log').mockImplementation(vi.fn());
    vi.mocked(sleep).mockClear();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('handles empty tenant list without issuing delete queries', async () => {
    const { pool, tenantBatchCalls, deleteCalls } = createRemovePool({ tenantBatches: [[]] });

    await removeManagementApiScopes(pool, sampleCatalog);

    expect(tenantBatchCalls()).toHaveLength(1);
    expect(deleteCalls()).toEqual([]);
    expect(sleep).not.toHaveBeenCalled();
  });

  it('deletes catalog scopes from non-admin canonical local MAPI resources in keyset batches', async () => {
    const firstBatch = Array.from({ length: 100 }, (_, index) => ({
      id: `tenant-${String(index + 1).padStart(3, '0')}`,
    }));
    const secondBatch = [{ id: 'tenant-101' }];
    const { pool, tenantBatchCalls, deleteCalls } = createRemovePool({
      tenantBatches: [firstBatch, secondBatch],
      deleteRowCounts: [2, 1],
    });

    await removeManagementApiScopes(pool, sampleCatalog);

    expect(tenantBatchCalls()).toHaveLength(2);
    expect(tenantBatchCalls()[1]?.[1]).toEqual(['admin', 'tenant-100', 100]);
    expect(deleteCalls()).toHaveLength(2);
    for (const [statement] of deleteCalls()) {
      expect(statement).toContain(
        "resources.indicator = 'https://' || resources.tenant_id || '.logto.app/api'"
      );
      expect(statement).toContain('scopes.name = any(');
    }
    expect(sleep).toHaveBeenCalledTimes(1);
  });
});

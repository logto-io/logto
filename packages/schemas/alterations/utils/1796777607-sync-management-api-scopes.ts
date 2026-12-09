import { setTimeout as sleep } from 'node:timers/promises';

import { type CommonQueryMethods, sql } from '@silverhand/slonik';

import { generateStandardId } from './1716643968-id-generation.js';

export type ManagementApiScopeCatalogEntry = Readonly<{
  name: string;
  description: string;
}>;

const adminTenantId = 'admin';
const batchSize = 100;
const batchDelayMs = 50;
const sampleLimit = 10;

const buildCatalogCte = (
  catalogNames: readonly string[],
  catalogDescriptions: readonly string[]
) => sql`
  with catalog(name, description) as (
    select *
    from unnest(
      ${sql.array(catalogNames, 'varchar')},
      ${sql.array(catalogDescriptions, 'text')}
    )
  )
`;

const assertValidCatalog = (catalog: readonly ManagementApiScopeCatalogEntry[]) => {
  if (catalog.length === 0) {
    throw new Error('Management API scope catalog cannot be empty.');
  }

  const seen = new Set<string>();

  for (const { name } of catalog) {
    if (name === 'all') {
      throw new Error('Management API scope catalog must not include the predefined "all" scope.');
    }

    if (seen.has(name)) {
      throw new Error(`Duplicate Management API scope name in catalog: ${name}`);
    }

    seen.add(name);
  }
};

const countPendingScopes = async (
  connection: CommonQueryMethods,
  catalogNames: readonly string[],
  catalogDescriptions: readonly string[]
) => {
  const { pending } = await connection.one<{ pending: number }>(sql`
    ${buildCatalogCte(catalogNames, catalogDescriptions)}
    select count(*) as pending
    from tenants
    join resources
      on resources.tenant_id = tenants.id
      and resources.indicator = 'https://' || tenants.id || '.logto.app/api'
    cross join catalog
    left join scopes
      on scopes.tenant_id = resources.tenant_id
      and scopes.resource_id = resources.id
      and scopes.name = catalog.name
    where tenants.id <> ${adminTenantId}
      and (scopes.id is null or scopes.description is distinct from catalog.description)
  `);

  return pending;
};

type PendingScopeRow = {
  tenantId: string;
  resourceId: string;
  name: string;
  description: string;
};

const findPendingRowsForTenants = async (
  connection: CommonQueryMethods,
  tenantIds: readonly string[],
  catalogNames: readonly string[],
  catalogDescriptions: readonly string[]
) =>
  connection.any<PendingScopeRow>(sql`
    ${buildCatalogCte(catalogNames, catalogDescriptions)}
    select
      resources.tenant_id,
      resources.id as resource_id,
      catalog.name,
      catalog.description
    from resources
    cross join catalog
    left join scopes
      on scopes.tenant_id = resources.tenant_id
      and scopes.resource_id = resources.id
      and scopes.name = catalog.name
    where resources.tenant_id = any(${sql.array(tenantIds, 'varchar')})
      and resources.indicator = 'https://' || resources.tenant_id || '.logto.app/api'
      and (scopes.id is null or scopes.description is distinct from catalog.description)
  `);

const upsertPendingScopeRows = async (
  connection: CommonQueryMethods,
  pendingRows: readonly PendingScopeRow[]
) => {
  const ids = pendingRows.map(() => generateStandardId());
  const tenantIds = pendingRows.map(({ tenantId }) => tenantId);
  const resourceIds = pendingRows.map(({ resourceId }) => resourceId);
  const names = pendingRows.map(({ name }) => name);
  const descriptions = pendingRows.map(({ description }) => description);

  // Join `tenants` and `resources` so concurrently deleted tenants are skipped instead of
  // failing with a foreign-key error, and preserve existing scope IDs and role grants on conflict.
  const { rowCount } = await connection.query(sql`
    insert into scopes (id, tenant_id, resource_id, name, description)
    select
      incoming.id,
      resources.tenant_id,
      resources.id,
      incoming.name,
      incoming.description
    from unnest(
      ${sql.array(ids, 'varchar')},
      ${sql.array(tenantIds, 'varchar')},
      ${sql.array(resourceIds, 'varchar')},
      ${sql.array(names, 'varchar')},
      ${sql.array(descriptions, 'text')}
    ) as incoming(id, tenant_id, resource_id, name, description)
    join tenants
      on tenants.id = incoming.tenant_id
    join resources
      on resources.tenant_id = incoming.tenant_id
      and resources.id = incoming.resource_id
      and resources.indicator = 'https://' || incoming.tenant_id || '.logto.app/api'
    on conflict (tenant_id, resource_id, name) do update
      set description = excluded.description
      where scopes.description is distinct from excluded.description
  `);

  return rowCount;
};

const forEachNonAdminTenantBatch = async (
  connection: CommonQueryMethods,
  onBatch: (tenantIds: readonly string[]) => Promise<number>
): Promise<number> => {
  /* eslint-disable @silverhand/fp/no-let, @silverhand/fp/no-mutation -- keyset cursor and running total */
  let lastTenantId: string | undefined;
  let totalAffected = 0;

  for (;;) {
    // eslint-disable-next-line no-await-in-loop -- each batch starts after the previous one's last tenant id
    const batchTenants = await connection.any<{ id: string }>(sql`
      select id
      from tenants
      where id <> ${adminTenantId}
      ${lastTenantId === undefined ? sql`` : sql`and id > ${lastTenantId}`}
      order by id
      limit ${batchSize}
    `);

    if (batchTenants.length === 0) {
      break;
    }

    const batchTenantIds = batchTenants.map(({ id }) => id);
    // eslint-disable-next-line no-await-in-loop -- bound write amplification one batch at a time
    const affected = await onBatch(batchTenantIds);
    totalAffected += affected;

    if (affected > 0 && batchTenants.length === batchSize) {
      // eslint-disable-next-line no-await-in-loop -- pause after writes to spare live traffic
      await sleep(batchDelayMs);
    }

    if (batchTenants.length < batchSize) {
      break;
    }

    lastTenantId = batchTenantIds.at(-1);
  }
  /* eslint-enable @silverhand/fp/no-let, @silverhand/fp/no-mutation */

  return totalAffected;
};

/**
 * Syncs built-in Management API scopes for every non-admin tenant's canonical local Management API
 * resource (`resources.tenant_id = tenants.id` and `resources.indicator = https://<tenantId>.logto.app/api`)
 * in bounded keyset batches ordered by indexed `tenants.id`.
 *
 * Safe to replay: skips work when already up to date, refreshes drifted descriptions without
 * rewriting unchanged rows, and preserves existing scope IDs and role grants.
 */
export const syncManagementApiScopes = async (
  connection: CommonQueryMethods,
  catalog: readonly ManagementApiScopeCatalogEntry[]
) => {
  assertValidCatalog(catalog);

  const catalogNames = catalog.map(({ name }) => name);
  const catalogDescriptions = catalog.map(({ description }) => description);
  const initialPending = await countPendingScopes(connection, catalogNames, catalogDescriptions);

  if (initialPending === 0) {
    console.log('All eligible tenants already have up-to-date Management API scopes.');
    return;
  }

  const syncedCount = await forEachNonAdminTenantBatch(connection, async (batchTenantIds) => {
    const pendingRows = await findPendingRowsForTenants(
      connection,
      batchTenantIds,
      catalogNames,
      catalogDescriptions
    );

    if (pendingRows.length === 0) {
      return 0;
    }

    return upsertPendingScopeRows(connection, pendingRows);
  });

  console.log(`Synced ${syncedCount} Management API scope rows.`);
};

type VerificationSummary = {
  missingResourceCount: number;
  missingResourceTenants: readonly string[];
  missingScopeCount: number;
  missingScopeTenants: readonly string[];
};

const formatTenantSample = (tenants: readonly string[]) =>
  tenants.length > 0 ? ` (sample tenants: ${tenants.join(', ')})` : '';

/**
 * Verifies every non-admin tenant has its canonical local Management API resource and all
 * catalog scopes, failing before alteration state is recorded if any are missing.
 */
export const verifyManagementApiScopes = async (
  connection: CommonQueryMethods,
  catalog: readonly ManagementApiScopeCatalogEntry[]
) => {
  assertValidCatalog(catalog);

  const catalogNames = catalog.map(({ name }) => name);

  await connection.query(sql`set local statement_timeout = 0`);

  const { missingResourceCount, missingResourceTenants, missingScopeCount, missingScopeTenants } =
    await connection.one<VerificationSummary>(sql`
    with catalog(name) as (
      select *
      from unnest(${sql.array(catalogNames, 'varchar')})
    ),
    eligible_tenants as (
      select
        tenants.id as tenant_id,
        resources.id as resource_id
      from tenants
      left join resources
        on resources.tenant_id = tenants.id
        and resources.indicator = 'https://' || tenants.id || '.logto.app/api'
      where tenants.id <> ${adminTenantId}
    ),
    missing_resources as (
      select tenant_id
      from eligible_tenants
      where resource_id is null
    ),
    missing_scopes as (
      select
        eligible_tenants.tenant_id,
        catalog.name
      from eligible_tenants
      cross join catalog
      left join scopes
        on scopes.tenant_id = eligible_tenants.tenant_id
        and scopes.resource_id = eligible_tenants.resource_id
        and scopes.name = catalog.name
      where eligible_tenants.resource_id is not null
        and scopes.id is null
    ),
    missing_scope_tenants as (
      select distinct tenant_id
      from missing_scopes
    )
    select
      (select count(*) from missing_resources) as missing_resource_count,
      coalesce(
        (select array_agg(tenant_id) from (select tenant_id from missing_resources order by tenant_id limit ${sampleLimit}) as sample),
        '{}'::varchar[]
      ) as missing_resource_tenants,
      (select count(*) from missing_scopes) as missing_scope_count,
      coalesce(
        (select array_agg(tenant_id) from (select tenant_id from missing_scope_tenants order by tenant_id limit ${sampleLimit}) as sample),
        '{}'::varchar[]
      ) as missing_scope_tenants
  `);

  if (missingResourceCount > 0 || missingScopeCount > 0) {
    const details = [
      missingResourceCount > 0 &&
        `${missingResourceCount} eligible tenant(s) missing canonical local Management API resource${formatTenantSample(missingResourceTenants)}`,
      missingScopeCount > 0 &&
        `${missingScopeCount} missing Management API scope row(s)${formatTenantSample(missingScopeTenants)}`,
    ].filter(Boolean);

    throw new Error(
      `Management API scope backfill verification failed: ${details.join('; ')}. Deploy again after resolving missing tenant resources or scopes.`
    );
  }
};

/**
 * Removes catalog Management API scopes from every non-admin tenant's canonical local Management
 * API resource in bounded keyset batches ordered by indexed `tenants.id`, leaving `all` and all
 * non-target resources untouched.
 */
export const removeManagementApiScopes = async (
  connection: CommonQueryMethods,
  catalog: readonly ManagementApiScopeCatalogEntry[]
) => {
  assertValidCatalog(catalog);

  const catalogNames = catalog.map(({ name }) => name);
  const { existing } = await connection.one<{ existing: number }>(sql`
    select count(*) as existing
    from scopes
    join resources
      on resources.tenant_id = scopes.tenant_id
      and resources.id = scopes.resource_id
    where scopes.tenant_id <> ${adminTenantId}
      and resources.indicator = 'https://' || scopes.tenant_id || '.logto.app/api'
      and scopes.name = any(${sql.array(catalogNames, 'varchar')})
  `);

  if (existing === 0) {
    console.log('No catalog Management API scopes found to remove.');
    return;
  }

  const removedCount = await forEachNonAdminTenantBatch(connection, async (batchTenantIds) => {
    const { rowCount } = await connection.query(sql`
      delete from scopes
      using resources
      where scopes.tenant_id = resources.tenant_id
        and scopes.resource_id = resources.id
        and resources.tenant_id = any(${sql.array(batchTenantIds, 'varchar')})
        and resources.indicator = 'https://' || resources.tenant_id || '.logto.app/api'
        and scopes.name = any(${sql.array(catalogNames, 'varchar')})
    `);

    return rowCount;
  });

  console.log(`Removed ${removedCount} Management API scope rows.`);
};

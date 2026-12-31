import { sql } from '@silverhand/slonik';

import type { AlterationScript } from '../lib/types/alteration.js';

const key = 'demoApps';
const batchSize = 1000;

/**
 * Preserve demo access on existing production tenants. Leave development tenants on their
 * implicit default so conversion to production respects the new default.
 */
const alteration: AlterationScript = {
  beforeUp: async (pool) =>
    pool.connect(async (connection) => {
      // Pin the eligible IDs once. A conversion during the backfill must not change the
      // production cohort between batches or cause a false failure in the final check.
      const missing = sql`not exists (
        select 1 from logto_configs where tenant_id = tenants.id and key = ${key}
      )`;
      await connection.query(
        sql`create temporary table demo_app_tenants (id varchar(64) primary key)`
      );
      try {
        await connection.query(sql`
          insert into demo_app_tenants (id)
          select id from tenants where tag = 'production' and ${missing}
        `);

        // eslint-disable-next-line @silverhand/fp/no-let -- Advance the primary key cursor after each batch.
        let cursor: string | undefined;
        for (;;) {
          // eslint-disable-next-line no-await-in-loop -- Each batch depends on the previous cursor.
          const lastId: string | null = await connection.oneFirst<string | null>(sql`
            with batch as (
              select id from demo_app_tenants
              ${cursor === undefined ? sql`` : sql`where id > ${cursor}`}
              order by id limit ${batchSize}
            ), inserted as (
              insert into logto_configs (tenant_id, key, value)
                select id, ${key}, ${sql.jsonb({ enabled: true })} from batch join tenants using (id)
                on conflict (tenant_id, key) do nothing
            )
            select max(id) from batch
          `);
          if (lastId === null) {
            break;
          }
          // eslint-disable-next-line @silverhand/fp/no-mutation -- Advance past all selected IDs, including conflicts.
          cursor = lastId;
        }

        const remaining = await connection.oneFirst<number>(sql`
          select count(*)::int from demo_app_tenants join tenants using (id) where ${missing}
        `);
        if (remaining > 0) {
          throw new Error(`Missing demo app settings for ${remaining} existing tenants`);
        }
      } finally {
        await connection.query(sql`drop table pg_temp.demo_app_tenants`);
      }
    }),
  up: async () => {
    // The backfill commits each batch separately in beforeUp.
  },
  down: async () => {
    // Older versions ignore this key. Preserve explicit tenant choices across a rollback.
  },
};

export default alteration;

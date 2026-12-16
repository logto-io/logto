import { sql } from '@silverhand/slonik';

import type { AlterationScript } from '../lib/types/alteration.js';

const oidcConformanceConfigKey = 'oidcConformance';

/** Existing tenants keep returning `updated_at` in milliseconds; fresh installs seed `true`. */
const legacyOidcConformanceConfig = Object.freeze({ updatedAtInSeconds: false });

const alteration: AlterationScript = {
  up: async (connection) => {
    await connection.query(sql`
      insert into logto_configs (tenant_id, key, value)
        select id, ${oidcConformanceConfigKey}, ${sql.jsonb(legacyOidcConformanceConfig)} from tenants
        on conflict (tenant_id, key) do nothing
    `);
  },
  down: async (connection) => {
    await connection.query(sql`
      delete from logto_configs where key = ${oidcConformanceConfigKey}
    `);
  },
};

export default alteration;

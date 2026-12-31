import { sql } from '@silverhand/slonik';

import type { AlterationScript } from '../lib/types/alteration.js';

/**
 * Console saved `blockIssuanceOnError` as `true` for new custom JWT scripts while the setting was
 * hidden and had no effect. Reset these values so that they do not start blocking tokens once the
 * setting takes effect.
 */
const alteration: AlterationScript = {
  up: async (pool) => {
    await pool.query(sql`
      update logto_configs
        set value = jsonb_set(value, '{blockIssuanceOnError}', 'false'::jsonb)
        where key in ('jwt.accessToken', 'jwt.clientCredentials')
        and value -> 'blockIssuanceOnError' = 'true'::jsonb;
    `);
  },
  down: async () => {
    // The previous values cannot be told apart from values that were already `false`.
  },
};

export default alteration;

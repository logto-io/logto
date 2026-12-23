import { sql } from '@silverhand/slonik';

import type { AlterationScript } from '../lib/types/alteration.js';

const alteration: AlterationScript = {
  up: async (pool) => {
    await pool.query(sql`
      alter table application_sign_in_experiences
        add column agree_to_terms_policy agree_to_terms_policy;
    `);
  },
  down: async (pool) => {
    await pool.query(sql`
      alter table application_sign_in_experiences
        drop column agree_to_terms_policy;
    `);
  },
};

export default alteration;

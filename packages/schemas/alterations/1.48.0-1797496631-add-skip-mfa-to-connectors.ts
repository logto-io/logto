import { sql } from '@silverhand/slonik';

import type { AlterationScript } from '../lib/types/alteration.js';

const alteration: AlterationScript = {
  up: async (connection) => {
    await connection.query(sql`
      alter table connectors add column skip_mfa boolean not null default FALSE;
    `);
  },
  down: async (connection) => {
    await connection.query(sql`
      alter table connectors drop column skip_mfa;
    `);
  },
};

export default alteration;

import { sql } from '@silverhand/slonik';

import type { AlterationScript } from '../lib/types/alteration.js';

const alteration: AlterationScript = {
  up: async (connection) => {
    await connection.query(sql`
      alter table sso_connectors add column bypass_mfa boolean not null default TRUE;
    `);
  },
  down: async (connection) => {
    await connection.query(sql`
      alter table sso_connectors drop column bypass_mfa;
    `);
  },
};

export default alteration;

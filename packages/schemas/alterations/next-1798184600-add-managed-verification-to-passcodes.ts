import { sql } from '@silverhand/slonik';

import type { AlterationScript } from '../lib/types/alteration.js';

const alteration: AlterationScript = {
  up: async (connection) => {
    await connection.query(sql`
      alter table passcodes
        alter column code drop not null,
        add column if not exists connector_id varchar(128),
        add column if not exists verification_reference varchar(128);
    `);
  },
  down: async (connection) => {
    // A row without a code can only be checked by its connector, so the previous version cannot use it.
    await connection.query(sql`
      delete from passcodes where code is null;
    `);
    await connection.query(sql`
      alter table passcodes
        drop column verification_reference,
        drop column connector_id,
        alter column code set not null;
    `);
  },
};

export default alteration;

import { sql } from '@silverhand/slonik';

import type { AlterationScript } from '../lib/types/alteration.js';

import { applyTableRls, dropTableRls } from './utils/1704934999-tables.js';

const alteration: AlterationScript = {
  async up(connection) {
    await connection.query(sql`
      create table dev_retained_users (
        tenant_id varchar(64) not null
          references tenants (id) on update cascade on delete cascade,
        user_id varchar(128) not null,
        created_at timestamptz not null default now(),
        primary key (tenant_id, user_id),
        foreign key (tenant_id, user_id)
          references users (tenant_id, id) on update cascade on delete cascade
      );
    `);
    await applyTableRls(connection, 'dev_retained_users');
  },
  async down(connection) {
    await dropTableRls(connection, 'dev_retained_users');
    await connection.query(sql`drop table dev_retained_users`);
  },
};

export default alteration;

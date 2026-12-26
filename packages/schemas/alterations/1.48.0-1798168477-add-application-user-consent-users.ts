import { sql } from '@silverhand/slonik';

import type { AlterationScript } from '../lib/types/alteration.js';

import { applyTableRls, dropTableRls } from './utils/1704934999-tables.js';

const alteration: AlterationScript = {
  up: async (pool) => {
    // Existing Grants combine user and organization approvals, so they cannot seed this table.
    await pool.query(sql`
      create table application_user_consent_users (
        tenant_id varchar(64) not null
          references tenants (id) on update cascade on delete cascade,
        application_id varchar(64) not null
          references applications (id) on update cascade on delete cascade,
        user_id varchar(128) not null,
        resource_scopes jsonb not null,
        created_at timestamptz not null,
        primary key (tenant_id, application_id, user_id),
        foreign key (tenant_id, user_id)
          references users (tenant_id, id) on update cascade on delete cascade
      );

      create index application_user_consent_users__application_id
        on application_user_consent_users (application_id);

      create index application_user_consent_users__user_id
        on application_user_consent_users (tenant_id, user_id);
    `);
    await applyTableRls(pool, 'application_user_consent_users');
  },
  down: async (pool) => {
    await dropTableRls(pool, 'application_user_consent_users');
    await pool.query(sql`drop table application_user_consent_users;`);
  },
};

export default alteration;

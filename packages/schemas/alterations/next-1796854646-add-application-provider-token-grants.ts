import { sql } from '@silverhand/slonik';

import type { AlterationScript } from '../lib/types/alteration.js';

import { applyTableRls, dropTableRls } from './utils/1704934999-tables.js';

const alteration: AlterationScript = {
  async up(connection) {
    await connection.query(sql`
      create table application_provider_token_grants (
        tenant_id varchar(64) not null
          references tenants (id) on update cascade on delete cascade,
        application_id varchar(64) not null
          references applications (id) on update cascade on delete cascade,
        connector_id varchar(128) not null
          references connectors (id) on update cascade on delete cascade,
        primary key (tenant_id, application_id, connector_id),
        constraint application_type
          check (check_application_type(application_id, 'MachineToMachine'))
      );

      create index application_provider_token_grants__connector_id
        on application_provider_token_grants (connector_id);
    `);
    await applyTableRls(connection, 'application_provider_token_grants');
  },
  async down(connection) {
    await dropTableRls(connection, 'application_provider_token_grants');
    await connection.query(sql`drop table application_provider_token_grants`);
  },
};

export default alteration;

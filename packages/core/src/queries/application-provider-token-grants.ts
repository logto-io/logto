import { ApplicationProviderTokenGrants } from '@logto/schemas';
import { sql, type CommonQueryMethods } from '@silverhand/slonik';

import { convertToIdentifiers } from '#src/utils/sql.js';

const { table, fields } = convertToIdentifiers(ApplicationProviderTokenGrants);

export const createApplicationProviderTokenGrantQueries = (pool: CommonQueryMethods) => ({
  list: async (applicationId: string) =>
    pool.any<{ connectorId: string }>(sql`
      select ${fields.connectorId} from ${table}
      where ${fields.applicationId} = ${applicationId}
      order by ${fields.connectorId}
    `),
  has: async (applicationId: string, connectorId: string) =>
    pool.exists(sql`
      select 1 from ${table}
      where ${fields.applicationId} = ${applicationId} and ${fields.connectorId} = ${connectorId}
    `),
  grant: async (applicationId: string, connectorId: string) =>
    pool.query(sql`
      insert into ${table} (${fields.applicationId}, ${fields.connectorId})
      values (${applicationId}, ${connectorId})
      on conflict (${fields.tenantId}, ${fields.applicationId}, ${fields.connectorId}) do nothing
    `),
  revoke: async (applicationId: string, connectorId: string) =>
    pool.query(sql`
      delete from ${table}
      where ${fields.applicationId} = ${applicationId} and ${fields.connectorId} = ${connectorId}
    `),
});

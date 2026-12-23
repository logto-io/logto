import { DevRetainedUsers } from '@logto/schemas';
import { sql, type CommonQueryMethods } from '@silverhand/slonik';

import { convertToIdentifiers } from '#src/utils/sql.js';

const { table, fields } = convertToIdentifiers(DevRetainedUsers);

export const createDevRetainedUserQueries = (pool: CommonQueryMethods) => ({
  listUserIds: async () =>
    pool.anyFirst<string>(sql`
      select ${fields.userId} from ${table} order by ${fields.userId}
    `),
  insert: async (userId: string) =>
    pool.query(sql`
      insert into ${table} (${fields.userId}) values (${userId})
      on conflict (${fields.tenantId}, ${fields.userId}) do nothing
    `),
  deleteByUserId: async (userId: string) =>
    pool.query(sql`
      delete from ${table} where ${fields.userId} = ${userId}
    `),
});

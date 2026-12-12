import type { CreateRolesScope, RolesScope } from '@logto/schemas';
import { Roles, RolesScopes } from '@logto/schemas';
import { generateStandardId } from '@logto/shared';
import type { CommonQueryMethods } from '@silverhand/slonik';
import { sql } from '@silverhand/slonik';

import { DeletionError } from '#src/errors/SlonikError/index.js';
import { convertToIdentifiers } from '#src/utils/sql.js';

const { table, fields } = convertToIdentifiers(RolesScopes);
const { table: rolesTable, fields: rolesFields } = convertToIdentifiers(Roles);

export const createRolesScopesQueries = (pool: CommonQueryMethods) => {
  const insertRolesScopes = async (rolesScopes: CreateRolesScope[]) =>
    pool.query(sql`
      insert into ${table} (${fields.id}, ${fields.scopeId}, ${fields.roleId}) values
      ${sql.join(
        rolesScopes.map(({ id, scopeId, roleId }) => sql`(${id}, ${scopeId}, ${roleId})`),
        sql`, `
      )}
    `);

  const countRolesScopesByRoleId = async (roleId: string) => {
    const { count } = await pool.one<{ count: string }>(sql`
      select count(*)
      from ${table}
      where ${fields.roleId}=${roleId}
    `);

    return { count: Number(count) };
  };

  const findRolesScopesByRoleId = async (roleId: string) =>
    pool.any<RolesScope>(sql`
      select ${sql.join(Object.values(fields), sql`,`)}
      from ${table}
      where ${fields.roleId}=${roleId}
    `);

  const findRolesScopesByRoleIds = async (roleIds: string[]) =>
    roleIds.length > 0
      ? pool.any<RolesScope>(sql`
        select ${sql.join(Object.values(fields), sql`,`)}
        from ${table}
        where ${fields.roleId} in (${sql.join(roleIds, sql`, `)})
      `)
      : [];

  const deleteRolesScope = async (roleId: string, scopeId: string) => {
    const { rowCount } = await pool.query(sql`
      delete from ${table}
      where ${fields.scopeId} = ${scopeId} and ${fields.roleId} = ${roleId}
    `);

    if (rowCount < 1) {
      throw new DeletionError(RolesScopes.table);
    }
  };

  const replaceRolesScopes = async (roleId: string, scopeIds: readonly string[]) => {
    const uniqueScopeIds = [...new Set(scopeIds)];

    await pool.transaction(async (connection) => {
      // Lock the parent role row to serialize concurrent replacements for the same role.
      await connection.query(sql`
        select ${rolesFields.id}
        from ${rolesTable}
        where ${rolesFields.id} = ${roleId}
        for update
      `);

      // Delete deselected scopes while preserving existing retained rows.
      await connection.query(sql`
        delete from ${table}
        where ${fields.roleId} = ${roleId}
        and not (${fields.scopeId} = any(${sql.array(uniqueScopeIds, 'varchar')}))
      `);

      if (uniqueScopeIds.length === 0) {
        return;
      }

      // Insert newly added scopes; retained rows and concurrent inserts are ignored on conflict.
      await connection.query(sql`
        insert into ${table} (${fields.id}, ${fields.scopeId}, ${fields.roleId}) values
        ${sql.join(
          uniqueScopeIds.map((scopeId) => sql`(${generateStandardId()}, ${scopeId}, ${roleId})`),
          sql`, `
        )}
        on conflict (${fields.tenantId}, ${fields.roleId}, ${fields.scopeId}) do nothing
      `);
    });
  };

  return {
    insertRolesScopes,
    findRolesScopesByRoleId,
    findRolesScopesByRoleIds,
    deleteRolesScope,
    replaceRolesScopes,
    countRolesScopesByRoleId,
  };
};

import { createTenantDatabaseMetadata } from '@logto/core-kit';
import { adminTenantId, defaultTenantId } from '@logto/schemas';
import { DatabaseError } from 'pg-protocol';

export const isCreateRolePermissionError = (error: unknown): error is DatabaseError =>
  error instanceof DatabaseError &&
  error.code === '42501' &&
  (error.routine === 'CreateRole' || /create role/i.test(error.message));

/**
 * Wrap PostgreSQL `CREATEROLE` permission errors during seeding with an actionable explanation of
 * the tenant roles Logto requires and how to grant the attribute before retrying.
 */
export const wrapCreateRolePermissionError = (error: unknown, database: string): unknown => {
  if (!isCreateRolePermissionError(error)) {
    return error;
  }

  const defaultTenant = createTenantDatabaseMetadata(database, defaultTenantId);
  const adminTenant = createTenantDatabaseMetadata(database, adminTenantId);

  return new Error(
    [
      `Cannot seed database "${database}" because the current PostgreSQL user does not have permission to create roles (CREATEROLE).`,
      '',
      'Logto uses PostgreSQL Row-Level Security (RLS) to isolate the default and admin tenants, and needs to create these roles during seeding:',
      `  - ${defaultTenant.parentRole}`,
      `  - ${defaultTenant.role}`,
      `  - ${adminTenant.role}`,
      '',
      'Grant the CREATEROLE attribute to the database user in DB_URL (for example, `ALTER ROLE <user> CREATEROLE;`), and run the seed command again.',
    ].join('\n'),
    { cause: error }
  );
};

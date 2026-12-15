import { DatabaseError } from 'pg-protocol';
import { describe, expect, it } from 'vitest';

import { wrapCreateRolePermissionError } from './error.js';

const createDatabaseError = (
  message: string,
  { code, routine }: { code?: string; routine?: string }
) => {
  const error = new DatabaseError(message, 0, 'error');
  // eslint-disable-next-line @silverhand/fp/no-mutation -- `pg-protocol` attaches SQLSTATE fields after construction
  error.code = code;
  // eslint-disable-next-line @silverhand/fp/no-mutation -- `pg-protocol` attaches routine metadata after construction
  error.routine = routine;

  return error;
};

describe('wrapCreateRolePermissionError()', () => {
  const database = 'logto_db';

  it('wraps PostgreSQL 42501 CreateRole errors with role names and CREATEROLE guidance', () => {
    const originalError = createDatabaseError('permission denied to create role', {
      code: '42501',
      routine: 'CreateRole',
    });

    const wrapped = wrapCreateRolePermissionError(originalError, database);

    expect(wrapped).toBeInstanceOf(Error);
    expect(wrapped).not.toBe(originalError);

    const error = wrapped as Error;
    expect(error.cause).toBe(originalError);
    expect(error.message).toContain(`Cannot seed database "${database}"`);
    expect(error.message).toContain('CREATEROLE');
    expect(error.message).toContain('  - logto_tenant_logto_db');
    expect(error.message).toContain('  - logto_tenant_logto_db_default');
    expect(error.message).toContain('  - logto_tenant_logto_db_admin');
    expect(error.message).toContain('ALTER ROLE <user> CREATEROLE;');
  });

  it('wraps PostgreSQL 42501 create role errors even when routine metadata is absent', () => {
    const originalError = createDatabaseError('permission denied to create role', {
      code: '42501',
    });

    const wrapped = wrapCreateRolePermissionError(originalError, database);

    expect(wrapped).toBeInstanceOf(Error);
    expect(wrapped).not.toBe(originalError);
    expect((wrapped as Error).cause).toBe(originalError);
  });

  it('returns unrelated 42501 permission errors unchanged', () => {
    const originalError = createDatabaseError('permission denied for table users', {
      code: '42501',
      routine: 'aclcheck_error',
    });

    expect(wrapCreateRolePermissionError(originalError, database)).toBe(originalError);
  });

  it('returns DatabaseError with other SQLSTATE codes unchanged', () => {
    const originalError = createDatabaseError('relation "configs" does not exist', {
      code: '42P01',
    });

    expect(wrapCreateRolePermissionError(originalError, database)).toBe(originalError);
  });

  it('returns non-DatabaseError values unchanged', () => {
    const originalError = new Error('boom');

    expect(wrapCreateRolePermissionError(originalError, database)).toBe(originalError);
  });
});

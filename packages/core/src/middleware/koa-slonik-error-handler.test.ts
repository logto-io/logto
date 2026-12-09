import { Users } from '@logto/schemas';
import {
  NotFoundError,
  SlonikError,
  UniqueIntegrityConstraintViolationError,
} from '@silverhand/slonik';
import { DatabaseError } from 'pg-protocol';

import RequestError from '#src/errors/RequestError/index.js';
import { DeletionError, InsertionError, UpdateError } from '#src/errors/SlonikError/index.js';
import { createContextWithRouteParameters } from '#src/utils/test-utils.js';

import koaSlonikErrorHandler from './koa-slonik-error-handler.js';

const { jest } = import.meta;

class TestDatabaseError extends DatabaseError {
  constructor(code: string, message: string) {
    super(message, 0, 'error');
    this.code = code;
  }
}

describe('koaSlonikErrorHandler middleware', () => {
  const next = jest.fn();
  const ctx = createContextWithRouteParameters();

  it('should throw no errors if no errors are caught', async () => {
    await expect(koaSlonikErrorHandler()(ctx, next)).resolves.not.toThrow();
  });

  it('should throw original error if error type are not Slonik', async () => {
    const error = new Error('foo');

    next.mockImplementationOnce(() => {
      throw error;
    });

    await expect(koaSlonikErrorHandler()(ctx, next)).rejects.toMatchError(error);
  });

  it('should throw original error if not intend to handled', async () => {
    const error = new SlonikError();

    next.mockImplementationOnce(() => {
      throw error;
    });

    await expect(koaSlonikErrorHandler()(ctx, next)).rejects.toMatchError(error);
  });

  it.each([
    ['22P05', 'unsupported Unicode escape sequence'],
    ['22003', 'value overflows numeric format'],
    ['22021', 'invalid byte sequence for encoding "UTF8": 0x00'],
    ['2201B', 'invalid regular expression: parentheses () not balanced'],
  ])('should map DatabaseError %s to invalid request input', async (code, message) => {
    const error = new TestDatabaseError(code, message);

    next.mockImplementationOnce(() => {
      throw error;
    });

    await expect(koaSlonikErrorHandler()(ctx, next)).rejects.toMatchError(
      new RequestError(
        {
          code: 'request.invalid_input',
          status: 400,
        },
        {
          message,
        }
      )
    );
  });

  it('Insertion Error', async () => {
    const error = new InsertionError(Users, { id: '123', applicationId: 'bar' });
    next.mockImplementationOnce(() => {
      throw error;
    });

    await expect(koaSlonikErrorHandler()(ctx, next)).rejects.toMatchError(
      new RequestError({
        code: 'entity.create_failed',
        status: 422,
        name: Users.tableSingular,
      })
    );
  });

  it('Update Error', async () => {
    const error = new UpdateError(Users, {
      set: { name: 'punk' },
      where: { id: '123' },
      jsonbMode: 'merge',
    });
    next.mockImplementationOnce(() => {
      throw error;
    });

    await expect(koaSlonikErrorHandler()(ctx, next)).rejects.toMatchError(
      new RequestError({
        code: 'entity.not_exists',
        status: 404,
        name: Users.tableSingular,
      })
    );
  });

  it('Deletion Error', async () => {
    const error = new DeletionError();
    next.mockImplementationOnce(() => {
      throw error;
    });

    await expect(koaSlonikErrorHandler()(ctx, next)).rejects.toMatchError(
      new RequestError({
        code: 'entity.not_found',
        status: 404,
      })
    );
  });

  it('NotFoundError', async () => {
    const error = new NotFoundError();
    next.mockImplementationOnce(() => {
      throw error;
    });

    await expect(koaSlonikErrorHandler()(ctx, next)).rejects.toMatchError(
      new RequestError({
        code: 'entity.not_found',
        status: 404,
      })
    );
  });

  it.each([
    ['users_pkey', 'user.id_already_in_use'],
    ['users__username', 'user.username_already_in_use'],
    ['users__primary_email', 'user.email_already_in_use'],
    ['users__primary_phone', 'user.phone_already_in_use'],
  ] as const)('should map %s to %s', async (constraint, code) => {
    const error = new UniqueIntegrityConstraintViolationError(new Error(' '), constraint);
    next.mockRejectedValueOnce(error);

    await expect(koaSlonikErrorHandler()(ctx, next)).rejects.toMatchError(
      new RequestError({ code, status: 422 })
    );
  });

  it('UniqueIntegrityConstraintViolationError for protected application host', async () => {
    const error = new UniqueIntegrityConstraintViolationError(
      new Error(' '),
      'applications__protected_app_metadata_host'
    );
    next.mockImplementationOnce(() => {
      throw error;
    });

    await expect(koaSlonikErrorHandler()(ctx, next)).rejects.toMatchError(
      new RequestError({
        code: 'application.protected_application_subdomain_exists',
        status: 422,
      })
    );
  });

  it('UniqueIntegrityConstraintViolationError for protected application custom domain', async () => {
    const error = new UniqueIntegrityConstraintViolationError(
      new Error(' '),
      'applications__protected_app_metadata_custom_domain'
    );
    next.mockImplementationOnce(() => {
      throw error;
    });

    await expect(koaSlonikErrorHandler()(ctx, next)).rejects.toMatchError(
      new RequestError({
        code: 'domain.hostname_already_exists',
        status: 422,
      })
    );
  });
});

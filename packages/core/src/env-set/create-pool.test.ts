import { createMockUtils } from '@logto/shared/esm';
import {
  type ClientConfigurationInput,
  createMockPool,
  createMockQueryResult,
} from '@silverhand/slonik';

const { jest } = import.meta;
const { mockEsm, mockEsmWithActual } = createMockUtils(jest);

const trackException = jest.fn<void, [unknown]>();
mockEsm('@logto/app-insights/node', () => ({ appInsights: { trackException } }));

const createPool = jest.fn(async (_databaseDsn: string, _options: ClientConfigurationInput) =>
  createMockPool({ query: async () => createMockQueryResult([]) })
);
await mockEsmWithActual('@silverhand/slonik', () => ({ createPool }));

const { default: createPoolByEnv } = await import('./create-pool.js');

/** `pg-pool` attaches the client to the error it emits. */
class IdleClientError extends Error {
  client = { user: 'foo' };
}

describe('createPoolByEnv()', () => {
  it('reports an idle connection error without the client attached to it', async () => {
    const consoleError = jest.spyOn(console, 'error').mockImplementation();
    const message = 'Idle database connection failed: Connection terminated unexpectedly';

    await createPoolByEnv('postgres://localhost:5432/logto', false);
    createPool.mock.calls[0]?.[1].onPoolError?.(
      new IdleClientError('Connection terminated unexpectedly')
    );

    expect(consoleError.mock.calls[0]).toContain(message);
    expect(trackException).toHaveBeenCalledWith(new Error(message));
    expect(trackException.mock.calls[0]?.[0]).not.toHaveProperty('client');
  });
});

import { GlobalValues } from '@logto/shared';
import { createMockUtils } from '@logto/shared/esm';

const { jest } = import.meta;
const { mockEsm } = createMockUtils(jest);

const mockEnd = jest.fn();
const mockPool = { end: mockEnd };
const mockCreatePoolByEnv = jest.fn(async () => mockPool);
const mockDeployAlterations = jest.fn();
const mockGetAvailableAlterations = jest.fn();

mockEsm('./create-pool.js', () => ({
  default: mockCreatePoolByEnv,
}));

mockEsm('@logto/cli/lib/commands/database/alteration/index.js', () => ({
  deployAlterations: mockDeployAlterations,
  getAvailableAlterations: mockGetAvailableAlterations,
}));

const { EnvSet } = await import('./index.js');
const { runAutoAlterationIfNeeded } = await import('./preconditions.js');

const originalValues = EnvSet.values;

const setEnvValues = (
  overrides: Partial<
    Pick<
      GlobalValues,
      | 'dbAutoAlteration'
      | 'databasePoolSize'
      | 'databaseConnectionTimeout'
      | 'databaseStatementTimeout'
    >
  >
) => {
  // eslint-disable-next-line @typescript-eslint/no-unsafe-assignment -- Object.create returns any
  const clone: GlobalValues = Object.create(
    GlobalValues.prototype,
    Object.getOwnPropertyDescriptors({ ...originalValues, ...overrides })
  );
  // eslint-disable-next-line @silverhand/fp/no-mutation -- override static env values in unit tests
  EnvSet.values = clone;
};

describe('runAutoAlterationIfNeeded()', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    // eslint-disable-next-line @silverhand/fp/no-mutation -- restore static env values between tests
    EnvSet.values = originalValues;
  });

  afterAll(() => {
    // eslint-disable-next-line @silverhand/fp/no-mutation -- restore static env values after suite
    EnvSet.values = originalValues;
  });

  it('does nothing when DB_AUTO_ALTERATION is disabled', async () => {
    setEnvValues({ dbAutoAlteration: undefined });

    await runAutoAlterationIfNeeded();

    expect(mockCreatePoolByEnv).not.toHaveBeenCalled();
    expect(mockDeployAlterations).not.toHaveBeenCalled();
  });

  it('creates a dedicated pool, deploys alterations, and closes the pool', async () => {
    setEnvValues({
      dbAutoAlteration: 'next',
      databasePoolSize: 1,
      databaseConnectionTimeout: 5000,
      databaseStatementTimeout: undefined,
    });

    await runAutoAlterationIfNeeded();

    expect(mockCreatePoolByEnv).toHaveBeenCalledWith(
      EnvSet.dbUrl,
      EnvSet.values.isUnitTest,
      2,
      5000,
      'DISABLE_TIMEOUT'
    );
    expect(mockDeployAlterations).toHaveBeenCalledWith(mockPool, 'next', {
      requireInitializedDatabase: true,
    });
    expect(mockEnd).toHaveBeenCalledTimes(1);
  });

  it('closes the pool and ignores DATABASE_STATEMENT_TIMEOUT even when deployment throws', async () => {
    setEnvValues({
      dbAutoAlteration: 'latest',
      databaseStatementTimeout: 30_000,
    });
    mockDeployAlterations.mockRejectedValueOnce(new Error('alteration failed'));

    await expect(runAutoAlterationIfNeeded()).rejects.toThrow('alteration failed');
    expect(mockCreatePoolByEnv).toHaveBeenCalledWith(
      EnvSet.dbUrl,
      EnvSet.values.isUnitTest,
      Math.max(EnvSet.values.databasePoolSize, 2),
      EnvSet.values.databaseConnectionTimeout,
      'DISABLE_TIMEOUT'
    );
    expect(mockEnd).toHaveBeenCalledTimes(1);
  });
});

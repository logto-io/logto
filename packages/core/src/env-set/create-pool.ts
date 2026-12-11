import { appInsights } from '@logto/app-insights/node';
import { createPoolWithRetry } from '@logto/cli/lib/pool-retry.js';
import { ConsoleLog } from '@logto/shared';
import { assert, conditional } from '@silverhand/essentials';
import {
  type ClientConfigurationInput,
  createMockPool,
  createMockQueryResult,
  createPool,
  parseDsn,
  createInterceptorsPreset,
} from '@silverhand/slonik';
import chalk from 'chalk';

const consoleLog = new ConsoleLog(chalk.magenta('db-pool'));

const onPoolError: ClientConfigurationInput['onPoolError'] = ({ message }) => {
  // The original error references the database client, which holds connection details.
  const error = new Error(`Idle database connection failed: ${message}`);

  consoleLog.error(error.message);
  void appInsights.trackException(error);
};

const createPoolByEnv = async (
  databaseDsn: string,
  mockDatabaseConnection: boolean,
  poolSize?: number,
  connectionTimeout?: number,
  statementTimeout?: number | 'DISABLE_TIMEOUT'
) => {
  // Database connection is disabled in unit test environment
  if (mockDatabaseConnection) {
    return createMockPool({ query: async () => createMockQueryResult([]) });
  }

  assert(parseDsn(databaseDsn).databaseName, new Error('Database name is required'));

  const poolOptions = {
    interceptors: createInterceptorsPreset(),
    maximumPoolSize: poolSize,
    connectionTimeout,
    onPoolError,
    ...conditional(statementTimeout !== undefined && { statementTimeout }),
  };

  return createPoolWithRetry(async () => createPool(databaseDsn, poolOptions));
};

export default createPoolByEnv;

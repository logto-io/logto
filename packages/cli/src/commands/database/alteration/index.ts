import { pathToFileURL } from 'node:url';

import type { AlterationScript } from '@logto/schemas/lib/types/alteration.js';
import { conditionalString } from '@silverhand/essentials';
import { sql, type CommonQueryMethods, type DatabasePool } from '@silverhand/slonik';
import chalk from 'chalk';
import type { CommandModule } from 'yargs';

import { createPoolFromConfig } from '../../../database.js';
import {
  doesAlterationStateTableExist,
  getCurrentDatabaseAlterationTimestamp,
  updateDatabaseTimestamp,
} from '../../../queries/system.js';
import { consoleLog, isTty } from '../../../utils.js';

import type { AlterationFile } from './type.js';
import {
  getAlterationFiles,
  getTimestampFromFilename,
  chooseRevertAlterationsByTimestamp,
} from './utils.js';
import { chooseAlterationsByVersion, chooseRevertAlterationsByVersion } from './version.js';

const importAlterationScript = async (filePath: string): Promise<AlterationScript> => {
  // eslint-disable-next-line @typescript-eslint/no-unsafe-assignment
  const module = await import(pathToFileURL(filePath).href);

  // eslint-disable-next-line no-restricted-syntax
  return module.default as AlterationScript;
};

export const getLatestAlterationTimestamp = async () => {
  const files = await getAlterationFiles();
  const lastFile = files.at(-1);

  if (!lastFile) {
    return 0;
  }

  return getTimestampFromFilename(lastFile.filename);
};

export const getAvailableAlterations = async (
  pool: CommonQueryMethods,
  compareMode: 'gt' | 'lte' = 'gt'
) => {
  const databaseTimestamp = await getCurrentDatabaseAlterationTimestamp(pool);

  const files = await getAlterationFiles();

  return files.filter(({ filename }) =>
    compareMode === 'gt'
      ? getTimestampFromFilename(filename) > databaseTimestamp
      : getTimestampFromFilename(filename) <= databaseTimestamp
  );
};

const alterationLockKey = 'logto:database-alteration';

/**
 * Serializes concurrent alteration deployments with a PostgreSQL session-level advisory lock.
 * Requires a direct PostgreSQL connection or session pooling (not PgBouncer transaction pooling).
 */
const withAlterationLock = async <T>(pool: DatabasePool, callback: () => Promise<T>): Promise<T> =>
  pool.connect(async (lockConnection) => {
    await lockConnection.query(
      sql`select pg_advisory_lock(hashtextextended(${alterationLockKey}, 0))`
    );

    try {
      return await callback();
    } finally {
      try {
        await lockConnection.query(
          sql`select pg_advisory_unlock(hashtextextended(${alterationLockKey}, 0))`
        );
      } catch (unlockError: unknown) {
        consoleLog.warn('Failed to release database alteration advisory lock:', unlockError);
      }
    }
  });

/**
 * IMPORTANT: Logto Cloud has a parallel implementation of this logic in `CoreAlterationClient`
 * (logto-cloud repo: `packages/azure-functions/src/utils/core-alteration-client.ts`).
 * Any changes to the alteration execution behavior here (e.g., new hooks, execution order)
 * must be synchronized with the Cloud implementation.
 */
const deployAlteration = async (
  pool: DatabasePool,
  { path: filePath, filename }: AlterationFile,
  action: 'up' | 'down' = 'up'
) => {
  const { up, down, beforeUp, beforeDown } = await importAlterationScript(filePath);
  const timestamp = getTimestampFromFilename(filename);

  try {
    if (action === 'up') {
      if (beforeUp) {
        await beforeUp(pool);
      }

      await pool.transaction(async (connection) => {
        await up(connection);
        await updateDatabaseTimestamp(connection, timestamp);
      });
    }

    if (action === 'down') {
      if (beforeDown) {
        await beforeDown(pool);
      }

      await pool.transaction(async (connection) => {
        await down(connection);

        const newTimestamp = timestamp - 1;

        if (newTimestamp > 0) {
          await updateDatabaseTimestamp(connection, newTimestamp);
        }
      });
    }
  } catch (error: unknown) {
    consoleLog.error(error);

    const hasNonTransactionalSteps =
      // eslint-disable-next-line @typescript-eslint/prefer-nullish-coalescing
      (action === 'up' && beforeUp) || (action === 'down' && beforeDown);

    const message = hasNonTransactionalSteps
      ? `Error occurred while running alteration ${chalk.blue(filename)}.\n\n` +
        '  Non-transactional steps (`beforeUp`/`beforeDown`) may have been applied before the failure.\n' +
        '  Inspect the database state, fix the issue, then rerun the alteration to reconcile state and timestamp.'
      : `Error occurred while running alteration ${chalk.blue(filename)}.\n\n` +
        "  This alteration didn't change anything since it was in a transaction.\n" +
        '  Fix the error and deploy again.';

    throw new Error(message, { cause: error });
  }

  consoleLog.info(`Run alteration ${filename} \`${action}()\` function succeeded`);
};

export type DeployAlterationsOptions = {
  /**
   * When true, fail with a clear error if the database has not been seeded yet instead of
   * attempting to run alterations from timestamp 0 against an empty database.
   */
  requireInitializedDatabase?: boolean;
};

export const deployAlterations = async (
  pool: DatabasePool,
  target?: string,
  { requireInitializedDatabase = false }: DeployAlterationsOptions = {}
) => {
  // Validate the target version early so invalid values fail fast even when no alterations are pending.
  await chooseAlterationsByVersion([], target);

  const runDeploy = async () => {
    if (requireInitializedDatabase && !(await doesAlterationStateTableExist(pool))) {
      throw new Error(
        'Database is not initialized. Run `npm run cli db seed` before enabling `DB_AUTO_ALTERATION`.'
      );
    }

    const alterations = await chooseAlterationsByVersion(
      await getAvailableAlterations(pool),
      target
    );

    consoleLog.info(
      `Found ${alterations.length} alteration${conditionalString(
        alterations.length > 1 && 's'
      )} to deploy`
    );

    // The await inside the loop is intended, alterations should run in order
    for (const alteration of alterations) {
      // eslint-disable-next-line no-await-in-loop
      await deployAlteration(pool, alteration);
    }

    return alterations.length;
  };

  // Skip the advisory lock during interactive TTY prompts so waiting for user input cannot hold a database lock.
  if (!target && isTty()) {
    return runDeploy();
  }

  return withAlterationLock(pool, runDeploy);
};

const revertAlterations = async (alterations: AlterationFile[], pool: DatabasePool) => {
  consoleLog.info(
    `Found ${alterations.length} alteration${conditionalString(
      alterations.length > 1 && 's'
    )} to revert`
  );

  // The await inside the loop is intended, alterations should run in order
  // eslint-disable-next-line @silverhand/fp/no-mutating-methods
  for (const alteration of alterations.slice().reverse()) {
    // eslint-disable-next-line no-await-in-loop
    await deployAlteration(pool, alteration, 'down');
  }
};

const runWithPool = async (callback: (pool: DatabasePool) => Promise<void>) => {
  const pool = await createPoolFromConfig();

  try {
    await callback(pool);
  } catch (error: unknown) {
    await pool.end();
    consoleLog.fatal(error instanceof Error ? error.message : error);
  }

  await pool.end();
};

const alteration: CommandModule<unknown, { action: string; target?: string }> = {
  command: ['alteration <action> [target]', 'alt', 'alter'],
  describe: 'Perform database alteration',
  builder: (yargs) =>
    yargs
      .positional('action', {
        describe: 'The action to perform, accepts `list`, `deploy`, and `rollback` (or `r`).',
        type: 'string',
        demandOption: true,
      })
      .positional('target', {
        describe: 'The target Logto version for alteration',
        type: 'string',
      }),

  handler: async ({ action, target }) => {
    switch (action) {
      case 'list': {
        const files = await getAlterationFiles();

        for (const file of files) {
          consoleLog.plain(file.filename);
        }

        break;
      }
      case 'deploy': {
        await runWithPool(async (pool) => {
          await deployAlterations(pool, target);
        });
        break;
      }
      case 'rollback':
      case 'r': {
        await runWithPool(async (pool) => {
          const alterations = await chooseRevertAlterationsByVersion(
            await getAvailableAlterations(pool, 'lte'),
            target ?? ''
          );

          await revertAlterations(alterations, pool);
        });
        break;
      }
      case 'rollback-to-timestamp': {
        await runWithPool(async (pool) => {
          const alterations = await chooseRevertAlterationsByTimestamp(target ?? '');

          await revertAlterations(alterations, pool);
        });
        break;
      }
      default: {
        consoleLog.fatal('Unsupported action');
      }
    }
  },
};

export default alteration;

import { open, rm } from 'node:fs/promises';

import type { DatabasePool } from '@silverhand/slonik';
import type { CommandModule } from 'yargs';

import { createPoolAndDatabaseIfNeeded } from '../../../database.js';
import { assertNoExistingTenantRoles, getDatabaseName } from '../../../queries/database.js';
import { doesConfigsTableExist } from '../../../queries/logto-config.js';
import { consoleLog, oraPromise } from '../../../utils.js';
import { getLatestAlterationTimestamp } from '../alteration/index.js';
import { getAlterationDirectory } from '../alteration/utils.js';

import { wrapCreateRolePermissionError } from './error.js';
import {
  disableAdminPwnedPasswordCheckDescription,
  managementApiCredentialsFileDescription,
} from './options.js';
import { createTables, seedCloud, seedTables, seedTest } from './tables.js';

type SeedByPoolOptions = {
  cloud?: boolean;
  test?: boolean;
  encryptBaseRole?: boolean;
  disablePwnedPasswordCheck?: boolean;
  managementApiCredentialsFile?: string;
};

export const seedByPool = async (
  pool: DatabasePool,
  {
    cloud = false,
    test = false,
    encryptBaseRole = false,
    disablePwnedPasswordCheck = false,
    managementApiCredentialsFile,
  }: SeedByPoolOptions = {}
) => {
  // Roles left behind by an old installation are a cluster-level precondition, so fail here before
  // opening the transaction.
  const database = await getDatabaseName(pool, true);
  await assertNoExistingTenantRoles(pool, database);

  const credentialsFile =
    managementApiCredentialsFile === undefined
      ? undefined
      : await open(managementApiCredentialsFile, 'wx', 0o600);

  try {
    await pool.transaction(async (connection) => {
      // Check alteration scripts available in order to insert correct timestamp
      const latestTimestamp = await getLatestAlterationTimestamp();

      if (latestTimestamp < 1) {
        throw new Error(
          `No alteration script found when seeding the database.\n` +
            `Please check \`${getAlterationDirectory()}\` to see if there are alteration scripts available.\n`
        );
      }

      const tableInfo = await oraPromise(createTables(connection, encryptBaseRole), {
        text: 'Create tables',
      });

      if (tableInfo.password.length > 0) {
        consoleLog.info('base role password:', tableInfo.password);
      }

      const credentials = await seedTables(connection, latestTimestamp, cloud, {
        disablePwnedPasswordCheck,
        managementApi: credentialsFile !== undefined,
      });

      if (cloud) {
        await seedCloud(connection);
      }

      if (test) {
        await seedTest(connection);
      }

      if (credentialsFile && credentials) {
        await credentialsFile.writeFile(JSON.stringify(credentials) + '\n');
        await credentialsFile.sync();
        await credentialsFile.close();
      }
    });
  } catch (error: unknown) {
    if (credentialsFile && managementApiCredentialsFile !== undefined) {
      await credentialsFile.close();
      await rm(managementApiCredentialsFile, { force: true });
    }
    throw wrapCreateRolePermissionError(error, database);
  } finally {
    await credentialsFile?.close();
  }

  if (managementApiCredentialsFile !== undefined) {
    consoleLog.info(`Saved Management API credentials to ${managementApiCredentialsFile}`);
  }
};

const seedLegacyTestData = async (pool: DatabasePool) => {
  return pool.transaction(async (connection) => {
    await seedTest(connection, true);
  });
};

const seed: CommandModule<
  Record<string, unknown>,
  {
    swe?: boolean;
    cloud?: boolean;
    test?: boolean;
    'legacy-test-data'?: boolean;
    'encrypt-base-role'?: boolean;
    dapc?: boolean;
    'management-api-credentials-file'?: string;
  }
> = {
  command: 'seed [type]',
  describe: 'Create database then seed tables and data',
  builder: (yargs) =>
    yargs
      .option('swe', {
        describe: 'Skip the seeding process when Logto configs table exists',
        alias: 'skip-when-exists',
        type: 'boolean',
      })
      .option('cloud', {
        describe: 'Seed additional cloud data',
        type: 'boolean',
      })
      .option('test', {
        describe: 'Seed additional test data',
        type: 'boolean',
      })
      .option('legacy-test-data', {
        describe:
          'Seed test data only for legacy Logto versions (<=1.12.0), this option conflicts with others',
        type: 'boolean',
      })
      .option('encrypt-base-role', {
        describe: 'Seed base role with password',
        type: 'boolean',
      })
      .option('dapc', {
        describe: disableAdminPwnedPasswordCheckDescription,
        alias: 'disable-admin-pwned-password-check',
        type: 'boolean',
      })
      .option('management-api-credentials-file', {
        describe: managementApiCredentialsFileDescription,
        type: 'string',
        requiresArg: true,
        conflicts: ['cloud', 'test', 'legacy-test-data'],
      }),
  handler: async ({
    swe,
    cloud,
    test,
    legacyTestData,
    encryptBaseRole,
    dapc,
    managementApiCredentialsFile,
  }) => {
    const pool = await createPoolAndDatabaseIfNeeded();

    if (legacyTestData) {
      // eslint-disable-next-line @typescript-eslint/prefer-nullish-coalescing
      if (swe || cloud || test) {
        throw new Error(
          'The `legacy-test-data` option conflicts with other options, please use it alone.'
        );
      }

      await seedLegacyTestData(pool);
      await pool.end();
      return;
    }

    if (swe && (await doesConfigsTableExist(pool))) {
      consoleLog.info('Seeding skipped');
      await pool.end();

      return;
    }

    try {
      await seedByPool(pool, {
        cloud,
        test,
        encryptBaseRole,
        disablePwnedPasswordCheck: dapc,
        managementApiCredentialsFile,
      });
    } catch (error: unknown) {
      consoleLog.error(error);
      consoleLog.error(
        'Error ocurred during seeding your database.\n\n' +
          '  Nothing has changed since the seeding process was in a transaction.\n' +
          '  Try to fix the error and seed again.'
      );
      throw error;
    } finally {
      await pool.end();
    }
  },
};

export default seed;

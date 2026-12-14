import chalk from 'chalk';
import type { CommandModule } from 'yargs';

import { getDatabaseUrlFromConfig } from '../../database.js';
import { consoleLog } from '../../utils.js';
import {
  disableAdminPwnedPasswordCheckDescription,
  managementApiCredentialsFileDescription,
} from '../database/seed/options.js';

import {
  validateNodeVersion,
  validateServerNodeVersion,
  inquireInstallPath,
  validateDatabase,
  downloadRelease,
  seedDatabase,
  createEnv,
  logFinale,
  decompress,
  isUrl,
} from './utils.js';

export type InstallArgs = {
  path?: string;
  skipSeed: boolean;
  cloud: boolean;
  downloadUrl?: string;
  disableAdminPwnedPasswordCheck?: boolean;
  managementApiCredentialsFile?: string;
};

const installLogto = async ({
  path,
  skipSeed,
  downloadUrl,
  cloud,
  disableAdminPwnedPasswordCheck,
  managementApiCredentialsFile,
}: InstallArgs) => {
  validateNodeVersion();

  // Get install location path
  const installPath = await inquireInstallPath(path);

  // Validate if user has a valid database
  await validateDatabase();

  // Download and decompress
  const tarPath =
    !downloadUrl || isUrl(downloadUrl) ? await downloadRelease(downloadUrl) : downloadUrl;
  await decompress(installPath, tarPath);

  // The CLI supports older Node.js versions for standalone commands, but the downloaded server
  // release may require a newer one.
  await validateServerNodeVersion(installPath);

  // Write .env first so credentials at the same path fail with EEXIST instead of being
  // overwritten after the seed transaction commits.
  await createEnv(installPath, await getDatabaseUrlFromConfig());

  // Seed database
  if (skipSeed) {
    consoleLog.info(
      `Skipped database seeding.\n\n' + '  You can use the ${chalk.green(
        'db seed'
      )} command to seed database when ready.\n`
    );
  } else {
    await seedDatabase(installPath, {
      cloud,
      disablePwnedPasswordCheck: disableAdminPwnedPasswordCheck,
      managementApiCredentialsFile,
    });
  }

  // Finale
  logFinale(installPath);
};

const install: CommandModule<
  unknown,
  {
    p?: string;
    ss: boolean;
    cloud: boolean;
    du?: string;
    dapc?: boolean;
    'management-api-credentials-file'?: string;
  }
> = {
  command: ['init', 'i', 'install'],
  describe: 'Download and run the latest Logto release',
  builder: (yargs) =>
    yargs
      .options({
        p: {
          alias: 'path',
          describe: 'Path of Logto, must be a non-existing path',
          type: 'string',
        },
        ss: {
          alias: 'skip-seed',
          describe: 'Skip Logto database seeding',
          type: 'boolean',
          default: false,
        },
        cloud: {
          describe: 'Init Logto for cloud',
          type: 'boolean',
          hidden: true,
          default: false,
        },
        du: {
          alias: 'download-url',
          describe: 'URL for downloading Logto, can be a local path to tar.',
          type: 'string',
          hidden: true,
        },
        dapc: {
          describe: disableAdminPwnedPasswordCheckDescription,
          alias: 'disable-admin-pwned-password-check',
          type: 'boolean',
          default: false,
        },
        'management-api-credentials-file': {
          describe: managementApiCredentialsFileDescription,
          type: 'string',
          requiresArg: true,
        },
      })
      .check((args) => {
        if (args['management-api-credentials-file'] !== undefined && (args.cloud || args.ss)) {
          throw new Error(
            'Management API bootstrapping cannot be combined with --cloud or --skip-seed.'
          );
        }
        return true;
      }),
  handler: async ({ p, ss, cloud, du, dapc, managementApiCredentialsFile }) => {
    await installLogto({
      path: p,
      skipSeed: ss,
      cloud,
      downloadUrl: du,
      disableAdminPwnedPasswordCheck: dapc,
      managementApiCredentialsFile,
    });
  },
};

export default install;

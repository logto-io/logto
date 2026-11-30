import { ConsoleLog } from '@logto/shared';
import chalk from 'chalk';

/**
 * The console log for build-integrity verification messages, printed under its own prefix so
 * operators can distinguish build-manifest warnings from license or general dev logs.
 */
export const buildIntegrityConsoleLog: ConsoleLog = new ConsoleLog(
  chalk.magenta('build-integrity')
);

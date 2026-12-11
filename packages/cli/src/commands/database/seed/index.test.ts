import { access, mkdir, mkdtemp, readFile, rm, stat, symlink, writeFile } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';

import { createMockPool, createMockQueryResult } from '@silverhand/slonik';
import { create } from 'tar';
import { afterEach, beforeEach, describe, expect, it, onTestFinished, vi } from 'vitest';
import yargs from 'yargs';

import { createPoolAndDatabaseIfNeeded } from '../../../database.js';
import { doesConfigsTableExist } from '../../../queries/logto-config.js';
import { consoleLog } from '../../../utils.js';
import install from '../../install/index.js';

import seed, { seedByPool } from './index.js';
import { seedTables } from './tables.js';

vi.mock('../../../database.js', () => ({
  createPoolAndDatabaseIfNeeded: vi.fn(),
  getDatabaseUrlFromConfig: async () => 'postgresql://localhost/bootstrap_test',
}));
vi.mock('../../../queries/database.js', () => ({
  getDatabaseName: async () => 'bootstrap_test',
  assertNoExistingTenantRoles: vi.fn(),
}));
vi.mock('../../../queries/logto-config.js', () => ({ doesConfigsTableExist: vi.fn() }));
vi.mock('../alteration/index.js', () => ({ getLatestAlterationTimestamp: async () => 1 }));
vi.mock('./tables.js', () => ({
  createTables: async () => ({ password: '' }),
  seedTables: vi.fn(),
  seedCloud: vi.fn(),
  seedTest: vi.fn(),
}));

const credentials = { appId: 'bootstrap-app', appSecret: 'bootstrap-secret' };
const createOutputPath = async () => {
  const directory = await mkdtemp(path.join(os.tmpdir(), 'logto-bootstrap-'));
  onTestFinished(async () => {
    await rm(directory, { recursive: true, force: true });
  });
  return path.join(directory, 'credentials.json');
};
const createPool = () => ({
  ...createMockPool({ query: async () => createMockQueryResult([]) }),
  end: vi.fn(),
});
const parseInstall = async (flags: string[]) =>
  yargs()
    .command({ ...install, handler: vi.fn() })
    .exitProcess(false)
    .parseAsync(['init', '--management-api-credentials-file', 'credentials.json', ...flags]);

beforeEach(() => {
  vi.mocked(seedTables).mockResolvedValue(credentials);
});

afterEach(() => {
  vi.unstubAllEnvs();
  vi.resetAllMocks();
  vi.restoreAllMocks();
});

describe('OSS Management API bootstrapping', () => {
  it.each([undefined, '0'])(
    'writes owner-only credentials without dev features (DEV_FEATURES_ENABLED: %s)',
    async (value) => {
      vi.stubEnv('DEV_FEATURES_ENABLED', value);
      const output = await createOutputPath();
      await seedByPool(createPool(), { managementApiCredentialsFile: output });

      expect(JSON.parse(await readFile(output, 'utf8'))).toEqual(credentials);
      const { mode } = await stat(output);
      expect(mode % 0o1000).toBe(0o600);
    }
  );

  it.each([false, true])('never overwrites an existing file (symlink: %s)', async (isSymlink) => {
    const output = await createOutputPath();
    const target = `${output}.original`;
    await writeFile(target, 'keep existing credentials');
    await (isSymlink ? symlink(target, output) : writeFile(output, 'keep existing credentials'));

    await expect(
      seedByPool(createPool(), { managementApiCredentialsFile: output })
    ).rejects.toMatchObject({ code: 'EEXIST' });
    expect(await readFile(output, 'utf8')).toBe('keep existing credentials');
    expect(await readFile(target, 'utf8')).toBe('keep existing credentials');
  });

  it('removes the reserved output file when seeding fails', async () => {
    const output = await createOutputPath();
    vi.mocked(seedTables).mockRejectedValueOnce(new Error('Seed failed'));

    await expect(
      seedByPool(createPool(), { managementApiCredentialsFile: output })
    ).rejects.toThrow('Seed failed');
    await expect(access(output)).rejects.toMatchObject({ code: 'ENOENT' });
  });

  it.each([{ cloud: true }, { test: true }])('rejects non-OSS seeding: %j', async (options) => {
    const output = await createOutputPath();
    await expect(
      seedByPool(createPool(), { ...options, managementApiCredentialsFile: output })
    ).rejects.toThrow('only supported for new OSS installations');
    await expect(access(output)).rejects.toMatchObject({ code: 'ENOENT' });
  });

  it('leaves credentials untouched when the CLI skips an existing database', async () => {
    const output = await createOutputPath();
    await writeFile(output, 'keep existing credentials');
    vi.mocked(createPoolAndDatabaseIfNeeded).mockResolvedValueOnce(createPool());
    vi.mocked(doesConfigsTableExist).mockResolvedValueOnce(true);

    await yargs()
      .command(seed)
      .exitProcess(false)
      .parseAsync(['seed', '--skip-when-exists', '--management-api-credentials-file', output]);

    expect(await readFile(output, 'utf8')).toBe('keep existing credentials');
  });

  it('rejects init credentials at the installation .env path and cleans up', async () => {
    const directory = path.dirname(await createOutputPath());
    const installPath = path.join(directory, 'installed');
    const archive = path.join(directory, 'release.tar.gz');
    await mkdir(path.join(directory, 'release'));
    await writeFile(path.join(directory, 'release/package.json'), '{}');
    await create({ cwd: directory, file: archive, gzip: true }, ['release']);
    vi.mocked(createPoolAndDatabaseIfNeeded).mockResolvedValueOnce(createPool());
    vi.spyOn(consoleLog, 'fatal').mockImplementation((error) => {
      throw new Error(String(error));
    });

    await expect(
      yargs()
        .command(install)
        .exitProcess(false)
        .parseAsync([
          'init',
          '--path',
          installPath,
          '--download-url',
          archive,
          '--management-api-credentials-file',
          path.join(installPath, '.env'),
        ])
    ).rejects.toThrow('Error occurred during seeding');
    await expect(access(installPath)).rejects.toMatchObject({ code: 'ENOENT' });
  });

  it('accepts the init option with default flags and rejects incompatible flags', async () => {
    await expect(parseInstall([])).resolves.toMatchObject({
      managementApiCredentialsFile: 'credentials.json',
    });
    await expect(parseInstall(['--skip-seed'])).rejects.toThrow('cannot be combined');
    await expect(parseInstall(['--cloud'])).rejects.toThrow('cannot be combined');
  });
});

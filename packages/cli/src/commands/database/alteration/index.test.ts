import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';

import { createMockPool, createMockQueryResult } from '@silverhand/slonik';
import Sinon from 'sinon';
import { vi, expect, afterAll, beforeEach, describe, it } from 'vitest';

const mockQuery = vi.fn(async (_sql: string, _values: readonly unknown[]) =>
  createMockQueryResult([])
);
const pool = createMockPool({
  query: mockQuery,
});

const defaultFiles = Object.freeze([
  { filename: '1.0.0-1663923770-a.js', path: '/alterations-js/1.0.0-1663923770-a.js' },
  { filename: '1.0.0-1663923771-b.js', path: '/alterations-js/1.0.0-1663923771-b.js' },
  { filename: '1.0.0-1663923772-c.js', path: '/alterations-js/1.0.0-1663923772-c.js' },
]);

const getAlterationFiles = vi.fn(async () => [...defaultFiles]);

vi.mock('./utils.js', async (importOriginal) => ({
  // eslint-disable-next-line @typescript-eslint/ban-types
  ...(await importOriginal<object>()),
  getAlterationFiles,
}));

const getCurrentDatabaseAlterationTimestamp = vi.fn();
const updateDatabaseTimestamp = vi.fn();
const isTty = vi.fn(() => false);
const prompt = vi.fn();

vi.doMock('../../../queries/system.js', async (importOriginal) => ({
  // eslint-disable-next-line @typescript-eslint/ban-types
  ...(await importOriginal<object>()),
  getCurrentDatabaseAlterationTimestamp,
  updateDatabaseTimestamp,
}));

vi.doMock('../../../utils.js', async (importOriginal) => ({
  // eslint-disable-next-line @typescript-eslint/ban-types
  ...(await importOriginal<object>()),
  isTty,
}));

vi.doMock('inquirer', () => ({
  default: { prompt },
}));

const { chooseAlterationsByVersion } = await import('./version.js');
const { deployAlterations, getAvailableAlterations } = await import('./index.js');

describe('getAvailableAlterations()', () => {
  it('returns all files if database timestamp is 0', async () => {
    getCurrentDatabaseAlterationTimestamp.mockResolvedValue(0);

    await expect(getAvailableAlterations(pool)).resolves.toEqual(defaultFiles);
  });

  it('returns files whose timestamp is greater then database timestamp', async () => {
    getCurrentDatabaseAlterationTimestamp.mockResolvedValue(1_663_923_770);

    await expect(getAvailableAlterations(pool)).resolves.toEqual([
      defaultFiles[1],
      defaultFiles[2],
    ]);
  });
});

describe('chooseAlterationsByVersion()', () => {
  const files = Object.freeze(
    [
      '1.0.0_beta.9-1663923770-a.js',
      '1.0.0_beta.9-1663923771-b.js',
      '1.0.0_beta.10-1663923772-c.js',
      '1.0.0_beta.11-1663923773-c.js',
      '1.0.0_beta.11-1663923774-c.js',
      '1.0.0-1663923775-c.js',
      '1.0.0-1663923776-c.js',
      '1.0.1-1663923777-c.js',
      '1.2.0-1663923778-c.js',
      'next-1663923778-c.js',
      'next-1663923779-c.js',
      'next-1663923780-c.js',
      'next1-1663923781-c.js',
    ].map((filename) => ({ filename, path: '/alterations/' + filename }))
  );
  const stub = Sinon.stub(global, 'process').value({ stdin: { isTTY: false } });

  afterAll(() => {
    stub.restore();
  });

  it('chooses nothing when input version is invalid', async () => {
    await expect(chooseAlterationsByVersion(files, 'next1')).rejects.toThrow(
      new TypeError('Invalid Version: next1')
    );
    await expect(chooseAlterationsByVersion([], 'ok')).rejects.toThrow(
      new TypeError('Invalid Version: ok')
    );
  });

  it('chooses correct alteration files', async () => {
    await Promise.all([
      expect(chooseAlterationsByVersion([], 'v1.0.0')).resolves.toEqual([]),
      expect(chooseAlterationsByVersion(files, 'v1.0.0')).resolves.toEqual(files.slice(0, 7)),
      expect(chooseAlterationsByVersion(files, 'v1.0.0-beta.10')).resolves.toEqual(
        files.slice(0, 3)
      ),
      expect(chooseAlterationsByVersion(files, 'v1.1.0')).resolves.toEqual(files.slice(0, 8)),
      expect(chooseAlterationsByVersion(files, 'v1.2.0')).resolves.toEqual(files.slice(0, 9)),
      expect(chooseAlterationsByVersion(files, 'next')).resolves.toEqual(files.slice(0, 12)),
    ]);
  });
});

describe('deployAlterations()', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    isTty.mockReturnValue(false);
    getAlterationFiles.mockResolvedValue([...defaultFiles]);
    getCurrentDatabaseAlterationTimestamp.mockResolvedValue(1_663_923_772);
  });

  it('acquires the transaction-scoped PostgreSQL advisory lock with retries disabled', async () => {
    const transactionSpy = vi.spyOn(pool, 'transaction');

    try {
      await expect(deployAlterations(pool, 'latest')).resolves.toBe(0);

      expect(transactionSpy).toHaveBeenCalledWith(expect.any(Function), 0);
      const lockCall = mockQuery.mock.calls.find(([querySql]) =>
        querySql.includes('pg_advisory_xact_lock(hashtextextended(')
      );
      expect(lockCall?.[1]).toEqual(['logto:database-alteration']);
    } finally {
      transactionSpy.mockRestore();
    }
  });

  it('returns early without locking during interactive TTY runs when no alterations are pending', async () => {
    isTty.mockReturnValue(true);

    await expect(deployAlterations(pool)).resolves.toBe(0);
    expect(prompt).not.toHaveBeenCalled();
    expect(mockQuery).not.toHaveBeenCalled();
  });

  it('resolves interactive TTY target before taking the lock and then deploys under the lock', async () => {
    const temporaryDirectory = await fs.mkdtemp(path.join(os.tmpdir(), 'logto-alt-tty-'));

    try {
      const scriptPath = path.join(temporaryDirectory, '1.0.0-1663923775-tty.mjs');
      await fs.writeFile(
        scriptPath,
        'export default { up: async () => {}, down: async () => {} };\n'
      );
      getAlterationFiles.mockResolvedValue([
        { filename: '1.0.0-1663923775-tty.js', path: scriptPath },
      ]);
      isTty.mockReturnValue(true);
      prompt.mockImplementationOnce(async () => {
        // Prompt must run before the advisory lock transaction is opened.
        expect(mockQuery).not.toHaveBeenCalled();

        return { version: { version: '1.0.0' } };
      });

      await expect(deployAlterations(pool)).resolves.toBe(1);
      expect(prompt).toHaveBeenCalledTimes(1);
      expect(
        mockQuery.mock.calls.some(([querySql]) =>
          querySql.includes('pg_advisory_xact_lock(hashtextextended(')
        )
      ).toBe(true);
      expect(updateDatabaseTimestamp).toHaveBeenCalledWith(expect.anything(), 1_663_923_775);
    } finally {
      await fs.rm(temporaryDirectory, { recursive: true, force: true });
    }
  });

  it('deploys pending alterations in order and updates database timestamp', async () => {
    const temporaryDirectory = await fs.mkdtemp(path.join(os.tmpdir(), 'logto-alt-test-'));

    try {
      const scriptPath = path.join(temporaryDirectory, '1.0.0-1663923775-ok.mjs');
      await fs.writeFile(
        scriptPath,
        'export default { up: async () => {}, down: async () => {} };\n'
      );
      getAlterationFiles.mockResolvedValueOnce([
        { filename: '1.0.0-1663923775-ok.js', path: scriptPath },
      ]);

      await expect(deployAlterations(pool, 'latest')).resolves.toBe(1);
      expect(updateDatabaseTimestamp).toHaveBeenCalledWith(expect.anything(), 1_663_923_775);
      expect(
        mockQuery.mock.calls.some(([querySql]) =>
          querySql.includes('pg_advisory_xact_lock(hashtextextended(')
        )
      ).toBe(true);
    } finally {
      await fs.rm(temporaryDirectory, { recursive: true, force: true });
    }
  });

  it('surfaces non-transactional warning and rolls back lock transaction when alteration fails', async () => {
    const temporaryDirectory = await fs.mkdtemp(path.join(os.tmpdir(), 'logto-alt-fail-'));

    try {
      const scriptPath = path.join(temporaryDirectory, '1.0.0-1663923776-fail.mjs');
      await fs.writeFile(
        scriptPath,
        'export default { beforeUp: async () => {}, up: async () => { throw new Error("boom"); }, down: async () => {} };\n'
      );
      getAlterationFiles.mockResolvedValueOnce([
        { filename: '1.0.0-1663923776-fail.js', path: scriptPath },
      ]);

      await expect(deployAlterations(pool, 'latest')).rejects.toThrow(
        'Non-transactional steps (`beforeUp`/`beforeDown`) may have been applied'
      );
      expect(updateDatabaseTimestamp).not.toHaveBeenCalled();
      expect(
        mockQuery.mock.calls.some(([querySql]) =>
          querySql.includes('pg_advisory_xact_lock(hashtextextended(')
        )
      ).toBe(true);
    } finally {
      await fs.rm(temporaryDirectory, { recursive: true, force: true });
    }
  });

  it('propagates errors occurring inside the lock transaction', async () => {
    getCurrentDatabaseAlterationTimestamp.mockRejectedValueOnce(new Error('db failure'));

    await expect(deployAlterations(pool, 'latest')).rejects.toThrow('db failure');

    expect(
      mockQuery.mock.calls.some(([querySql]) =>
        querySql.includes('pg_advisory_xact_lock(hashtextextended(')
      )
    ).toBe(true);
  });
});

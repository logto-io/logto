import { createHash, generateKeyPairSync, sign as cryptoSign, type KeyObject } from 'node:crypto';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';

import { BuildIntegrityStatus } from '@logto/schemas';

import { manifestFileName, manifestSignatureFileName, verifyBuildIntegrity } from './verify.js';

const createTestKeys = () => generateKeyPairSync('ec', { namedCurve: 'P-256' });

const sha256Hex = (content: string) => createHash('sha256').update(content).digest('hex');

const signManifest = async ({
  rootDirectory,
  privateKey,
  manifestOverride,
}: {
  rootDirectory: string;
  privateKey: KeyObject;
  manifestOverride?: Record<string, unknown>;
}) => {
  const manifest = manifestOverride ?? {
    formatVersion: 1,
    logtoVersion: '1.46.0',
    roots: ['packages/core/build', 'packages/console/dist'],
    files: {
      'packages/console/dist/index.html': sha256Hex('<html></html>'),
      'packages/core/build/index.js': sha256Hex('console.log("core");'),
    },
  };
  const manifestText = `${JSON.stringify(manifest, null, 2)}\n`;
  const signature = cryptoSign('sha256', Buffer.from(manifestText, 'utf8'), {
    key: privateKey,
    dsaEncoding: 'ieee-p1363',
  }).toString('base64url');

  await Promise.all([
    fs.writeFile(path.join(rootDirectory, manifestFileName), manifestText, 'utf8'),
    fs.writeFile(path.join(rootDirectory, manifestSignatureFileName), `${signature}\n`, 'utf8'),
  ]);
};

const withTemporaryDeployment = async (run: (rootDirectory: string) => Promise<void>) => {
  const rootDirectory = await fs.mkdtemp(path.join(os.tmpdir(), 'logto-core-build-integrity-'));
  await Promise.all([
    fs.mkdir(path.join(rootDirectory, 'packages/core/build'), { recursive: true }),
    fs.mkdir(path.join(rootDirectory, 'packages/console/dist'), { recursive: true }),
  ]);
  await Promise.all([
    fs.writeFile(path.join(rootDirectory, 'packages/core/build/index.js'), 'console.log("core");'),
    fs.writeFile(path.join(rootDirectory, 'packages/console/dist/index.html'), '<html></html>'),
  ]);

  try {
    await run(rootDirectory);
  } finally {
    await fs.rm(rootDirectory, { recursive: true, force: true });
  }
};

describe('verifyBuildIntegrity()', () => {
  const { privateKey, publicKey } = createTestKeys();

  it('returns official when signature and covered files match', async () => {
    await withTemporaryDeployment(async (rootDirectory) => {
      await signManifest({ rootDirectory, privateKey });

      await expect(
        verifyBuildIntegrity({ rootDirectory, publicKey, expectedVersion: '1.46.0' })
      ).resolves.toBe(BuildIntegrityStatus.Official);
    });
  });

  it('ignores extra files outside covered roots', async () => {
    await withTemporaryDeployment(async (rootDirectory) => {
      await signManifest({ rootDirectory, privateKey });
      await fs.mkdir(path.join(rootDirectory, 'packages/core/connectors/custom'), {
        recursive: true,
      });
      await fs.writeFile(
        path.join(rootDirectory, 'packages/core/connectors/custom/index.js'),
        'custom'
      );
      await fs.writeFile(path.join(rootDirectory, '.env'), 'PORT=3001');

      await expect(
        verifyBuildIntegrity({ rootDirectory, publicKey, expectedVersion: '1.46.0' })
      ).resolves.toBe(BuildIntegrityStatus.Official);
    });
  });

  it('returns modified when a covered file changes', async () => {
    await withTemporaryDeployment(async (rootDirectory) => {
      await signManifest({ rootDirectory, privateKey });
      await fs.writeFile(path.join(rootDirectory, 'packages/core/build/index.js'), 'tampered');

      await expect(
        verifyBuildIntegrity({ rootDirectory, publicKey, expectedVersion: '1.46.0' })
      ).resolves.toBe(BuildIntegrityStatus.Modified);
    });
  });

  it('returns modified when a covered file is deleted', async () => {
    await withTemporaryDeployment(async (rootDirectory) => {
      await signManifest({ rootDirectory, privateKey });
      await fs.rm(path.join(rootDirectory, 'packages/console/dist/index.html'));

      await expect(
        verifyBuildIntegrity({ rootDirectory, publicKey, expectedVersion: '1.46.0' })
      ).resolves.toBe(BuildIntegrityStatus.Modified);
    });
  });

  it('returns modified when an extra file is added inside a covered root', async () => {
    await withTemporaryDeployment(async (rootDirectory) => {
      await signManifest({ rootDirectory, privateKey });
      await fs.writeFile(path.join(rootDirectory, 'packages/console/dist/extra.js'), 'extra');

      await expect(
        verifyBuildIntegrity({ rootDirectory, publicKey, expectedVersion: '1.46.0' })
      ).resolves.toBe(BuildIntegrityStatus.Modified);
    });
  });

  it('returns unofficial when manifest or signature is missing', async () => {
    await withTemporaryDeployment(async (rootDirectory) => {
      await expect(
        verifyBuildIntegrity({ rootDirectory, publicKey, expectedVersion: '1.46.0' })
      ).resolves.toBe(BuildIntegrityStatus.Unofficial);
    });
  });

  it('returns unofficial when signature is invalid or from another key', async () => {
    await withTemporaryDeployment(async (rootDirectory) => {
      const otherKeys = createTestKeys();
      await signManifest({ rootDirectory, privateKey: otherKeys.privateKey });

      await expect(
        verifyBuildIntegrity({ rootDirectory, publicKey, expectedVersion: '1.46.0' })
      ).resolves.toBe(BuildIntegrityStatus.Unofficial);

      await signManifest({ rootDirectory, privateKey });
      await fs.writeFile(path.join(rootDirectory, manifestSignatureFileName), 'invalid-signature');

      await expect(
        verifyBuildIntegrity({ rootDirectory, publicKey, expectedVersion: '1.46.0' })
      ).resolves.toBe(BuildIntegrityStatus.Unofficial);
    });
  });

  it('returns unofficial on version mismatch or path traversal in manifest', async () => {
    await withTemporaryDeployment(async (rootDirectory) => {
      await signManifest({ rootDirectory, privateKey });

      await expect(
        verifyBuildIntegrity({ rootDirectory, publicKey, expectedVersion: '1.46.1' })
      ).resolves.toBe(BuildIntegrityStatus.Unofficial);

      await signManifest({
        rootDirectory,
        privateKey,
        manifestOverride: {
          formatVersion: 1,
          logtoVersion: '1.46.0',
          roots: ['packages/core/build', '../outside'],
          files: {
            'packages/core/build/index.js': sha256Hex('console.log("core");'),
          },
        },
      });

      await expect(
        verifyBuildIntegrity({ rootDirectory, publicKey, expectedVersion: '1.46.0' })
      ).resolves.toBe(BuildIntegrityStatus.Unofficial);
    });
  });
});

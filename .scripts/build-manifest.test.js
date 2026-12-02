import assert from 'node:assert';
import { execFileSync, spawnSync } from 'node:child_process';
import { generateKeyPairSync } from 'node:crypto';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import {
  buildManifestRoots,
  derivePublicKeyJwk,
  manifestFileName,
  manifestSignatureFileName,
  signBuildManifest,
  trustedPublicKeyPath,
  verifyBuildManifest,
} from './build-manifest.js';

const runTest = async (name, fn) => {
  try {
    await fn();
    console.log(name);
  } catch (error) {
    console.error(`${name}: ${error instanceof Error ? error.stack : String(error)}`);
    process.exit(1);
  }
};

const createTestKeyPair = () => {
  const { privateKey, publicKey } = generateKeyPairSync('ec', { namedCurve: 'P-256' });
  const privatePem = privateKey.export({ type: 'pkcs8', format: 'pem' });
  const privateJwk = JSON.stringify(privateKey.export({ format: 'jwk' }));
  const { kty, crv, x, y } = publicKey.export({ format: 'jwk' });
  const publicJwk = JSON.stringify({ kty, crv, x, y });

  return { privatePem, privateJwk, publicJwk };
};

const createFakeReleaseTree = async (version = '1.46.0') => {
  const rootDir = await fs.mkdtemp(path.join(os.tmpdir(), 'logto-build-manifest-'));

  await fs.mkdir(path.join(rootDir, 'packages/core'), { recursive: true });
  await fs.writeFile(
    path.join(rootDir, 'packages/core/package.json'),
    JSON.stringify({ name: '@logto/core', version })
  );

  for (const relativeRoot of buildManifestRoots) {
    const dir = path.join(rootDir, relativeRoot);
    await fs.mkdir(dir, { recursive: true });
    await fs.writeFile(path.join(dir, 'index.js'), `export const root = '${relativeRoot}';\n`);
  }

  return rootDir;
};

const withTempTree = async (fn, version) => {
  const rootDir = await createFakeReleaseTree(version);
  try {
    await fn(rootDir);
  } finally {
    await fs.rm(rootDir, { recursive: true, force: true });
  }
};

const keys = createTestKeyPair();

await runTest('derivePublicKeyJwk extracts compact ES256 public JWK from PEM and JWK', () => {
  assert.strictEqual(derivePublicKeyJwk(keys.privatePem), keys.publicJwk);
  assert.strictEqual(derivePublicKeyJwk(keys.privateJwk), keys.publicJwk);
});

await runTest('signBuildManifest + verifyBuildManifest returns official for PEM and JWK', async () => {
  await withTempTree(async (rootDir) => {
    const signed = await signBuildManifest({ rootDir, privateKeyRaw: keys.privatePem });
    assert.strictEqual(signed.logtoVersion, '1.46.0');
    assert.strictEqual(signed.fileCount, buildManifestRoots.length);

    const verified = await verifyBuildManifest({ rootDir, publicKeyRaw: keys.publicJwk });
    assert.deepStrictEqual(verified, { status: 'official' });
  });

  await withTempTree(async (rootDir) => {
    await signBuildManifest({ rootDir, privateKeyRaw: keys.privateJwk });
    const verified = await verifyBuildManifest({ rootDir, publicKeyRaw: keys.publicJwk });
    assert.deepStrictEqual(verified, { status: 'official' });
  });
});

await runTest('verifyBuildManifest returns modified when a covered file changes', async () => {
  await withTempTree(async (rootDir) => {
    await signBuildManifest({ rootDir, privateKeyRaw: keys.privatePem });
    await fs.writeFile(path.join(rootDir, 'packages/core/build/index.js'), 'tampered();\n');

    const verified = await verifyBuildManifest({ rootDir, publicKeyRaw: keys.publicJwk });
    assert.strictEqual(verified.status, 'modified');
  });
});

await runTest('verifyBuildManifest returns modified when a covered file is deleted', async () => {
  await withTempTree(async (rootDir) => {
    await signBuildManifest({ rootDir, privateKeyRaw: keys.privatePem });
    await fs.rm(path.join(rootDir, 'packages/console/dist/index.js'));

    const verified = await verifyBuildManifest({ rootDir, publicKeyRaw: keys.publicJwk });
    assert.strictEqual(verified.status, 'modified');
  });
});

await runTest('verifyBuildManifest returns modified when an extra file is added under a root', async () => {
  await withTempTree(async (rootDir) => {
    await signBuildManifest({ rootDir, privateKeyRaw: keys.privatePem });
    await fs.writeFile(path.join(rootDir, 'packages/experience/dist/extra.js'), 'extra();\n');

    const verified = await verifyBuildManifest({ rootDir, publicKeyRaw: keys.publicJwk });
    assert.strictEqual(verified.status, 'modified');
  });
});

await runTest('verifyBuildManifest ignores files outside covered roots', async () => {
  await withTempTree(async (rootDir) => {
    await signBuildManifest({ rootDir, privateKeyRaw: keys.privatePem });
    await fs.writeFile(path.join(rootDir, '.env'), 'PORT=3001\n');
    await fs.mkdir(path.join(rootDir, 'packages/core/connectors/custom'), { recursive: true });
    await fs.writeFile(path.join(rootDir, 'packages/core/connectors/custom/index.js'), 'export {};\n');

    const verified = await verifyBuildManifest({ rootDir, publicKeyRaw: keys.publicJwk });
    assert.deepStrictEqual(verified, { status: 'official' });
  });
});

await runTest('verifyBuildManifest returns unofficial when manifest or signature is missing or invalid', async () => {
  await withTempTree(async (rootDir) => {
    const missing = await verifyBuildManifest({ rootDir, publicKeyRaw: keys.publicJwk });
    assert.strictEqual(missing.status, 'unofficial');

    await signBuildManifest({ rootDir, privateKeyRaw: keys.privatePem });

    const otherKeys = createTestKeyPair();
    const wrongKey = await verifyBuildManifest({ rootDir, publicKeyRaw: otherKeys.publicJwk });
    assert.strictEqual(wrongKey.status, 'unofficial');

    await fs.writeFile(path.join(rootDir, manifestSignatureFileName), 'not-a-valid-signature\n');
    const badSig = await verifyBuildManifest({ rootDir, publicKeyRaw: keys.publicJwk });
    assert.strictEqual(badSig.status, 'unofficial');

    await fs.rm(path.join(rootDir, manifestFileName));
    const missingManifest = await verifyBuildManifest({ rootDir, publicKeyRaw: keys.publicJwk });
    assert.strictEqual(missingManifest.status, 'unofficial');
  });
});

await runTest('verifyBuildManifest returns unofficial when Core version mismatches manifest version', async () => {
  await withTempTree(async (rootDir) => {
    await signBuildManifest({ rootDir, privateKeyRaw: keys.privatePem });
    await fs.writeFile(
      path.join(rootDir, 'packages/core/package.json'),
      JSON.stringify({ name: '@logto/core', version: '1.46.1' })
    );

    const verified = await verifyBuildManifest({ rootDir, publicKeyRaw: keys.publicJwk });
    assert.strictEqual(verified.status, 'unofficial');
  });
});

await runTest('CLI verify rejects an unsigned build when invoked through a symlink', async () => {
  await withTempTree(async (rootDir) => {
    const scriptLink = path.join(rootDir, 'build-manifest.js');
    const publicKeyFile = path.join(rootDir, 'public-key.json');
    await fs.symlink(fileURLToPath(new URL('./build-manifest.js', import.meta.url)), scriptLink);
    await fs.writeFile(publicKeyFile, keys.publicJwk);

    const result = spawnSync(
      process.execPath,
      [scriptLink, 'verify', '--root', rootDir, '--public-key-file', publicKeyFile],
      { encoding: 'utf8' }
    );
    assert.strictEqual(result.status, 1);
    assert.match(result.stderr, /Build manifest or signature is missing/);
  });
});

await runTest('CLI sign skips cleanly with exit code 0 when secret is missing or empty', async () => {
  await withTempTree(async (rootDir) => {
    const scriptPath = path.resolve(path.dirname(fileURLToPath(import.meta.url)), 'build-manifest.js');
    const emptyKeyFile = path.join(rootDir, 'empty.key');
    await fs.writeFile(emptyKeyFile, '   \n');

    execFileSync('node', [scriptPath, 'sign', '--root', rootDir, '--key-file', emptyKeyFile], {
      stdio: 'pipe',
    });
    execFileSync(
      'node',
      [scriptPath, 'sign', '--root', rootDir, '--key-file', path.join(rootDir, 'missing.key')],
      { stdio: 'pipe' }
    );

    await assert.rejects(fs.access(path.join(rootDir, manifestFileName)));
  });
});

await runTest('CLI sign refuses a signing key that Core does not trust', async () => {
  await withTempTree(async (rootDir) => {
    const scriptPath = path.resolve(path.dirname(fileURLToPath(import.meta.url)), 'build-manifest.js');
    const keyFile = path.join(rootDir, 'signing.key');
    await fs.writeFile(keyFile, keys.privatePem);
    await fs.mkdir(path.dirname(path.join(rootDir, trustedPublicKeyPath)), { recursive: true });
    await fs.writeFile(path.join(rootDir, trustedPublicKeyPath), createTestKeyPair().publicJwk);

    assert.throws(
      () =>
        execFileSync('node', [scriptPath, 'sign', '--root', rootDir, '--key-file', keyFile], {
          stdio: 'pipe',
        }),
      /does not match the public key Core trusts/
    );
    await assert.rejects(fs.access(path.join(rootDir, manifestFileName)));

    await fs.writeFile(path.join(rootDir, trustedPublicKeyPath), keys.publicJwk);
    execFileSync('node', [scriptPath, 'sign', '--root', rootDir, '--key-file', keyFile], {
      stdio: 'pipe',
    });

    const verified = await verifyBuildManifest({ rootDir, publicKeyRaw: keys.publicJwk });
    assert.deepStrictEqual(verified, { status: 'official' });
  });
});

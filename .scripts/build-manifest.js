import {
  createHash,
  createPrivateKey,
  createPublicKey,
  sign as cryptoSign,
  verify as cryptoVerify,
} from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

export const manifestFileName = 'build-manifest.json';
export const manifestSignatureFileName = 'build-manifest.sig';
export const buildManifestFormatVersion = 1;

/**
 * Runtime build output directories covered by the official release manifest.
 * Excludes `packages/core/connectors`, `packages/connectors/*`, `packages/cli/alteration-scripts`,
 * `node_modules`, and runtime config files so operators can manage connectors or mount `.env`.
 */
export const buildManifestRoots = Object.freeze([
  'packages/account/dist',
  'packages/app-insights/lib',
  'packages/cli/lib',
  'packages/console/dist',
  'packages/core/build',
  'packages/demo-app/dist',
  'packages/device-demo-app/dist',
  'packages/experience/dist',
  'packages/job-queue/lib',
  'packages/phrases-experience/lib',
  'packages/phrases/lib',
  'packages/schemas/lib',
  'packages/shared/lib',
  'packages/toolkit/connector-kit/lib',
  'packages/toolkit/core-kit/lib',
  'packages/toolkit/language-kit/lib',
]);

const sha256Pattern = /^[0-9a-f]{64}$/;

const toPosixPath = (value) => value.split(path.sep).join('/');

const isSafeRelativePath = (value) => {
  if (typeof value !== 'string' || value.length === 0 || value.includes('\0')) {
    return false;
  }

  if (path.posix.isAbsolute(value) || path.win32.isAbsolute(value)) {
    return false;
  }

  const normalized = path.posix.normalize(value);
  return normalized === value && normalized !== '.' && !normalized.startsWith('..');
};

/**
 * Parse a private ES256 key from either PKCS#8 PEM or private JWK JSON.
 */
export const parsePrivateKey = (raw) => {
  const trimmed = raw.trim();

  if (trimmed.startsWith('{')) {
    return createPrivateKey({ key: JSON.parse(trimmed), format: 'jwk' });
  }

  return createPrivateKey(trimmed);
};

/**
 * Parse a public ES256 key from either public JWK JSON or SPKI PEM.
 */
export const parsePublicKey = (raw) => {
  const trimmed = raw.trim();

  if (trimmed.startsWith('{')) {
    const jwk = JSON.parse(trimmed);
    if (jwk?.kty !== 'EC' || jwk?.crv !== 'P-256' || typeof jwk?.x !== 'string' || typeof jwk?.y !== 'string') {
      throw new TypeError('Invalid build manifest public key: expected an ES256 public JWK.');
    }

    return createPublicKey({
      key: { kty: 'EC', crv: 'P-256', x: jwk.x, y: jwk.y },
      format: 'jwk',
    });
  }

  return createPublicKey(trimmed);
};

/**
 * Derive the compact ES256 public JWK JSON string from a private key PEM or JWK.
 */
export const derivePublicKeyJwk = (privateKeyRaw) => {
  const privateKey = parsePrivateKey(privateKeyRaw);
  const { kty, crv, x, y } = createPublicKey(privateKey).export({ format: 'jwk' });

  if (kty !== 'EC' || crv !== 'P-256' || typeof x !== 'string' || typeof y !== 'string') {
    throw new TypeError('Invalid build manifest private key: expected an ES256 (P-256) key.');
  }

  return JSON.stringify({ kty, crv, x, y });
};

/**
 * The public key Core trusts, relative to the repository root. Release signing and verification
 * both use it, so a signing key Core would reject fails the release instead of shipping.
 */
export const trustedPublicKeyPath = 'packages/core/src/build-integrity/public-key.json';

/**
 * @throws {Error} When `privateKeyRaw` is not the private half of `trustedPublicKeyRaw`.
 */
export const assertSigningKeyTrusted = (privateKeyRaw, trustedPublicKeyRaw) => {
  const { kty, crv, x, y } = parsePublicKey(trustedPublicKeyRaw).export({ format: 'jwk' });

  if (derivePublicKeyJwk(privateKeyRaw) !== JSON.stringify({ kty, crv, x, y })) {
    throw new Error(
      `Build manifest signing key does not match the public key Core trusts (${trustedPublicKeyPath}).`
    );
  }
};

const hashFile = async (filePath) => {
  const contents = await fs.readFile(filePath);
  return createHash('sha256').update(contents).digest('hex');
};

const walkDirectory = async (rootDir, relativeDir, output) => {
  const fullDir = path.join(rootDir, relativeDir);
  const entries = await fs.readdir(fullDir, { withFileTypes: true });
  entries.sort((left, right) => left.name.localeCompare(right.name));

  for (const entry of entries) {
    if (entry.isSymbolicLink()) {
      continue;
    }

    const relativeEntry = toPosixPath(path.posix.join(relativeDir, entry.name));

    if (entry.isDirectory()) {
      await walkDirectory(rootDir, relativeEntry, output);
    } else if (entry.isFile()) {
      output.push([relativeEntry, await hashFile(path.join(rootDir, relativeEntry))]);
    }
  }
};

/**
 * Walk every covered build output directory and compute SHA-256 digests for all regular files.
 */
export const collectFiles = async (rootDir, roots = buildManifestRoots) => {
  const entries = [];

  for (const relativeRoot of [...roots].sort()) {
    if (!isSafeRelativePath(relativeRoot)) {
      throw new Error(`Invalid build manifest root path: ${relativeRoot}`);
    }

    const fullRoot = path.join(rootDir, relativeRoot);
    const stat = await fs.stat(fullRoot).catch(() => undefined);

    if (!stat?.isDirectory()) {
      throw new Error(`Missing build output directory: ${relativeRoot}`);
    }

    const rootEntries = [];
    await walkDirectory(rootDir, relativeRoot, rootEntries);

    if (rootEntries.length === 0) {
      throw new Error(`Build output directory is empty: ${relativeRoot}`);
    }

    entries.push(...rootEntries);
  }

  entries.sort(([left], [right]) => left.localeCompare(right));
  return Object.fromEntries(entries);
};

const readCoreVersion = async (rootDir) => {
  const raw = await fs.readFile(path.join(rootDir, 'packages/core/package.json'), 'utf8');
  const parsed = JSON.parse(raw);

  if (typeof parsed?.version !== 'string' || parsed.version.length === 0) {
    throw new Error('Unable to read version from packages/core/package.json.');
  }

  return parsed.version;
};

/**
 * Generate and sign `build-manifest.json` + `build-manifest.sig` in `rootDir`.
 */
export const signBuildManifest = async ({
  rootDir,
  privateKeyRaw,
  roots = buildManifestRoots,
}) => {
  const privateKey = parsePrivateKey(privateKeyRaw);
  const sortedRoots = [...roots].sort();
  const [logtoVersion, files] = await Promise.all([
    readCoreVersion(rootDir),
    collectFiles(rootDir, sortedRoots),
  ]);

  const manifest = {
    formatVersion: buildManifestFormatVersion,
    logtoVersion,
    roots: sortedRoots,
    files,
  };
  const manifestText = `${JSON.stringify(manifest, null, 2)}\n`;
  const manifestBytes = Buffer.from(manifestText, 'utf8');
  const signature = cryptoSign('sha256', manifestBytes, {
    key: privateKey,
    dsaEncoding: 'ieee-p1363',
  }).toString('base64url');

  await Promise.all([
    fs.writeFile(path.join(rootDir, manifestFileName), manifestText, 'utf8'),
    fs.writeFile(path.join(rootDir, manifestSignatureFileName), `${signature}\n`, 'utf8'),
  ]);

  return {
    logtoVersion,
    fileCount: Object.keys(files).length,
  };
};

/**
 * Verify `build-manifest.json` and `build-manifest.sig` in `rootDir` against `publicKeyRaw`.
 * Returns `{ status: 'official' | 'modified' | 'unofficial', reason?: string }`.
 */
export const verifyBuildManifest = async ({ rootDir, publicKeyRaw }) => {
  let publicKey;
  try {
    publicKey = parsePublicKey(publicKeyRaw);
  } catch (error) {
    return {
      status: 'unofficial',
      reason: error instanceof Error ? error.message : 'Invalid public key.',
    };
  }

  let manifestBytes;
  let signatureText;
  try {
    [manifestBytes, signatureText] = await Promise.all([
      fs.readFile(path.join(rootDir, manifestFileName)),
      fs.readFile(path.join(rootDir, manifestSignatureFileName), 'utf8'),
    ]);
  } catch {
    return { status: 'unofficial', reason: 'Build manifest or signature is missing.' };
  }

  const trimmedSignature = signatureText.trim();
  if (!trimmedSignature) {
    return { status: 'unofficial', reason: 'Build manifest signature is empty.' };
  }

  const signatureValid = cryptoVerify(
    'sha256',
    manifestBytes,
    { key: publicKey, dsaEncoding: 'ieee-p1363' },
    Buffer.from(trimmedSignature, 'base64url')
  );

  if (!signatureValid) {
    return { status: 'unofficial', reason: 'Build manifest signature verification failed.' };
  }

  let manifest;
  try {
    manifest = JSON.parse(manifestBytes.toString('utf8'));
  } catch {
    return { status: 'unofficial', reason: 'Build manifest is not valid JSON.' };
  }

  if (
    !manifest ||
    typeof manifest !== 'object' ||
    manifest.formatVersion !== buildManifestFormatVersion ||
    typeof manifest.logtoVersion !== 'string' ||
    !Array.isArray(manifest.roots) ||
    manifest.roots.length === 0 ||
    !manifest.roots.includes('packages/core/build') ||
    !manifest.roots.every((root) => isSafeRelativePath(root)) ||
    !manifest.files ||
    typeof manifest.files !== 'object' ||
    Array.isArray(manifest.files)
  ) {
    return { status: 'unofficial', reason: 'Build manifest has an invalid structure.' };
  }

  let expectedVersion;
  try {
    expectedVersion = await readCoreVersion(rootDir);
  } catch {
    return { status: 'unofficial', reason: 'Unable to read packages/core/package.json version.' };
  }

  if (manifest.logtoVersion !== expectedVersion) {
    return {
      status: 'unofficial',
      reason: `Build manifest version (${manifest.logtoVersion}) does not match Core (${expectedVersion}).`,
    };
  }

  const expectedFiles = Object.entries(manifest.files);
  for (const [relativePath, digest] of expectedFiles) {
    if (
      !isSafeRelativePath(relativePath) ||
      typeof digest !== 'string' ||
      !sha256Pattern.test(digest) ||
      !manifest.roots.some((root) => relativePath.startsWith(`${root}/`))
    ) {
      return { status: 'unofficial', reason: `Invalid manifest entry: ${relativePath}` };
    }
  }

  const expectedMap = new Map(expectedFiles);
  let matchedCount = 0;

  for (const relativeRoot of manifest.roots) {
    const fullRoot = path.join(rootDir, relativeRoot);
    const stat = await fs.stat(fullRoot).catch(() => undefined);

    if (!stat?.isDirectory()) {
      return { status: 'modified', reason: `Missing covered directory: ${relativeRoot}` };
    }

    const actualEntries = [];
    await walkDirectory(rootDir, relativeRoot, actualEntries);

    for (const [relativePath, actualDigest] of actualEntries) {
      const expectedDigest = expectedMap.get(relativePath);
      if (expectedDigest === undefined) {
        return { status: 'modified', reason: `Unexpected file in build output: ${relativePath}` };
      }

      if (expectedDigest !== actualDigest) {
        return { status: 'modified', reason: `Hash mismatch for ${relativePath}` };
      }

      matchedCount += 1;
    }
  }

  if (matchedCount !== expectedMap.size) {
    return { status: 'modified', reason: 'One or more covered build files are missing.' };
  }

  return { status: 'official' };
};

const parseCliArgs = (argv) => {
  const [command, ...rest] = argv;
  const options = {};

  for (let index = 0; index < rest.length; index += 1) {
    const flag = rest[index];
    const value = rest[index + 1];

    if (!flag?.startsWith('--') || value === undefined) {
      throw new Error(`Invalid CLI argument near: ${flag ?? ''}`);
    }

    options[flag.slice(2)] = value;
    index += 1;
  }

  return { command, options };
};

const readOptionalInput = async ({ filePath, envName }) => {
  if (filePath) {
    try {
      const raw = await fs.readFile(filePath, 'utf8');
      return raw.trim() || undefined;
    } catch (error) {
      if (error && typeof error === 'object' && 'code' in error && error.code === 'ENOENT') {
        return undefined;
      }

      throw error;
    }
  }

  if (envName) {
    const raw = process.env[envName];
    return raw?.trim() || undefined;
  }

  return undefined;
};

const runCli = async () => {
  const { command, options } = parseCliArgs(process.argv.slice(2));
  const rootDir = path.resolve(options.root ?? process.cwd());

  if (command === 'sign') {
    const privateKeyRaw = await readOptionalInput({
      filePath: options['key-file'],
      envName: options['key-env'],
    });

    if (!privateKeyRaw) {
      console.log('Skipping build manifest signing: signing key secret is not provided.');
      return;
    }

    assertSigningKeyTrusted(
      privateKeyRaw,
      await fs.readFile(path.join(rootDir, trustedPublicKeyPath), 'utf8')
    );

    const { logtoVersion, fileCount } = await signBuildManifest({ rootDir, privateKeyRaw });
    console.log(`Signed build manifest for Logto v${logtoVersion} (${fileCount} files).`);
    return;
  }

  if (command === 'verify') {
    const publicKeyRaw = await readOptionalInput({
      filePath: options['public-key-file'],
      envName: options['public-key-env'],
    });

    if (!publicKeyRaw) {
      console.error('Missing build manifest public key.');
      process.exitCode = 1;
      return;
    }

    const result = await verifyBuildManifest({ rootDir, publicKeyRaw });
    if (result.status !== 'official') {
      console.error(`Build manifest verification failed (${result.status}): ${result.reason}`);
      process.exitCode = 1;
      return;
    }

    console.log('Build manifest verified (official).');
    return;
  }

  if (command === 'derive-public-key') {
    const privateKeyRaw = await readOptionalInput({
      filePath: options['key-file'],
      envName: options['key-env'],
    });

    if (!privateKeyRaw) {
      console.error('Missing build manifest signing key.');
      process.exitCode = 1;
      return;
    }

    console.log(derivePublicKeyJwk(privateKeyRaw));
    return;
  }

  throw new Error(`Unknown command: ${command ?? '(none)'}`);
};

if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) {
  await runCli();
}

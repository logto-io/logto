import { createHash, type KeyObject, verify as cryptoVerify } from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import { BuildIntegrityStatus } from '@logto/schemas';
import { type Optional, trySafe } from '@silverhand/essentials';
import pMap from 'p-map';
import { packageDirectory } from 'pkg-dir';
import { z } from 'zod';

import { EnvSet } from '#src/env-set/index.js';

import packageJson from '../../package.json' with { type: 'json' };

import { buildIntegrityConsoleLog } from './console.js';
import { buildManifestPublicKey } from './public-key.js';

export const manifestFileName = 'build-manifest.json';
export const manifestSignatureFileName = 'build-manifest.sig';

const buildManifestFormatVersion = 1;
const sha256Pattern = /^[\da-f]{64}$/;
const hashConcurrency = 16;

const isSafeRelativePath = (value: string): boolean => {
  if (value.length === 0 || value.includes('\0')) {
    return false;
  }

  if (path.posix.isAbsolute(value) || path.win32.isAbsolute(value)) {
    return false;
  }

  const normalized = path.posix.normalize(value);
  return normalized === value && normalized !== '.' && !normalized.startsWith('..');
};

const safeRelativePathGuard = z.string().refine(isSafeRelativePath);

const buildManifestGuard = z.object({
  formatVersion: z.literal(buildManifestFormatVersion),
  logtoVersion: z.string().min(1),
  roots: z
    .array(safeRelativePathGuard)
    .min(1)
    .refine((roots) => roots.includes('packages/core/build')),
  files: z.record(safeRelativePathGuard, z.string().regex(sha256Pattern)),
});

const warnedIgnoredRootOverrides = new Set<string>();

export const resolveBuildManifestRoot = async (): Promise<string> => {
  const override = EnvSet.values.buildManifestRoot;

  if (override) {
    const { isProduction, isIntegrationTest } = EnvSet.values;

    if (!isProduction || isIntegrationTest) {
      return path.resolve(override);
    }

    if (!warnedIgnoredRootOverrides.has(override)) {
      warnedIgnoredRootOverrides.add(override);
      buildIntegrityConsoleLog.warn(
        '`BUILD_MANIFEST_ROOT` is ignored in production. Build integrity checks always inspect the Logto installation root.'
      );
    }
  }

  const coreDirectory = await packageDirectory({
    cwd: path.dirname(fileURLToPath(import.meta.url)),
  });

  if (!coreDirectory) {
    throw new Error('Unable to locate the @logto/core package directory.');
  }

  return path.resolve(coreDirectory, '../..');
};

const isNotFoundError = (error: unknown): boolean =>
  typeof error === 'object' && error !== null && 'code' in error && error.code === 'ENOENT';

const collectRelativeFiles = async (
  rootDirectory: string,
  relativeDirectory: string
): Promise<string[]> => {
  const fullDirectory = path.join(rootDirectory, relativeDirectory);
  const entries = await fs.readdir(fullDirectory, { withFileTypes: true });
  const nested = await Promise.all(
    entries.map(async (entry): Promise<string[]> => {
      if (entry.isSymbolicLink()) {
        return [];
      }

      const relativeEntry = path.posix.join(relativeDirectory, entry.name);

      if (entry.isDirectory()) {
        return collectRelativeFiles(rootDirectory, relativeEntry);
      }

      if (entry.isFile()) {
        return [relativeEntry];
      }

      return [];
    })
  );

  return nested.flat();
};

const hashFile = async (filePath: string): Promise<string> => {
  const contents = await fs.readFile(filePath);
  return createHash('sha256').update(contents).digest('hex');
};

const verifyManifestSignature = async (
  rootDirectory: string,
  publicKey: KeyObject
): Promise<Uint8Array | undefined> => {
  try {
    const [manifestBytes, signatureText] = await Promise.all([
      fs.readFile(path.join(rootDirectory, manifestFileName)),
      fs.readFile(path.join(rootDirectory, manifestSignatureFileName), 'utf8'),
    ]);

    const trimmedSignature = signatureText.trim();

    if (!trimmedSignature) {
      return;
    }

    const signatureValid = cryptoVerify(
      'sha256',
      manifestBytes,
      { key: publicKey, dsaEncoding: 'ieee-p1363' },
      Buffer.from(trimmedSignature, 'base64url')
    );

    return signatureValid ? manifestBytes : undefined;
  } catch (error: unknown) {
    if (isNotFoundError(error)) {
      return;
    }

    throw error;
  }
};

const verifyManifestFiles = async (
  rootDirectory: string,
  roots: string[],
  files: Record<string, string>
): Promise<BuildIntegrityStatus> => {
  const rootStats = await Promise.all(
    roots.map(async (relativeRoot) => {
      try {
        const stat = await fs.stat(path.join(rootDirectory, relativeRoot));
        return stat.isDirectory();
      } catch (error: unknown) {
        if (isNotFoundError(error)) {
          return false;
        }

        throw error;
      }
    })
  );

  if (rootStats.some((isDirectory) => !isDirectory)) {
    return BuildIntegrityStatus.Modified;
  }

  const nestedActualFiles = await Promise.all(
    roots.map(async (relativeRoot) => collectRelativeFiles(rootDirectory, relativeRoot))
  );
  const actualFiles = nestedActualFiles.flat();
  const expectedEntries = Object.entries(files);

  if (actualFiles.length !== expectedEntries.length) {
    return BuildIntegrityStatus.Modified;
  }

  const expectedMap = new Map(expectedEntries);
  if (actualFiles.some((relativePath) => !expectedMap.has(relativePath))) {
    return BuildIntegrityStatus.Modified;
  }

  const hashesMatch = await pMap(
    expectedEntries,
    async ([relativePath, expectedDigest]) =>
      (await hashFile(path.join(rootDirectory, relativePath))) === expectedDigest,
    { concurrency: hashConcurrency }
  );

  return hashesMatch.every(Boolean) ? BuildIntegrityStatus.Official : BuildIntegrityStatus.Modified;
};

type VerifyBuildIntegrityOptions = {
  rootDirectory?: string;
  publicKey?: KeyObject;
  expectedVersion?: string;
};

/**
 * Verify the signed build manifest in `rootDirectory` against the trusted release public key.
 *
 * Returns:
 * - `unofficial` when the manifest or signature is missing, invalid, or mismatched in structure or
 *   Logto version;
 * - `modified` when the signature is valid, but covered build files were changed, removed, or added;
 * - `official` when the signature and all covered files match;
 * - `undefined` when an unexpected error prevents completing verification.
 */
export const verifyBuildIntegrity = async ({
  rootDirectory,
  publicKey = buildManifestPublicKey,
  expectedVersion = packageJson.version,
}: VerifyBuildIntegrityOptions = {}): Promise<Optional<BuildIntegrityStatus>> => {
  try {
    const resolvedRoot = rootDirectory ?? (await resolveBuildManifestRoot());
    const manifestBytes = await verifyManifestSignature(resolvedRoot, publicKey);

    if (!manifestBytes) {
      return BuildIntegrityStatus.Unofficial;
    }

    const parsedJson = trySafe<unknown>(() => JSON.parse(new TextDecoder().decode(manifestBytes)));
    const parsedManifest = buildManifestGuard.safeParse(parsedJson);

    if (!parsedManifest.success || parsedManifest.data.logtoVersion !== expectedVersion) {
      return BuildIntegrityStatus.Unofficial;
    }

    const { roots, files } = parsedManifest.data;
    const allFilesUnderRoots = Object.keys(files).every((relativePath) =>
      roots.some((root) => relativePath.startsWith(`${root}/`))
    );

    if (!allFilesUnderRoots) {
      return BuildIntegrityStatus.Unofficial;
    }

    return await verifyManifestFiles(resolvedRoot, roots, files);
  } catch (error: unknown) {
    buildIntegrityConsoleLog.warn('Failed to verify build integrity manifest.', error);
  }
};

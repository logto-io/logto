import { createPublicKey, type KeyObject } from 'node:crypto';

import { trySafe } from '@silverhand/essentials';
import { z } from 'zod';

import { EnvSet } from '#src/env-set/index.js';

import { buildIntegrityConsoleLog } from './console.js';

/**
 * The ES256 (ECDSA P-256) public key official release build manifests are verified against, as a
 * serialized JWK.
 *
 * Its private half is kept in the `logto-io/logto` GitHub `release` environment secret and is
 * separate from the self-hosted license signing key.
 */
const bakedInBuildManifestPublicKey =
  '{"kty":"EC","crv":"P-256","x":"BD48y_a_4fqpxSlLiZUsy-XkYatNJuQnB5t4VvuH9qM","y":"O5s0UmCzWEwSe9pa29DAA93VbKLe9jj4eKJbRo0oa9o"}';

const es256PublicKeyGuard = z.object({
  kty: z.literal('EC'),
  crv: z.literal('P-256'),
  x: z.string().min(1),
  y: z.string().min(1),
});

const importedKeys = new Map<string, KeyObject>();

const importPublicKey = (jwk: string): KeyObject => {
  const cached = importedKeys.get(jwk);

  if (cached) {
    return cached;
  }

  const result = es256PublicKeyGuard.safeParse(trySafe<unknown>(() => JSON.parse(jwk)));

  if (!result.success) {
    throw new TypeError(
      'Invalid build manifest public key: expected a serialized ES256 public JWK.',
      { cause: result.error }
    );
  }

  const imported = createPublicKey({ key: result.data, format: 'jwk' });
  importedKeys.set(jwk, imported);

  return imported;
};

const warnedIgnoredOverrides = new Set<string>();

const readPublicKeyJwk = (): string => {
  const override = EnvSet.values.buildManifestPublicKey;

  if (!override) {
    return bakedInBuildManifestPublicKey;
  }

  const { isProduction, isIntegrationTest } = EnvSet.values;

  if (isProduction && !isIntegrationTest) {
    if (!warnedIgnoredOverrides.has(override)) {
      warnedIgnoredOverrides.add(override);
      buildIntegrityConsoleLog.warn(
        '`BUILD_MANIFEST_PUBLIC_KEY` is ignored in production. Build manifests are verified against the public key built into Logto.'
      );
    }

    return bakedInBuildManifestPublicKey;
  }

  return override;
};

/**
 * The public key to verify official release build manifests against.
 *
 * @throws {TypeError} When the configured key is not a serialized ES256 public JWK.
 */
export const getBuildManifestPublicKey = (): KeyObject => importPublicKey(readPublicKeyJwk());

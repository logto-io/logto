import { createPublicKey, type KeyObject } from 'node:crypto';

import bakedInPublicJwk from './public-key.json' with { type: 'json' };

/**
 * The ES256 (ECDSA P-256) public key official release build manifests are verified against.
 *
 * Its private half is kept in the `logto-io/logto` GitHub `release` environment secret and is
 * separate from the self-hosted license signing key. Release signing reads the same
 * `public-key.json` and refuses a signing key that does not match it.
 */
export const buildManifestPublicKey: KeyObject = createPublicKey({
  key: bakedInPublicJwk,
  format: 'jwk',
});

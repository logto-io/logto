import { generateKeyPairSync } from 'node:crypto';

import { noop, type Optional } from '@silverhand/essentials';

import { EnvSet } from '#src/env-set/index.js';

import { buildIntegrityConsoleLog } from './console.js';
import { getBuildManifestPublicKey } from './public-key.js';

const { jest } = import.meta;

const warn = jest.spyOn(buildIntegrityConsoleLog, 'warn').mockImplementation(noop);

const createPublicJwk = () => {
  const { publicKey } = generateKeyPairSync('ec', { namedCurve: 'P-256' });
  const { kty, crv, x, y } = publicKey.export({ format: 'jwk' });
  return JSON.stringify({ kty, crv, x, y });
};

const publicJwk = createPublicJwk();

const setPublicKey = (value: Optional<string>) =>
  Reflect.set(EnvSet.values, 'buildManifestPublicKey', value);

describe('getBuildManifestPublicKey()', () => {
  const { isProduction, isIntegrationTest } = EnvSet.values;

  afterEach(() => {
    jest.clearAllMocks();
    setPublicKey(undefined);
    Reflect.set(EnvSet.values, 'isProduction', isProduction);
    Reflect.set(EnvSet.values, 'isIntegrationTest', isIntegrationTest);
  });

  it('should trust the built-in key when none is configured', () => {
    const builtIn = getBuildManifestPublicKey();

    expect(builtIn).toBeDefined();

    setPublicKey(publicJwk);
    expect(getBuildManifestPublicKey()).not.toBe(builtIn);
  });

  it('should import the key from the environment variable outside production', () => {
    setPublicKey(publicJwk);

    expect(getBuildManifestPublicKey()).toBeDefined();
    expect(warn).not.toHaveBeenCalled();
  });

  it('should memoize imported keys', () => {
    setPublicKey(publicJwk);

    const first = getBuildManifestPublicKey();
    const second = getBuildManifestPublicKey();

    expect(first).toBe(second);
  });

  it('should ignore the environment variable in production and warn once', () => {
    Reflect.set(EnvSet.values, 'isProduction', true);
    Reflect.set(EnvSet.values, 'isIntegrationTest', false);
    const builtIn = getBuildManifestPublicKey();
    setPublicKey(publicJwk);

    expect(getBuildManifestPublicKey()).toBe(builtIn);
    expect(getBuildManifestPublicKey()).toBe(builtIn);
    expect(warn).toHaveBeenCalledTimes(1);
  });

  it('should honor the environment variable in an integration test', () => {
    Reflect.set(EnvSet.values, 'isProduction', true);
    Reflect.set(EnvSet.values, 'isIntegrationTest', true);
    setPublicKey(publicJwk);

    expect(getBuildManifestPublicKey()).toBeDefined();
  });

  it.each([
    'not json',
    '{"kty":"RSA","n":"foo","e":"AQAB"}',
    '{"kty":"OKP","crv":"Ed25519","x":"B-GbBl3jWlwMasSUnG_q61q5a_lwTCKOyfm7arFia94"}',
    '{"kty":"EC","crv":"P-384","x":"foo","y":"bar"}',
  ])('should reject `%s`, which is not an ES256 public JWK', (value) => {
    setPublicKey(value);

    expect(() => getBuildManifestPublicKey()).toThrow(TypeError);
  });
});

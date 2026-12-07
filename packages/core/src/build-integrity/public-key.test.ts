import { buildManifestPublicKey } from './public-key.js';
import bakedInPublicJwk from './public-key.json' with { type: 'json' };

describe('buildManifestPublicKey', () => {
  it('imports the baked-in ES256 public key', () => {
    expect(buildManifestPublicKey.type).toBe('public');
    expect(buildManifestPublicKey.asymmetricKeyType).toBe('ec');
    expect(buildManifestPublicKey.export({ format: 'jwk' })).toEqual(bakedInPublicJwk);
  });
});

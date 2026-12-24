import { type AllClientMetadata, type KoaContextWithOIDC } from 'oidc-provider';

import { type EnvSet } from '#src/env-set/index.js';
import type Queries from '#src/tenants/Queries.js';

import { buildClientIdMetadataDocumentFeature } from './index.js';

const transformClientMetadata = async (
  ctx: KoaContextWithOIDC | undefined,
  metadata: AllClientMetadata
) => {
  const feature = buildClientIdMetadataDocumentFeature(
    { oidc: { cimdEnabled: true } } as unknown as EnvSet,
    {
      cimd: { userScopes: { findAll: async () => [] } },
      logtoConfigs: { getCimdConfig: async () => ({ enabled: true }) },
    } as unknown as Queries
  );

  if (!feature) {
    throw new Error('Expected the CIMD feature to be built');
  }

  return feature.clientIdMetadataDocument.transformClientMetadata(ctx, metadata);
};

describe('OpenAI plugin client authentication workaround', () => {
  /** The authentication fields of the live documents under `https://chatgpt.com/oauth/`. */
  const buildDocument = (clientId: string): AllClientMetadata => ({
    client_id: clientId,
    token_endpoint_auth_method: 'private_key_jwt',
    token_endpoint_auth_methods_supported: ['none', 'private_key_jwt'],
    token_endpoint_auth_signing_alg: 'RS256',
    jwks_uri: 'https://chatgpt.com/oauth/jwks.json',
  });
  const pluginDocument = buildDocument('https://chatgpt.com/oauth/rIOdp-d2n-Pb/client.json');

  const buildContext = (route: string, params: Record<string, unknown> = {}) =>
    ({ oidc: { route, params } }) as unknown as KoaContextWithOIDC;

  it.each(['authorization_code', 'refresh_token'])(
    'treats an unsigned %s request of a plugin client as coming from a public client',
    async (grantType) => {
      const metadata = await transformClientMetadata(
        buildContext('token', { grant_type: grantType }),
        pluginDocument
      );

      expect(metadata).toMatchObject({
        token_endpoint_auth_method: 'none',
        token_endpoint_auth_methods_supported: ['none'],
      });
      expect(metadata.token_endpoint_auth_signing_alg).toBeUndefined();
    }
  );

  it.each<[string, KoaContextWithOIDC | undefined, AllClientMetadata]>([
    [
      'a request with a client assertion',
      buildContext('token', { client_assertion: 'jwt' }),
      pluginDocument,
    ],
    ['a request to another endpoint', buildContext('revocation'), pluginDocument],
    ['a resolution outside of a request', undefined, pluginDocument],
    [
      'the stable ChatGPT client',
      buildContext('token'),
      buildDocument('https://chatgpt.com/oauth/client.json'),
    ],
    [
      'a deeper chatgpt.com path',
      buildContext('token'),
      buildDocument('https://chatgpt.com/oauth/codex/rIOdp-d2n-Pb/client.json'),
    ],
    [
      'the same path on another host',
      buildContext('token'),
      buildDocument('https://chatgpt.com.example.com/oauth/rIOdp-d2n-Pb/client.json'),
    ],
    [
      'a plugin client that does not support public authentication',
      buildContext('token'),
      { ...pluginDocument, token_endpoint_auth_methods_supported: ['private_key_jwt'] },
    ],
    [
      'a plugin client that declares no supported methods',
      buildContext('token'),
      { ...pluginDocument, token_endpoint_auth_methods_supported: undefined },
    ],
  ])('keeps the declared client authentication for %s', async (_, ctx, document) => {
    await expect(transformClientMetadata(ctx, document)).resolves.toMatchObject(document);
  });
});

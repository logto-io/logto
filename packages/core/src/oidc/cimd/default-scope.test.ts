import { generateKeyPairSync } from 'node:crypto';

import { defaultTenantId } from '@logto/schemas';
import type { Client, KoaContextWithOIDC } from 'oidc-provider';
import request from 'supertest';

import { EnvSet } from '#src/env-set/index.js';
import initOidc from '#src/oidc/init.js';
import { mockEnvSet } from '#src/test-utils/env-set.js';
import { MockTenant } from '#src/test-utils/tenant.js';

const { jest } = import.meta;

const cimdClientId = 'https://client.example.com/metadata.json';
const redirectUri = 'https://client.example.com/callback';
const { privateKey } = generateKeyPairSync('rsa', { modulusLength: 2048 });
const privateJwks = [privateKey.export({ format: 'jwk' })];

class CimdEnvSet extends EnvSet {
  override get oidc(): EnvSet['oidc'] {
    return {
      ...mockEnvSet.oidc,
      cookieKeys: ['test-cookie-key'],
      privateJwks,
      cimdEnabled: true,
    };
  }
}

const createProvider = (clientId: string) => {
  const { id, queries, libraries, logtoConfigs, subscription } = new MockTenant();
  const provider = initOidc(
    id,
    new CimdEnvSet(defaultTenantId, EnvSet.values.dbUrl),
    queries,
    libraries,
    logtoConfigs,
    subscription
  );
  // eslint-disable-next-line @typescript-eslint/no-unsafe-assignment -- the typed constructor takes no metadata, and `Reflect.construct()` returns any
  const client: Client = Reflect.construct(provider.Client, [
    {
      client_id: clientId,
      redirect_uris: [redirectUri],
      response_types: ['code'],
      grant_types: ['authorization_code', 'refresh_token'],
      token_endpoint_auth_method: 'none',
      scope: 'openid offline_access profile',
    },
  ]);
  jest.spyOn(provider.Client, 'find').mockResolvedValue(client);

  const acceptedScope = jest.fn();
  const recordScope = ({ oidc: { params } }: KoaContextWithOIDC) => {
    acceptedScope(params?.scope);
  };
  provider.on('interaction.started', recordScope);
  provider.on('pushed_authorization_request.success', recordScope);

  return { provider, acceptedScope };
};

const buildParams = (clientId: string, params: Record<string, string>) => ({
  client_id: clientId,
  redirect_uri: redirectUri,
  response_type: 'code',
  code_challenge: 'a'.repeat(43),
  code_challenge_method: 'S256',
  ...params,
});

describe('default scope for CIMD clients', () => {
  afterEach(() => {
    jest.restoreAllMocks();
  });

  it.each<[Record<string, string>, string | undefined]>([
    [{}, 'openid'],
    [{ scope: '' }, 'openid'],
    [{ scope: 'offline_access' }, 'openid'],
    [{ scope: 'offline_access', prompt: 'consent' }, 'offline_access'],
    [{ scope: 'profile' }, 'profile'],
    // The provider removes API scopes from a request without a resource.
    [{ scope: 'read:data' }, ''],
  ])('processes %j with scope %s', async (params, expected) => {
    const { provider, acceptedScope } = createProvider(cimdClientId);

    await request(provider.callback())
      .get('/auth')
      .query(buildParams(cimdClientId, params))
      .expect(303);

    expect(acceptedScope.mock.calls).toEqual([[expected]]);
  });

  it('applies to pushed authorization requests', async () => {
    const { provider, acceptedScope } = createProvider(cimdClientId);

    await request(provider.callback())
      .post('/request')
      .type('form')
      .send(buildParams(cimdClientId, {}))
      .expect(201);

    expect(acceptedScope.mock.calls).toEqual([['openid']]);
  });

  it('does not apply to registered applications', async () => {
    const clientId = 'registered-app-id';
    const { provider, acceptedScope } = createProvider(clientId);

    await request(provider.callback()).get('/auth').query(buildParams(clientId, {})).expect(303);

    expect(acceptedScope.mock.calls).toEqual([[undefined]]);
  });
});

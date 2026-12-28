import nock from 'nock';

import { ConnectorError, ConnectorErrorCodes } from '@logto/connector-kit';

import { mockConfig } from './mock.js';

const getConfig = vi.fn().mockResolvedValue(mockConfig);

const jwtVerify = vi.fn();

vi.mock('jose', () => ({
  jwtVerify,
  createRemoteJWKSet: vi.fn(),
}));

const { default: createConnector } = await import('./index.js');

const getUserInfoByClaims = async (
  claims: Record<string, unknown>,
  config: Record<string, unknown> = {}
) => {
  jwtVerify.mockResolvedValueOnce({ payload: { sub: 'userId', nonce: 'nonce', ...claims } });
  const tokenEndpointUrl = new URL(mockConfig.tokenEndpoint);
  nock(tokenEndpointUrl.origin).post(tokenEndpointUrl.pathname).query(true).reply(200, {
    id_token: 'id_token',
    access_token: 'access_token',
  });
  const connector = await createConnector({
    getConfig: vi.fn().mockResolvedValue({ ...mockConfig, ...config }),
  });

  return connector.getUserInfo(
    { code: 'code' },
    vi.fn().mockResolvedValueOnce({
      nonce: 'nonce',
      redirectUri: 'http://localhost:3001/callback',
    })
  );
};

describe('getAuthorizationUri', () => {
  afterEach(() => {
    vi.clearAllMocks();
  });

  it('should get a valid uri by redirectUri and state', async () => {
    const connector = await createConnector({ getConfig });
    const authorizationUri = await connector.getAuthorizationUri(
      {
        state: 'some_state',
        redirectUri: 'http://localhost:3001/callback',
        connectorId: 'some_connector_id',
        connectorFactoryId: 'some_connector_factory_id',
        jti: 'some_jti',
        headers: {},
      },
      vi.fn()
    );

    const { origin, pathname, searchParams } = new URL(authorizationUri);
    expect(origin + pathname).toEqual(mockConfig.authorizationEndpoint);
    expect(searchParams.get('client_id')).toEqual(mockConfig.clientId);
    expect(searchParams.get('redirect_uri')).toEqual('http://localhost:3001/callback');
    expect(searchParams.get('state')).toEqual('some_state');
    expect(searchParams.get('response_type')).toEqual('code');
    expect(searchParams.get('scope')).toEqual(mockConfig.scope);
    expect(searchParams.has('nonce')).toBeTruthy();
  });

  it('should get a valid uri with custom scope', async () => {
    const connector = await createConnector({ getConfig });
    const authorizationUri = await connector.getAuthorizationUri(
      {
        state: 'some_state',
        redirectUri: 'http://localhost:3001/callback',
        scope: 'custom_scope',
        connectorId: 'some_connector_id',
        connectorFactoryId: 'some_connector_factory_id',
        jti: 'some_jti',
        headers: {},
      },
      vi.fn()
    );

    const { origin, pathname, searchParams } = new URL(authorizationUri);
    expect(origin + pathname).toEqual(mockConfig.authorizationEndpoint);
    expect(searchParams.get('client_id')).toEqual(mockConfig.clientId);
    expect(searchParams.get('redirect_uri')).toEqual('http://localhost:3001/callback');
    expect(searchParams.get('state')).toEqual('some_state');
    expect(searchParams.get('response_type')).toEqual('code');
    expect(searchParams.get('scope')).toEqual('custom_scope');
  });
});

describe('getUserInfo', () => {
  afterEach(() => {
    nock.cleanAll();
    vi.clearAllMocks();
  });

  it('should get valid userInfo', async () => {
    const userId = 'userId';
    const mockJwtVerify = jwtVerify;
    mockJwtVerify.mockImplementationOnce(() => ({
      payload: { sub: userId, nonce: 'nonce' },
    }));
    const tokenEndpointUrl = new URL(mockConfig.tokenEndpoint);
    nock(tokenEndpointUrl.origin).post(tokenEndpointUrl.pathname).query(true).reply(200, {
      id_token: 'id_token',
      access_token: 'access_token',
    });
    const connector = await createConnector({ getConfig });
    const userInfo = await connector.getUserInfo(
      { code: 'code' },
      vi.fn().mockImplementationOnce(() => {
        return { nonce: 'nonce', redirectUri: 'http://localhost:3001/callback' };
      })
    );
    expect(userInfo).toMatchObject({ id: userId, rawData: { sub: userId, nonce: 'nonce' } });
  });

  describe('phone', () => {
    it.each(['+1 (425) 555-1212', '+14255551212', '14255551212'])(
      'should read the verified standard claim `phone_number` (%s)',
      async (phoneNumber) => {
        const userInfo = await getUserInfoByClaims({
          phone_number: phoneNumber,
          phone_number_verified: true,
        });

        expect(userInfo.phone).toBe('14255551212');
      }
    );

    it('should accept a string-typed `phone_number_verified` when configured', async () => {
      const claims = { phone_number: '+14255551212', phone_number_verified: 'true' };

      await expect(
        getUserInfoByClaims(claims, { acceptStringTypedBooleanClaims: true })
      ).resolves.toHaveProperty('phone', '14255551212');
    });

    it.each([
      { phone_number: '+14255551212', phone_number_verified: false },
      { phone_number: '+14255551212' },
      // The verified flag of one claim must not vouch for the other
      { phone_number: '+14255551212', phone_verified: true },
      { phone: '14255551212', phone_number_verified: true },
      { phone_number: 'not a phone number', phone_number_verified: true },
      // Malformed claims are ignored instead of failing the sign-in
      { phone_number: '+14255551212', phone_number_verified: 'true' },
      { phone_number: 14_255_551_212, phone_number_verified: true },
    ])('should not return an unverified or invalid phone (%j)', async (claims) => {
      const userInfo = await getUserInfoByClaims(claims);

      expect(userInfo.id).toBe('userId');
      expect(userInfo.phone).toBeUndefined();
    });

    it.each([
      '+1 (604) 555-1234;ext=5678',
      '+1 (604) 555-1234;ext=56-78',
      'tel:+1-604-555-1234;ext=5678',
      '+16045551234 ext. 5678',
      '+16045551234 x5678',
      '+16045551234#5678',
      '+16045551234,5678',
      '+16045551234;isub=5678',
    ])(
      'should not reduce a number with an extension to the main number (%s)',
      async (phoneNumber) => {
        const userInfo = await getUserInfoByClaims({
          phone_number: phoneNumber,
          phone_number_verified: true,
        });

        expect(userInfo.id).toBe('userId');
        expect(userInfo.phone).toBeUndefined();
      }
    );

    it('should keep reading the non-standard claim `phone`', async () => {
      const userInfo = await getUserInfoByClaims({ phone: '14255551212', phone_verified: true });

      expect(userInfo.phone).toBe('14255551212');
    });
  });
});

describe('getAccessTokenByRefreshToken', () => {
  afterEach(() => {
    nock.cleanAll();
  });

  it.each([undefined, 'client_secret_basic'])(
    'reports a rejected refresh grant without provider details (auth method: %s)',
    async (tokenEndpointAuthMethod) => {
      const { origin, pathname } = new URL(mockConfig.tokenEndpoint);
      const endpoint = nock(origin)
        .post(pathname)
        .reply(403, { error: 'invalid_grant', error_description: 'sensitive provider detail' });
      const connector = await createConnector({
        getConfig: vi.fn().mockResolvedValue({ ...mockConfig, tokenEndpointAuthMethod }),
      });

      await expect(connector.getAccessTokenByRefreshToken?.('revoked-token')).rejects.toStrictEqual(
        new ConnectorError(ConnectorErrorCodes.AuthorizationFailed)
      );
      endpoint.done();
    }
  );
});

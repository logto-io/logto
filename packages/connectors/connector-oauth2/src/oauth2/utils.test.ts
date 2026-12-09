import nock from 'nock';

import { ConnectorErrorCodes } from '@logto/connector-kit';
import ky from 'ky';

import { ClientSecretJwtSigningAlgorithm, TokenEndpointAuthMethod } from './types.js';
import { constructAuthorizationUri, type RequestTokenEndpointOptions } from './utils.js';

const kyPostMock = vi.spyOn(ky, 'post');

vi.mock('jose', () => ({
  SignJWT: vi.fn(function () {
    return {
      setProtectedHeader: vi.fn().mockReturnThis(),
      sign: vi.fn().mockResolvedValue('signed-jwt'),
    };
  }),
}));

const { requestTokenEndpoint } = await import('./utils.js');

const tokenEndpointUrl = new URL('https://example.com/token');

describe('requestTokenEndpoint', () => {
  beforeEach(() => {
    nock(tokenEndpointUrl.origin)
      .post(tokenEndpointUrl.pathname)
      .query(true)
      .reply(
        200,
        JSON.stringify({
          access_token: 'access_token',
          token_type: 'bearer',
        })
      );
  });

  afterEach(() => {
    nock.cleanAll();
  });

  afterAll(() => {
    vi.clearAllMocks();
  });

  it('should handle TokenEndpointAuthMethod.ClientSecretJwt correctly', async () => {
    const options: RequestTokenEndpointOptions = {
      tokenEndpoint: 'https://example.com/token',
      tokenEndpointAuthOptions: {
        method: TokenEndpointAuthMethod.ClientSecretJwt,
        clientSecretJwtSigningAlgorithm: ClientSecretJwtSigningAlgorithm.HS256,
      },
      tokenRequestBody: {
        grantType: 'authorization_code',
        code: 'authcode123',
        redirectUri: 'https://example.com/callback',
        clientId: 'client123',
        clientSecret: 'secret123',
        extraParam: 'extra',
      },
      timeout: 5000,
    };

    await requestTokenEndpoint(options);
    expect(kyPostMock).toHaveBeenCalledWith(options.tokenEndpoint, {
      body: new URLSearchParams({
        grant_type: 'authorization_code',
        code: 'authcode123',
        redirect_uri: 'https://example.com/callback',
        extra_param: 'extra',
        client_id: 'client123',
        client_assertion: 'signed-jwt',
        client_assertion_type: 'urn:ietf:params:oauth:client-assertion-type:jwt-bearer',
      }),
      timeout: 5000,
    });
  });

  it('should handle TokenEndpointAuthMethod.ClientSecretBasic correctly', async () => {
    const options: RequestTokenEndpointOptions = {
      tokenEndpoint: 'https://example.com/token',
      tokenEndpointAuthOptions: {
        method: TokenEndpointAuthMethod.ClientSecretBasic,
      },
      tokenRequestBody: {
        grantType: 'authorization_code',
        code: 'authcode123',
        redirectUri: 'https://example.com/callback',
        clientId: 'client123',
        clientSecret: 'secret123',
        extraParam: 'extra',
      },
      timeout: 5000,
    };

    await requestTokenEndpoint(options);
    expect(kyPostMock).toHaveBeenCalledWith(options.tokenEndpoint, {
      headers: {
        Authorization: `Basic ${Buffer.from('client123:secret123').toString('base64')}`,
      },
      body: new URLSearchParams({
        grant_type: 'authorization_code',
        code: 'authcode123',
        redirect_uri: 'https://example.com/callback',
        extra_param: 'extra',
      }),
      timeout: 5000,
    });
  });

  it('should handle TokenEndpointAuthMethod.ClientSecretPost correctly', async () => {
    const options: RequestTokenEndpointOptions = {
      tokenEndpoint: 'https://example.com/token',
      tokenEndpointAuthOptions: {
        method: TokenEndpointAuthMethod.ClientSecretPost,
      },
      tokenRequestBody: {
        grantType: 'authorization_code',
        code: 'authcode123',
        redirectUri: 'https://example.com/callback',
        clientId: 'client123',
        clientSecret: 'secret123',
        extraParam: 'extra',
      },
      timeout: 5000,
    };

    await requestTokenEndpoint(options);
    expect(kyPostMock).toHaveBeenCalledWith(options.tokenEndpoint, {
      body: new URLSearchParams({
        grant_type: 'authorization_code',
        code: 'authcode123',
        redirect_uri: 'https://example.com/callback',
        client_id: 'client123',
        client_secret: 'secret123',
        extra_param: 'extra',
      }),
      timeout: 5000,
    });
  });
});

describe('constructAuthorizationUri', () => {
  it('constructs a valid authorization URL with all parameters', async () => {
    const authorizationEndpoint = 'https://example.com/oauth/authorize';
    const queryParameters = {
      responseType: 'code',
      clientId: 'client123',
      scope: 'openid email',
      redirectUri: 'https://example.com/callback',
      state: 'state123',
    };

    const expectedParams = new URLSearchParams({
      response_type: 'code',
      client_id: 'client123',
      scope: 'openid email',
      redirect_uri: 'https://example.com/callback',
      state: 'state123',
    }).toString();

    const result = constructAuthorizationUri(authorizationEndpoint, queryParameters);
    expect(result).toBe(`${authorizationEndpoint}?${expectedParams}`);
  });

  it('omits undefined values from the constructed URL', async () => {
    const authorizationEndpoint = 'https://example.com/oauth/authorize';
    const queryParameters = {
      responseType: 'code',
      clientId: 'client123',
      redirectUri: 'https://example.com/callback',
      state: 'state123',
      scope: undefined, // This should not appear in the final URL
    };

    const expectedParams = new URLSearchParams({
      response_type: 'code',
      client_id: 'client123',
      redirect_uri: 'https://example.com/callback',
      state: 'state123',
    }).toString();

    const result = constructAuthorizationUri(authorizationEndpoint, queryParameters);
    expect(result).toBe(`${authorizationEndpoint}?${expectedParams}`);
  });

  it('keeps the existing query of the authorization endpoint', async () => {
    // E.g. Azure AD B2C selects the user flow with the `p` query parameter
    const authorizationEndpoint =
      'https://contoso.b2clogin.com/contoso.onmicrosoft.com/oauth2/v2.0/authorize?p=B2C_1_signin';
    const queryParameters = {
      responseType: 'code',
      clientId: 'client123',
      scope: 'openid email',
      redirectUri: 'https://example.com/callback',
      state: 'state123',
    };

    const expectedParams = new URLSearchParams({
      response_type: 'code',
      client_id: 'client123',
      scope: 'openid email',
      redirect_uri: 'https://example.com/callback',
      state: 'state123',
    }).toString();

    const result = constructAuthorizationUri(authorizationEndpoint, queryParameters);
    expect(result).toBe(`${authorizationEndpoint}&${expectedParams}`);
    expect(result.split('?')).toHaveLength(2);

    const { searchParams } = new URL(result);
    expect(Object.fromEntries(searchParams)).toEqual({
      p: 'B2C_1_signin',
      response_type: 'code',
      client_id: 'client123',
      scope: 'openid email',
      redirect_uri: 'https://example.com/callback',
      state: 'state123',
    });
  });

  it('overrides a parameter that the authorization endpoint already contains', async () => {
    const authorizationEndpoint = 'https://example.com/oauth/authorize?p=B2C_1_signin&state=stale';
    const queryParameters = {
      responseType: 'code',
      clientId: 'client123',
      redirectUri: 'https://example.com/callback',
      state: 'state123',
    };

    const { searchParams } = new URL(
      constructAuthorizationUri(authorizationEndpoint, queryParameters)
    );
    expect(searchParams.get('p')).toBe('B2C_1_signin');
    expect(searchParams.getAll('state')).toEqual(['state123']);
    expect(searchParams.get('response_type')).toBe('code');
  });

  it('keeps appending the parameters to an authorization endpoint that is not an absolute URL', async () => {
    const authorizationEndpoint = '//example.com/oauth/authorize';
    const queryParameters = {
      responseType: 'code',
      clientId: 'client123',
      redirectUri: 'https://example.com/callback',
      state: 'state123',
    };

    const expectedParams = new URLSearchParams({
      response_type: 'code',
      client_id: 'client123',
      redirect_uri: 'https://example.com/callback',
      state: 'state123',
    }).toString();

    const result = constructAuthorizationUri(authorizationEndpoint, queryParameters);
    expect(result).toBe(`${authorizationEndpoint}?${expectedParams}`);
  });

  it.each([
    // Hash route
    'https://idp.example.com/#/oauth/authorize',
    // Hash route with a `?` in the fragment
    'https://idp.example.com/#/oauth/authorize?p=1',
    // Not an absolute URL but with a `?`
    '//example.com/oauth/authorize?p=1',
  ])('keeps appending the parameters to the endpoint %s', async (authorizationEndpoint) => {
    const queryParameters = {
      responseType: 'code',
      clientId: 'client123',
      redirectUri: 'https://example.com/callback',
      state: 'state123',
    };

    const expectedParams = new URLSearchParams({
      response_type: 'code',
      client_id: 'client123',
      redirect_uri: 'https://example.com/callback',
      state: 'state123',
    }).toString();

    const result = constructAuthorizationUri(authorizationEndpoint, queryParameters);
    expect(result).toBe(`${authorizationEndpoint}?${expectedParams}`);
  });

  it.each([
    [403, { status: 403, message: 'invalid client secret' }],
    [400, { error: 'invalid_grant' }],
  ] as const)(
    'preserves HTTP %i errors during an authorization code exchange',
    async (status, errorBody) => {
      const failingTokenEndpoint = 'https://failing.example.com/token';
      nock('https://failing.example.com').post('/token').reply(status, errorBody);

      await expect(
        requestTokenEndpoint({
          tokenEndpoint: failingTokenEndpoint,
          tokenEndpointAuthOptions: { method: TokenEndpointAuthMethod.ClientSecretPost },
          tokenRequestBody: {
            grantType: 'authorization_code',
            code: 'authcode123',
            redirectUri: 'https://example.com/callback',
            clientId: 'client123',
            clientSecret: 'secret123',
          },
        })
      ).rejects.toMatchObject({
        code: ConnectorErrorCodes.General,
        data: { message: JSON.stringify(errorBody) },
      });
    }
  );
});

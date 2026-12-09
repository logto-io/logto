import { createMockUtils, pickDefault } from '@logto/shared/esm';

import { type CreateSingleSignOnSession } from '../types/session.js';

const { jest } = import.meta;
const { mockEsm } = createMockUtils(jest);
const getMock = jest.fn();

class MockHttpError {
  constructor(public response: { body: unknown; statusCode: number }) {}
}

const gotMock = {
  get: getMock,
  // `outbound-request.js` derives its SSRF-protected instance from `got.extend()`.
  extend: () => gotMock,
};

mockEsm('got', () => ({
  got: gotMock,
  HTTPError: MockHttpError,
}));

const OidcConnector = await pickDefault(import('./index.js'));

const issuer = 'https://example.com';
const config = {
  clientId: 'clientId',
  clientSecret: 'clientSecret',
  issuer,
  trustUnverifiedEmail: false,
};
const redirectUri = 'https://logto.example.com/callback';
const state = 'state123';
const connectorId = 'connectorId';

const mockDiscovery = (authorizationEndpoint: string) => {
  getMock.mockResolvedValueOnce({
    body: JSON.stringify({
      issuer,
      authorization_endpoint: authorizationEndpoint,
      token_endpoint: 'https://example.com/token',
      jwks_uri: 'https://example.com/jwks',
    }),
  });
};

const getAuthorizationUrl = async () => {
  const setSession = jest.fn<Promise<void>, Parameters<CreateSingleSignOnSession>>();
  const url = await new OidcConnector(config).getAuthorizationUrl(
    { state, redirectUri, connectorId },
    setSession
  );
  const nonce = setSession.mock.calls[0]?.[0].nonce;

  return { url, nonce };
};

describe('OidcConnector.getAuthorizationUrl', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('appends the authorization parameters to the discovered authorization endpoint', async () => {
    const authorizationEndpoint = 'https://example.com/authorize';
    mockDiscovery(authorizationEndpoint);

    const { url, nonce } = await getAuthorizationUrl();

    expect(nonce).toEqual(expect.any(String));
    expect(url).toBe(
      `${authorizationEndpoint}?${new URLSearchParams({
        state,
        nonce: nonce ?? '',
        client_id: config.clientId,
        response_type: 'code',
        redirect_uri: redirectUri,
        scope: 'openid profile email',
      }).toString()}`
    );
  });

  it('keeps the existing query of the discovered authorization endpoint', async () => {
    // E.g. Azure AD B2C selects the user flow with the `p` query parameter
    const authorizationEndpoint =
      'https://contoso.b2clogin.com/contoso.onmicrosoft.com/oauth2/v2.0/authorize?p=B2C_1_signin';
    mockDiscovery(authorizationEndpoint);

    const { url, nonce } = await getAuthorizationUrl();

    expect(url.split('?')).toHaveLength(2);

    const { origin, pathname, searchParams } = new URL(url);
    expect(`${origin}${pathname}`).toBe(
      'https://contoso.b2clogin.com/contoso.onmicrosoft.com/oauth2/v2.0/authorize'
    );
    expect(Object.fromEntries(searchParams)).toEqual({
      p: 'B2C_1_signin',
      state,
      nonce,
      client_id: config.clientId,
      response_type: 'code',
      redirect_uri: redirectUri,
      scope: 'openid profile email',
    });
  });

  it('keeps appending the parameters to an authorization endpoint that is not an absolute URL', async () => {
    const authorizationEndpoint = '//example.com/authorize';
    mockDiscovery(authorizationEndpoint);

    const { url, nonce } = await getAuthorizationUrl();

    expect(url).toBe(
      `${authorizationEndpoint}?${new URLSearchParams({
        state,
        nonce: nonce ?? '',
        client_id: config.clientId,
        response_type: 'code',
        redirect_uri: redirectUri,
        scope: 'openid profile email',
      }).toString()}`
    );
  });
});

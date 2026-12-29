import nock from 'nock';

import { ConnectorError, ConnectorErrorCodes } from '@logto/connector-kit';

import {
  accessTokenEndpoint,
  authorizationEndpoint,
  userInfoEndpoint,
  openIdEndpoint,
} from './constant.js';
import createConnector, { getAccessToken } from './index.js';
import {
  mockedConfig,
  mockedAccessTokenResponse,
  mockedOpenIdAndUnionIdResponse,
  mockedUserInfoResponse,
} from './mock.js';

const getConfig = vi.fn().mockResolvedValue(mockedConfig);

describe('QQ user identifier', () => {
  const callback = { code: 'valid_code', redirectUri: mockedConfig.redirectUri };
  const { client_id, openid, unionid } = mockedOpenIdAndUnionIdResponse;
  const create = async (identityIdType?: 'openid' | 'unionid') =>
    createConnector({
      getConfig: async () => (identityIdType ? { ...mockedConfig, identityIdType } : mockedConfig),
    });

  afterEach(() => {
    nock.cleanAll();
  });

  it('preselects UnionID in new forms without requiring a choice in existing configs', async () => {
    const connector = await create();
    expect(connector.metadata.formItems).toContainEqual(
      expect.objectContaining({ key: 'identityIdType', defaultValue: 'unionid', required: false })
    );
    expect(connector.configGuard.safeParse(mockedConfig).success).toBe(true);
  });

  it('rejects unknown identifier types', async () => {
    const connector = await create();
    expect(
      connector.configGuard.safeParse({ ...mockedConfig, identityIdType: 'auto' }).success
    ).toBe(false);
  });

  it.each([undefined, 'unionid'] as const)(
    'requests both identifiers and uses UnionID when the saved choice is %s',
    async (choice) => {
      nock(accessTokenEndpoint).get('').query(true).reply(200, mockedAccessTokenResponse);
      nock(openIdEndpoint)
        .get('')
        .query({ access_token: 'access_token', fmt: 'json', unionid: '1' })
        .reply(200, `callback(${JSON.stringify(mockedOpenIdAndUnionIdResponse)});`);
      nock(userInfoEndpoint)
        .get('')
        .query({ access_token: 'access_token', oauth_consumer_key: client_id, openid })
        .reply(200, mockedUserInfoResponse);

      const connector = await create(choice);
      const result = await connector.getUserInfo(callback, vi.fn());
      expect(result.id).toBe(unionid);
      expect(result.rawData).toStrictEqual({
        ...mockedUserInfoResponse,
        client_id,
        openid,
        unionid,
      });
    }
  );

  it.each([{ openid }, { client_id, openid }, { client_id, openid, unionid }])(
    'never requests or stores UnionID in OpenID mode with response %j',
    async (response) => {
      nock(accessTokenEndpoint).get('').query(true).reply(200, mockedAccessTokenResponse);
      nock(openIdEndpoint)
        .get('')
        .query({ access_token: 'access_token', fmt: 'json' })
        .reply(200, response);
      nock(userInfoEndpoint).get('').query(true).reply(200, mockedUserInfoResponse);

      const connector = await create('openid');
      const result = await connector.getUserInfo(callback, vi.fn());
      expect(result.id).toBe(openid);
      expect(result.rawData).toStrictEqual({ ...mockedUserInfoResponse, client_id, openid });
    }
  );

  it.each([
    [undefined, { openid }],
    ['unionid', { openid }],
    ['unionid', { openid, unionid: '' }],
  ] as const)(
    'never falls back to OpenID if UnionID is missing with choice %s and response %j',
    async (choice, response) => {
      nock(accessTokenEndpoint).get('').query(true).reply(200, mockedAccessTokenResponse);
      nock(openIdEndpoint).get('').query(true).reply(200, response);
      const connector = await create(choice);
      await expect(connector.getUserInfo(callback, vi.fn())).rejects.toMatchObject({
        code: ConnectorErrorCodes.General,
      });
    }
  );

  it.each([
    ['openid', { openid: '' }],
    ['unionid', { openid: '', unionid }],
    ['openid', { openid, client_id: 'another-app' }],
    ['unionid', { openid, unionid, client_id: 'another-app' }],
  ] as const)(
    'rejects invalid QQ identities in %s mode with response %j',
    async (choice, response) => {
      nock(accessTokenEndpoint).get('').query(true).reply(200, mockedAccessTokenResponse);
      nock(openIdEndpoint).get('').query(true).reply(200, response);
      const connector = await create(choice);
      await expect(connector.getUserInfo(callback, vi.fn())).rejects.toMatchObject({
        code: ConnectorErrorCodes.InvalidResponse,
      });
    }
  );
});

describe('getAuthorizationUri', () => {
  afterEach(() => {
    vi.clearAllMocks();
  });

  it('should get a valid uri by redirectUri and state', async () => {
    const connector = await createConnector({ getConfig });
    const setSession = vi.fn();
    const authorizationUri = await connector.getAuthorizationUri(
      {
        state: 'some_state',
        redirectUri: 'http://localhost:3000/callback',
        connectorId: 'connector_id',
        connectorFactoryId: 'connector_factory_id',
        jti: 'some_jti',
        headers: {},
      },
      setSession
    );
    expect(authorizationUri).toEqual(
      `${authorizationEndpoint}?response_type=code&client_id=%3Cclient-id%3E&redirect_uri=http%3A%2F%2Flocalhost%3A3000%2Fcallback&state=some_state&scope=get_user_info`
    );
    expect(setSession).toHaveBeenCalledWith({ redirectUri: 'http://localhost:3000/callback' });
  });

  it('should get a valid uri with custom scope', async () => {
    const connector = await createConnector({ getConfig });
    const setSession = vi.fn();
    const authorizationUri = await connector.getAuthorizationUri(
      {
        state: 'some_state',
        redirectUri: 'http://localhost:3000/callback',
        scope: 'custom_scope',
        connectorId: 'connector_id',
        connectorFactoryId: 'connector_factory_id',
        jti: 'some_jti',
        headers: {},
      },
      setSession
    );
    expect(authorizationUri).toEqual(
      `${authorizationEndpoint}?response_type=code&client_id=%3Cclient-id%3E&redirect_uri=http%3A%2F%2Flocalhost%3A3000%2Fcallback&state=some_state&scope=custom_scope`
    );
    expect(setSession).toHaveBeenCalledWith({ redirectUri: 'http://localhost:3000/callback' });
  });
});

describe('getAccessToken', () => {
  afterEach(() => {
    nock.cleanAll();
    vi.clearAllMocks();
  });

  it('should get an accessToken by exchanging with code', async () => {
    nock(accessTokenEndpoint).get('').query(true).reply(200, mockedAccessTokenResponse);

    const { accessToken } = await getAccessToken(
      mockedConfig,
      'code',
      'http://localhost:3000/callback'
    );
    expect(accessToken).toEqual('access_token');
  });

  it('throws SocialAuthCodeInvalid error if accessToken not found in response', async () => {
    nock(accessTokenEndpoint)
      .get('')
      .query(true)
      .reply(200, { error: 'invalid_grant', error_description: 'Invalid authorization code' });

    await expect(
      getAccessToken(mockedConfig, 'code', 'http://localhost:3000/callback')
    ).rejects.toThrow(ConnectorError);
  });
});

describe('getUserInfo', () => {
  beforeEach(() => {
    nock(accessTokenEndpoint).get('').query(true).reply(200, mockedAccessTokenResponse);

    nock(openIdEndpoint)
      .get('')
      .query(true)
      .reply(200, `callback(${JSON.stringify(mockedOpenIdAndUnionIdResponse)});`);
  });

  afterEach(() => {
    nock.cleanAll();
    vi.clearAllMocks();
  });

  it('should get valid SocialUserInfo', async () => {
    nock(userInfoEndpoint).get('').query(true).reply(200, mockedUserInfoResponse);

    const connector = await createConnector({ getConfig });
    const socialUserInfo = await connector.getUserInfo(
      {
        code: 'valid_code',
        redirectUri: 'http://localhost:3000/callback',
      },
      vi.fn()
    );

    expect(socialUserInfo).toStrictEqual({
      id: 'unionid',
      avatar: 'https://example.com/example.jpg',
      name: 'nickname',
      rawData: { ...mockedUserInfoResponse, ...mockedOpenIdAndUnionIdResponse },
    });
  });

  it('should get valid SocialUserInfo with redirectUri from connector session', async () => {
    nock(userInfoEndpoint).get('').query(true).reply(200, mockedUserInfoResponse);

    const getSession = vi.fn().mockResolvedValue({ redirectUri: 'http://localhost:3000/callback' });
    const connector = await createConnector({ getConfig });
    const socialUserInfo = await connector.getUserInfo(
      {
        code: 'valid_code',
        state: 'some_state',
      },
      getSession
    );

    expect(getSession).toHaveBeenCalledTimes(1);
    expect(socialUserInfo).toStrictEqual({
      id: 'unionid',
      avatar: 'https://example.com/example.jpg',
      name: 'nickname',
      rawData: { ...mockedUserInfoResponse, ...mockedOpenIdAndUnionIdResponse },
    });
  });

  it('throws SocialAccessTokenInvalid error if remote response code is 403', async () => {
    nock(userInfoEndpoint).get('').query(true).reply(403, {
      ret: 100_013,
      msg: 'access token invalid or expired',
    });

    const connector = await createConnector({ getConfig });
    await expect(
      connector.getUserInfo(
        {
          code: 'code',
          redirectUri: 'http://localhost:3000/callback',
        },
        vi.fn()
      )
    ).rejects.toThrow();
  });

  it('throws General error if ret is not 0', async () => {
    const errorResponse = {
      ret: 100_016,
      msg: 'access token check failed',
    };

    nock(userInfoEndpoint).get('').query(true).reply(200, errorResponse);

    const connector = await createConnector({ getConfig });
    await expect(
      connector.getUserInfo(
        {
          code: 'code',
          redirectUri: 'http://localhost:3000/callback',
        },
        vi.fn()
      )
    ).rejects.toThrow();
  });
});

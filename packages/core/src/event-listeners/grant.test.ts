import type { LogKey } from '@logto/schemas';
import { GrantType, LogResult, token } from '@logto/schemas';
import { errors } from 'oidc-provider';

import RequestError from '#src/errors/RequestError/index.js';
import koaAuditLog from '#src/middleware/koa-audit-log.js';
import { createMockLogContext } from '#src/test-utils/koa-audit-log.js';
import { MockQueries } from '#src/test-utils/tenant.js';
import { stringifyError } from '#src/utils/format.js';
import { createContextWithRouteParameters } from '#src/utils/test-utils.js';

import { grantListener, grantRevocationListener } from './grant.js';

const { jest } = import.meta;

const userId = 'userIdValue';
const sessionId = 'sessionIdValue';
const applicationId = 'applicationIdValue';

const log = createMockLogContext();

const entities = {
  Account: { accountId: userId },
  Session: { jti: sessionId },
  Client: { clientId: applicationId },
};

const baseCallArgs = { applicationId, sessionId, userId };

const cimdClientId = 'https://client.example.com/metadata.json';

const buildCimdContext = () => ({
  ...createContextWithRouteParameters(),
  createLog: log.createLog,
  prependAllLogEntries: log.prependAllLogEntries,
  oidc: {
    entities: { ...entities, Client: { clientId: cimdClientId } },
    params: { grant_type: 'refresh_token' },
  },
  body: { access_token: 'newAccessTokenValue' },
});

const buildUnresolvedClientContext = (params: Record<string, unknown>) => ({
  ...createContextWithRouteParameters(),
  createLog: log.createLog,
  prependAllLogEntries: log.prependAllLogEntries,
  oidc: {
    entities: {},
    params,
  },
  body: { error: 'invalid_client' },
});

const testGrantListener = (
  parameters: { grant_type: string } & Record<string, unknown>,
  body: Record<string, string>,
  expectLogKey: LogKey,
  expectLogTokenTypes: token.TokenType[],
  expectError?: Error
) => {
  const ctx = {
    ...createContextWithRouteParameters(),
    createLog: log.createLog,
    prependAllLogEntries: log.prependAllLogEntries,
    oidc: { entities, params: parameters },
    body,
  };

  // @ts-expect-error pass complex type check to mock ctx directly
  grantListener(ctx, expectError);
  expect(log.createLog).toHaveBeenCalledWith(expectLogKey);
  expect(log.mockAppend).toHaveBeenCalledWith({
    ...baseCallArgs,
    result: expectError && LogResult.Error,
    tokenTypes: expectLogTokenTypes,
    error: expectError && stringifyError(expectError),
    params: parameters,
  });
};

describe('grantSuccessListener', () => {
  afterEach(() => {
    jest.clearAllMocks();
  });

  it('should log type ExchangeTokenBy when grant type is authorization_code', () => {
    testGrantListener(
      { grant_type: 'authorization_code' },
      {
        access_token: 'newAccessTokenValue',
        refresh_token: 'newRefreshTokenValue',
        id_token: 'newIdToken',
      },
      'ExchangeTokenBy.AuthorizationCode',
      [token.TokenType.AccessToken, token.TokenType.RefreshToken, token.TokenType.IdToken]
    );
  });

  it('should log type ExchangeTokenBy when grant type is refresh_code', () => {
    testGrantListener(
      { grant_type: 'refresh_token', refresh_token: 'refreshTokenValue' },
      {
        access_token: 'newAccessTokenValue',
        refresh_token: 'newRefreshTokenValue',
        id_token: 'newIdToken',
      },
      'ExchangeTokenBy.RefreshToken',
      [token.TokenType.AccessToken, token.TokenType.RefreshToken, token.TokenType.IdToken]
    );
  });

  test('issued field should not contain "idToken" when there is no issued idToken', () => {
    testGrantListener(
      { grant_type: 'refresh_token', refresh_token: 'refreshTokenValue' },
      { access_token: 'newAccessTokenValue', refresh_token: 'newRefreshTokenValue' },
      'ExchangeTokenBy.RefreshToken',
      [token.TokenType.AccessToken, token.TokenType.RefreshToken]
    );
  });

  it('should log type ExchangeTokenBy when grant type is client_credentials', () => {
    testGrantListener(
      { grant_type: 'client_credentials' },
      { access_token: 'newAccessTokenValue' },
      'ExchangeTokenBy.ClientCredentials',
      [token.TokenType.AccessToken]
    );
  });

  it('should log type ExchangeTokenBy when grant type is device_code', () => {
    testGrantListener(
      { grant_type: 'urn:ietf:params:oauth:grant-type:device_code' },
      { access_token: 'newAccessTokenValue', refresh_token: 'newRefreshTokenValue' },
      'ExchangeTokenBy.DeviceCode',
      [token.TokenType.AccessToken, token.TokenType.RefreshToken]
    );
  });

  it('should log type ExchangeTokenBy when grant type is unknown', () => {
    testGrantListener(
      { grant_type: 'foo' },
      { access_token: 'newAccessTokenValue' },
      'ExchangeTokenBy.Unknown',
      [token.TokenType.AccessToken]
    );
  });
});

describe('grantSuccessListener with a cimd client identifier', () => {
  afterEach(() => {
    jest.clearAllMocks();
  });

  it('should log a cimd client identifier under the dedicated key', () => {
    const ctx = buildCimdContext();

    // @ts-expect-error pass complex type check to mock ctx directly
    grantListener(ctx);
    expect(log.mockAppend).toHaveBeenCalledWith({
      cimdClientId,
      sessionId,
      userId,
      tokenTypes: [token.TokenType.AccessToken],
      params: { grant_type: 'refresh_token' },
    });
  });
});

describe('grantErrorListener with an unresolved client', () => {
  const error = new Error('client metadata fetch failed');

  afterEach(() => {
    jest.clearAllMocks();
  });

  it('should attribute a cimd-namespace client_id from params when the client is not resolved', () => {
    const params = { grant_type: 'authorization_code', client_id: cimdClientId };
    const ctx = buildUnresolvedClientContext(params);

    // @ts-expect-error pass complex type check to mock ctx directly
    grantListener(ctx, error);
    expect(log.mockAppend).toHaveBeenCalledWith({
      cimdClientId,
      result: LogResult.Error,
      tokenTypes: [],
      error: stringifyError(error),
      params,
    });
  });

  it('should keep an unresolved non-cimd client_id unattributed', () => {
    const params = { grant_type: 'authorization_code', client_id: 'app-typo' };
    const ctx = buildUnresolvedClientContext(params);

    // @ts-expect-error pass complex type check to mock ctx directly
    grantListener(ctx, error);
    expect(log.mockAppend).toHaveBeenCalledWith({
      result: LogResult.Error,
      tokenTypes: [],
      error: stringifyError(error),
      params,
    });
  });

  /**
   * Attribution reads the resolved Client and the explicit `client_id` parameter only; an
   * identifier embedded in authentication material (e.g. `client_assertion.sub`) is not used.
   */
  it('should keep an assertion-only failure unattributed and mask the assertion', () => {
    const params = {
      grant_type: 'authorization_code',
      client_assertion: 'header.payload.signature',
      client_assertion_type: 'urn:ietf:params:oauth:client-assertion-type:jwt-bearer',
    };
    const ctx = buildUnresolvedClientContext(params);

    // @ts-expect-error pass complex type check to mock ctx directly
    grantListener(ctx, error);
    expect(log.mockAppend).toHaveBeenCalledWith({
      result: LogResult.Error,
      tokenTypes: [],
      error: stringifyError(error),
      params: { ...params, client_assertion: '******' },
    });
  });
});

describe('grantErrorListener', () => {
  const errorMessage = 'error ocurred';

  afterEach(() => {
    jest.clearAllMocks();
  });

  it('should log type ExchangeTokenBy when error occurred', () => {
    testGrantListener(
      { grant_type: 'authorization_code' },
      {
        access_token: 'newAccessTokenValue',
        refresh_token: 'newRefreshTokenValue',
        id_token: 'newIdToken',
      },
      'ExchangeTokenBy.AuthorizationCode',
      [token.TokenType.AccessToken, token.TokenType.RefreshToken, token.TokenType.IdToken],
      new Error(errorMessage)
    );
  });

  it('should log unknown grant when error occurred', () => {
    testGrantListener(
      { grant_type: 'foo' },
      { access_token: 'newAccessTokenValue' },
      'ExchangeTokenBy.Unknown',
      [token.TokenType.AccessToken],
      new Error(errorMessage)
    );
  });
});

describe('grantRevocationListener', () => {
  const grantId = 'grantIdValue';
  const tokenValue = 'tokenValue';
  const parameters = { token: tokenValue };

  const client = { clientId: applicationId };
  const accessToken = { accountId: userId };
  const refreshToken = { accountId: userId };

  afterEach(() => {
    jest.clearAllMocks();
  });

  it('should log token types properly', () => {
    const ctx = {
      ...createContextWithRouteParameters(),
      createLog: log.createLog,
      prependAllLogEntries: log.prependAllLogEntries,
      oidc: {
        entities: { Client: client, AccessToken: accessToken },
        params: parameters,
      },
      body: { client_id: applicationId, token: tokenValue },
    };

    // @ts-expect-error pass complex type check to mock ctx directly
    grantRevocationListener(ctx, grantId);
    expect(log.createLog).toHaveBeenCalledWith('RevokeToken');
    expect(log.mockAppend).toHaveBeenCalledWith({
      applicationId,
      userId,
      params: parameters,
      grantId,
      tokenTypes: [token.TokenType.AccessToken],
    });
  });

  it('should log token types properly 2', () => {
    const ctx = {
      ...createContextWithRouteParameters(),
      createLog: log.createLog,
      prependAllLogEntries: log.prependAllLogEntries,
      oidc: {
        entities: {
          Client: client,
          AccessToken: accessToken,
          RefreshToken: refreshToken,
          DeviceCode: 'mock',
        },
        params: parameters,
      },
      body: { client_id: applicationId, token: tokenValue },
    };

    // @ts-expect-error pass complex type check to mock ctx directly
    grantRevocationListener(ctx, grantId);
    expect(log.createLog).toHaveBeenCalledWith('RevokeToken');
    expect(log.mockAppend).toHaveBeenCalledWith({
      applicationId,
      userId,
      params: parameters,
      grantId,
      tokenTypes: [
        token.TokenType.AccessToken,
        token.TokenType.RefreshToken,
        token.TokenType.DeviceCode,
      ],
    });
  });
});

describe('stored token request log entries', () => {
  const insertLog = jest.fn();
  const auditLog = koaAuditLog(new MockQueries({ logs: { insertLog } }));

  const deviceCodeParams = {
    grant_type: GrantType.DeviceCode,
    client_id: applicationId,
    device_code: 'raw-device-code',
  };
  const authorizationCodeParams = {
    grant_type: GrantType.AuthorizationCode,
    client_id: applicationId,
    redirect_uri: 'https://example.com/callback',
    code: 'raw-authorization-code',
    code_verifier: 'raw-code-verifier',
  };
  const clientAssertionParams = {
    grant_type: GrantType.RefreshToken,
    client_id: cimdClientId,
    client_assertion: 'raw-client-assertion',
    client_assertion_type: 'urn:ietf:params:oauth:client-assertion-type:jwt-bearer',
  };

  const storeLog = async (
    params: Record<string, unknown>,
    { error, thrownError }: { error?: Error; thrownError?: Error } = {}
  ): Promise<unknown> => {
    const ctx = { ...createContextWithRouteParameters(), oidc: { entities, params }, body: {} };

    // @ts-expect-error -- the mock context only has the fields the middleware and listener read
    const run = auditLog(ctx, async () => {
      // @ts-expect-error -- partial mock context
      grantListener(ctx, error);

      if (thrownError) {
        throw thrownError;
      }
    });

    await (thrownError ? expect(run).rejects.toBe(thrownError) : run);
    expect(insertLog).toHaveBeenCalledTimes(1);

    return insertLog.mock.calls[0]?.[0];
  };

  afterEach(() => {
    jest.clearAllMocks();
  });

  const maskedDeviceCode = { device_code: '******' };
  const maskedAuthorizationCode = { code: '******', code_verifier: '******' };

  it.each([
    {
      name: 'device code success',
      params: deviceCodeParams,
      masked: maskedDeviceCode,
      error: undefined,
    },
    {
      name: 'pending device code poll',
      params: deviceCodeParams,
      masked: maskedDeviceCode,
      error: new errors.AuthorizationPending(),
    },
    {
      name: 'authorization code success',
      params: authorizationCodeParams,
      masked: maskedAuthorizationCode,
      error: undefined,
    },
    {
      name: 'authorization code error',
      params: authorizationCodeParams,
      masked: maskedAuthorizationCode,
      error: new errors.InvalidGrant('authorization code not found'),
    },
    {
      name: 'client assertion error',
      params: clientAssertionParams,
      masked: { client_assertion: '******' },
      error: new errors.InvalidClientAuth('client authentication failed'),
    },
  ])('masks only the credentials on $name', async ({ params, masked, error }) => {
    const originalParams = { ...params };
    const log = await storeLog(params, { error });

    expect(log).toMatchObject({
      payload: {
        result: error ? LogResult.Error : LogResult.Success,
        params: { ...params, ...masked },
        ...(error && { error: stringifyError(error) }),
      },
    });
    expect(JSON.stringify(log)).not.toContain('raw-');
    expect(params).toEqual(originalParams);
  });

  it('does not show a mask for a parameter that was not sent', async () => {
    const log = await storeLog({ ...authorizationCodeParams, code_verifier: undefined });

    expect(log).toHaveProperty('payload.params.code', '******');
    expect(log).not.toHaveProperty('payload.params.code_verifier', '******');
  });

  it('keeps the code of a request error readable', async () => {
    const requestError = new RequestError('oidc.invalid_grant');
    const log = await storeLog(authorizationCodeParams, { thrownError: requestError });

    expect(log).toHaveProperty('payload.error.code', 'oidc.invalid_grant');
    expect(JSON.stringify(log)).not.toContain('raw-');
  });
});

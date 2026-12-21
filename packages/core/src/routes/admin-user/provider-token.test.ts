import {
  PredefinedScope,
  ConnectorType,
  ManagementApiScope,
  readOnlyAccessHeader,
  type SocialTokenSetSecret,
  SecretType,
} from '@logto/schemas';
import { type Nullable } from '@silverhand/essentials';
import Sinon from 'sinon';

import { mockUser, mockConnector, mockMetadata, mockLogtoConnector } from '#src/__mocks__/index.js';
import { EnvSet } from '#src/env-set/index.js';
import RequestError, { RateLimitRequestError } from '#src/errors/RequestError/index.js';
import koaErrorHandler from '#src/middleware/koa-error-handler.js';
import koaI18next from '#src/middleware/koa-i18next.js';
import koaReadOnlyAccess from '#src/middleware/koa-read-only-access.js';
import { resetDevFeaturesEnabled, setDevFeaturesEnabled } from '#src/test-utils/dev-features.js';
import { MockTenant } from '#src/test-utils/tenant.js';
import { encryptTokenResponse } from '#src/utils/secret-encryption.js';
import { createRequester } from '#src/utils/test-utils.js';

import providerTokenRoutes from './provider-token.js';

const { jest } = import.meta;
const url = '/users/alice/social-connectors/connector/access-token';
const connector = {
  ...mockLogtoConnector,
  type: ConnectorType.Social as const,
  dbEntry: { ...mockConnector, enableTokenStorage: true },
  metadata: { ...mockMetadata, target: 'github', isTokenStorageSupported: true },
};

const setup = (scopes: string[] = [PredefinedScope.All], type: 'app' | 'user' = 'app') => {
  const { tokenSecret, metadata } = encryptTokenResponse({
    access_token: 'provider-access',
    refresh_token: 'provider-refresh',
    id_token: 'provider-id',
    token_type: 'bearer',
  });
  const secret: SocialTokenSetSecret = {
    ...tokenSecret,
    metadata,
    type: SecretType.FederatedTokenSet,
    id: 'secret',
    tenantId: 'tenant',
    userId: 'alice',
    identityId: '123',
    target: 'github',
    connectorId: 'connector',
    createdAt: 0,
    updatedAt: 0,
  };
  const findSecret = jest.fn(async (): Promise<Nullable<SocialTokenSetSecret>> => secret);
  const hasGrant = jest.fn(async () => true);
  const findUser = jest.fn(async () => ({
    ...mockUser,
    id: 'alice',
    identities: { github: { userId: '123', details: {} } },
  }));
  const getConnector = jest.fn(async () => connector);
  const insertLog = jest.fn();
  const tenant = new MockTenant(
    undefined,
    {
      applicationProviderTokenGrants: { has: hasGrant },
      users: { findUserById: findUser },
      secrets: { findSocialTokenSetSecretByUserIdAndTarget: findSecret },
      logs: { insertLog },
    },
    undefined,
    { socials: { getConnector } }
  );
  const request = createRequester({
    tenantContext: tenant,
    middlewares: [koaI18next(), koaErrorHandler()],
    authedRoutes: [
      (router) => {
        router.use(async (ctx, next) => {
          ctx.auth = {
            id: 'worker',
            type,
            scopes: new Set(scopes),
            isManagementApi: true,
          };
          return next();
        });
        router.use(koaReadOnlyAccess());
      },
      providerTokenRoutes,
    ],
  });
  return {
    retrieveAccessToken: jest.spyOn(tenant.libraries.providerTokens, 'retrieveAccessToken'),
    get: () => request.get(url),
    findSecret,
    hasGrant,
    getConnector,
    findUser,
    insertLog,
    secret,
  };
};

beforeEach(() => {
  Sinon.stub(EnvSet, 'values').value({
    ...EnvSet.values,
    secretVaultKek: Buffer.alloc(32).toString('base64'),
  });
});
afterEach(() => {
  resetDevFeaturesEnabled();
  Sinon.restore();
});

it('returns only the access token and public metadata, and audits the caller, subject and connector', async () => {
  const { get, findSecret, insertLog } = setup();
  const response = await get();
  expect(response.status).toBe(200);
  expect(response.headers['cache-control']).toBe('no-store');
  expect(response.body).toEqual({
    access_token: 'provider-access',
    identity_id: '123',
    token_type: 'bearer',
  });
  expect(findSecret).toHaveBeenCalledWith('alice', 'github', {
    connectorId: 'connector',
    identityId: '123',
  });
  expect(insertLog.mock.calls[0]?.[0]).toMatchObject({
    key: 'ProviderToken.Retrieve',
    payload: {
      result: 'Success',
      api: 'management',
      method: 'GET',
      applicationId: 'worker',
      userId: 'alice',
      connectorId: 'connector',
    },
  });
  expect(JSON.stringify(insertLog.mock.calls)).not.toMatch(/provider-(?:access|refresh|id)/);
});

it.each([
  { type: 'app', scope: ManagementApiScope.ReadUsers },
  { type: 'user', scope: PredefinedScope.All },
] as const)(
  'rejects a $type token with $scope before reading grants or secrets',
  async ({ type, scope }) => {
    const { get, hasGrant, findSecret } = setup([scope], type);
    await get().expect(403);
    expect(hasGrant).not.toHaveBeenCalled();
    expect(findSecret).not.toHaveBeenCalled();
  }
);

it('denies read-only credential access before reading grants or secrets and audits the denial', async () => {
  const { get, hasGrant, findSecret, insertLog } = setup();
  await get().set(readOnlyAccessHeader, 'true').expect(403);
  expect(findSecret).not.toHaveBeenCalled();
  expect(hasGrant).not.toHaveBeenCalled();
  expect(insertLog).toHaveBeenCalledTimes(1);
  expect(insertLog.mock.calls[0]?.[0]).toMatchObject({
    key: 'ProviderToken.Retrieve',
    payload: { api: 'management', result: 'Error', error: { code: 'auth.read_only_access' } },
  });
});

it('returns a retry delay only for refresh contention', async () => {
  const { get, retrieveAccessToken, findSecret } = setup();
  retrieveAccessToken
    .mockRejectedValueOnce(new RateLimitRequestError('request.rate_limited', 1))
    .mockRejectedValueOnce(
      new RequestError({ code: 'connector.social_provider_unreachable', status: 502 })
    );
  const busy = await get().expect(429).expect('Retry-After', '1');
  expect(busy.body).toHaveProperty('code', 'request.rate_limited');
  const upstream = await get().expect(502);
  expect(upstream.headers).not.toHaveProperty('retry-after');

  // A 429 outside the rate limit group carries no known retry delay, even though it shares the
  // status and the code.
  findSecret.mockRejectedValueOnce(new RequestError({ code: 'request.rate_limited', status: 429 }));
  const unrelated = await get().expect(429);
  expect(unrelated.headers).not.toHaveProperty('retry-after');
});

it('requires explicit connector opt-in', async () => {
  const { get, hasGrant, findSecret, insertLog } = setup();
  hasGrant.mockResolvedValueOnce(false);
  await get().expect(403);
  expect(hasGrant).toHaveBeenCalledWith('worker', 'connector');
  expect(insertLog.mock.calls[0]?.[0].payload).not.toHaveProperty('userId');
  expect(findSecret).not.toHaveBeenCalled();
});

it('rejects suspended users before reading credentials', async () => {
  const { get, findUser, findSecret, insertLog } = setup();
  findUser.mockResolvedValueOnce({ ...(await findUser()), isSuspended: true });
  await get().expect(403);
  expect(findSecret).not.toHaveBeenCalled();
  expect(insertLog.mock.calls[0]?.[0]).toMatchObject({
    payload: { result: 'Error', userId: 'alice' },
  });
});

it('returns the currently linked provider identity after relinking', async () => {
  const { get, findUser, findSecret, secret } = setup();
  findUser.mockResolvedValueOnce({
    ...mockUser,
    id: 'alice',
    identities: { github: { userId: '456', details: {} } },
  });
  findSecret.mockResolvedValueOnce({ ...secret, identityId: '456' });
  const response = await get().expect(200);
  expect(findSecret).toHaveBeenCalledWith('alice', 'github', {
    connectorId: 'connector',
    identityId: '456',
  });
  expect(response.body.identity_id).toBe('456');
});

it('rejects disabled token storage and missing vault records', async () => {
  const { get, getConnector, findSecret } = setup();
  getConnector.mockResolvedValueOnce({
    ...connector,
    dbEntry: { ...connector.dbEntry, enableTokenStorage: false },
  });
  await get().expect(422);
  expect(findSecret).not.toHaveBeenCalled();
  findSecret.mockResolvedValueOnce(null);
  await get().expect(404);
});

it('does not mount without dev features', async () => {
  setDevFeaturesEnabled(false);
  const { get, findSecret } = setup();
  await get().expect(404);
  expect(findSecret).not.toHaveBeenCalled();
});

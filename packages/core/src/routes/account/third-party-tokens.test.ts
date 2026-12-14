import { UserScope } from '@logto/core-kit';
import { SecretType } from '@logto/schemas';
import { pickDefault } from '@logto/shared/esm';

import { mockUser } from '#src/__mocks__/index.js';
import RequestError, { RateLimitRequestError } from '#src/errors/RequestError/index.js';
import koaErrorHandler from '#src/middleware/koa-error-handler.js';
import koaI18next from '#src/middleware/koa-i18next.js';
import type Libraries from '#src/tenants/Libraries.js';
import type Queries from '#src/tenants/Queries.js';
import { resetDevFeaturesEnabled, setDevFeaturesEnabled } from '#src/test-utils/dev-features.js';
import { MockTenant, type Partial2 } from '#src/test-utils/tenant.js';
import { createRequester } from '#src/utils/test-utils.js';

const { jest } = import.meta;

const assertFirstPartyClient = jest.fn(async () => true);
jest.unstable_mockModule('#src/utils/assert-first-party-client.js', () => ({
  assertFirstPartyClient,
}));

const rejectAsThirdParty = () => {
  assertFirstPartyClient.mockRejectedValueOnce(
    new RequestError({ code: 'auth.third_party_application_forbidden', status: 403 })
  );
};

const findSocialTokenSetSecretByUserIdAndTarget = jest.fn(
  async (): ReturnType<Queries['secrets']['findSocialTokenSetSecretByUserIdAndTarget']> => null
);
const findEnterpriseSsoTokenSetSecretByUserIdAndConnectorId = jest.fn(
  async (): ReturnType<
    Queries['secrets']['findEnterpriseSsoTokenSetSecretByUserIdAndConnectorId']
  > => null
);
const insertLog = jest.fn<Promise<void>, Parameters<Queries['logs']['insertLog']>>();

const mockedQueries = {
  logs: { insertLog },
  secrets: {
    findSocialTokenSetSecretByUserIdAndTarget,
    findEnterpriseSsoTokenSetSecretByUserIdAndConnectorId,
  },
  users: {
    findUserByIdentity: jest.fn(),
  },
} satisfies Partial2<Queries>;

const mockedLibraries = {
  providerTokens: {
    retrieveAccessToken: jest.fn(async () => ({
      access_token: 'access-token',
      identity_id: 'identity',
    })),
  },
  socials: {
    upsertSocialTokenSetSecret: jest.fn(),
  },
} satisfies Partial2<Libraries>;

const thirdPartyTokensRoutes = await pickDefault(import('./third-party-tokens.js'));

describe('account third-party token route authorization', () => {
  const tenantContext = new MockTenant(undefined, mockedQueries, undefined, mockedLibraries);

  const buildRequester = (scopes: Set<string>, clientId?: string) =>
    createRequester({
      middlewares: [koaI18next(), koaErrorHandler()],
      authedRoutes: [
        (router) => {
          router.use(async (ctx, next) => {
            ctx.auth = { ...ctx.auth, id: mockUser.id, identityVerified: true, scopes, clientId };
            return next();
          });
        },
        thirdPartyTokensRoutes as never,
      ],
      tenantContext,
    });

  afterEach(() => {
    resetDevFeaturesEnabled();
    jest.clearAllMocks();
  });

  it('keeps retrieval available without auditing when dev features are disabled', async () => {
    setDevFeaturesEnabled(false);
    const request = buildRequester(new Set([UserScope.Identities]));
    await request.get('/my-account/identities/google/access-token').expect(404);
    expect(findSocialTokenSetSecretByUserIdAndTarget).toHaveBeenCalledWith(mockUser.id, 'google');
    expect(insertLog).not.toHaveBeenCalled();
  });

  describe('without the identities scope (openid only)', () => {
    const request = buildRequester(new Set(['openid']));

    it('rejects GET social access-token and does not read the stored secret', async () => {
      const response = await request.get('/my-account/identities/google/access-token');

      expect(response.status).toBe(403);
      expect(response.body).toHaveProperty('code', 'auth.forbidden');
      expect(findSocialTokenSetSecretByUserIdAndTarget).not.toHaveBeenCalled();
    });

    it('rejects GET enterprise SSO access-token and does not read the stored secret', async () => {
      const response = await request.get('/my-account/sso-identities/sso-conn/access-token');

      expect(response.status).toBe(403);
      expect(response.body).toHaveProperty('code', 'auth.forbidden');
      expect(findEnterpriseSsoTokenSetSecretByUserIdAndConnectorId).not.toHaveBeenCalled();
    });

    it('rejects PUT social access-token before any verification work', async () => {
      const response = await request
        .put('/my-account/identities/google/access-token')
        .send({ verificationRecordId: 'mock-verification-record-id' });

      expect(response.status).toBe(403);
      expect(response.body).toHaveProperty('code', 'auth.forbidden');
    });
  });

  describe('with the identities scope', () => {
    const request = buildRequester(new Set(['openid', UserScope.Identities]));

    it('audits a malformed token update before validation rejects it', async () => {
      await request.put('/my-account/identities/google/access-token').send({}).expect(400);
      expect(insertLog).toHaveBeenCalledTimes(1);
      expect(insertLog.mock.calls[0]?.[0]).toMatchObject({
        key: 'ProviderToken.Retrieve',
        payload: {
          api: 'account',
          method: 'PUT',
          target: 'google',
          result: 'Error',
          error: { code: 'guard.invalid_input' },
        },
      });
    });

    it('passes the scope gate for GET social access-token', async () => {
      const response = await request.get('/my-account/identities/google/access-token');

      // No stored secret in this test, so the handler proceeds past the scope gate to a 404.
      expect(response.status).toBe(404);
      expect(findSocialTokenSetSecretByUserIdAndTarget).toHaveBeenCalledWith(mockUser.id, 'google');
    });

    it.each(['identities/google', 'sso-identities/sso-conn'])(
      'returns the retry delay when refresh is busy for %s',
      async (path) => {
        const secret = {
          id: 'secret',
          tenantId: 'tenant',
          type: SecretType.FederatedTokenSet as const,
          userId: mockUser.id,
          identityId: 'identity',
          encryptedDek: Buffer.alloc(0),
          iv: Buffer.alloc(0),
          authTag: Buffer.alloc(0),
          ciphertext: Buffer.alloc(0),
          metadata: { hasRefreshToken: true },
          createdAt: 0,
          updatedAt: 0,
        };
        if (path === 'identities/google') {
          findSocialTokenSetSecretByUserIdAndTarget.mockResolvedValueOnce({
            ...secret,
            connectorId: 'google',
            target: 'google',
          });
        } else {
          findEnterpriseSsoTokenSetSecretByUserIdAndConnectorId.mockResolvedValueOnce({
            ...secret,
            ssoConnectorId: 'sso-conn',
            issuer: 'https://idp.example.com',
          });
        }
        mockedLibraries.providerTokens.retrieveAccessToken.mockRejectedValueOnce(
          new RateLimitRequestError('request.rate_limited', 1)
        );
        const response = await request
          .get('/my-account/' + path + '/access-token')
          .expect(429)
          .expect('Retry-After', '1');
        expect(response.body).toHaveProperty('code', 'request.rate_limited');
        expect(insertLog).toHaveBeenCalledTimes(1);
        expect(insertLog.mock.calls[0]?.[0]).toMatchObject({
          key: 'ProviderToken.Retrieve',
          payload: {
            api: 'account',
            method: 'GET',
            result: 'Error',
            userId: mockUser.id,
            ...(path === 'identities/google' ? { target: 'google' } : { connectorId: 'sso-conn' }),
            error: { code: 'request.rate_limited' },
          },
        });
      }
    );

    it.each([true, false])(
      'returns SSO token identity metadata and audits only with dev features (%s)',
      async (enabled) => {
        setDevFeaturesEnabled(enabled);
        findEnterpriseSsoTokenSetSecretByUserIdAndConnectorId.mockResolvedValueOnce({
          id: 'secret',
          tenantId: 'tenant',
          type: SecretType.FederatedTokenSet,
          userId: mockUser.id,
          ssoConnectorId: 'sso-conn',
          issuer: 'https://issuer.example',
          identityId: 'identity',
          encryptedDek: Buffer.alloc(0),
          iv: Buffer.alloc(0),
          authTag: Buffer.alloc(0),
          ciphertext: Buffer.alloc(0),
          metadata: { hasRefreshToken: true },
          createdAt: 0,
          updatedAt: 0,
        });
        const client = buildRequester(new Set([UserScope.Identities]), 'first-party');
        await client
          .get('/my-account/sso-identities/sso-conn/access-token')
          .expect(
            200,
            enabled
              ? { access_token: 'access-token', identity_id: 'identity' }
              : { access_token: 'access-token' }
          );
        if (!enabled) {
          expect(insertLog).not.toHaveBeenCalled();
          return;
        }
        expect(insertLog).toHaveBeenCalledTimes(1);
        expect(insertLog.mock.calls[0]?.[0]).toMatchObject({
          key: 'ProviderToken.Retrieve',
          payload: {
            api: 'account',
            method: 'GET',
            result: 'Success',
            userId: mockUser.id,
            applicationId: 'first-party',
            connectorId: 'sso-conn',
          },
        });
        expect(JSON.stringify(insertLog.mock.calls)).not.toContain('access-token');
      }
    );

    it.each([
      new RequestError(
        { code: 'secrets.third_party_token_set.access_token_expired', status: 401 },
        { detail: 'provider-credential' }
      ),
      new Error('unexpected provider-credential'),
    ])('keeps provider error details out of the audit log', async (error) => {
      findEnterpriseSsoTokenSetSecretByUserIdAndConnectorId.mockRejectedValueOnce(error);
      await request
        .get('/my-account/sso-identities/sso-conn/access-token')
        .expect(error instanceof RequestError ? 401 : 500);
      expect(insertLog).toHaveBeenCalledTimes(1);
      const payload = insertLog.mock.calls[0]?.[0].payload;
      expect(payload).toMatchObject({ result: 'Error', connectorId: 'sso-conn' });
      expect(payload?.error).toEqual(
        error instanceof RequestError ? { code: error.code } : undefined
      );
      expect(JSON.stringify(payload)).not.toContain('provider-credential');
    });

    it('passes the scope gate for GET enterprise SSO access-token', async () => {
      const response = await request.get('/my-account/sso-identities/sso-conn/access-token');

      expect(response.status).toBe(404);
      expect(findEnterpriseSsoTokenSetSecretByUserIdAndConnectorId).toHaveBeenCalledWith(
        mockUser.id,
        'sso-conn'
      );
    });
  });

  describe('from a third-party application', () => {
    const request = buildRequester(
      new Set(['openid', UserScope.Identities]),
      'third-party-application'
    );

    it('rejects GET social access-token and does not read the stored secret', async () => {
      rejectAsThirdParty();

      const response = await request.get('/my-account/identities/google/access-token');

      expect(response.status).toBe(403);
      expect(response.body).toHaveProperty('code', 'auth.third_party_application_forbidden');
      expect(findSocialTokenSetSecretByUserIdAndTarget).not.toHaveBeenCalled();
    });

    it('rejects GET enterprise SSO access-token and does not read the stored secret', async () => {
      rejectAsThirdParty();

      const response = await request.get('/my-account/sso-identities/sso-conn/access-token');

      expect(response.status).toBe(403);
      expect(response.body).toHaveProperty('code', 'auth.third_party_application_forbidden');
      expect(findEnterpriseSsoTokenSetSecretByUserIdAndConnectorId).not.toHaveBeenCalled();
    });

    it('rejects PUT social access-token before any verification work', async () => {
      rejectAsThirdParty();

      const response = await request
        .put('/my-account/identities/google/access-token')
        .send({ verificationRecordId: 'mock-verification-record-id' });

      expect(response.status).toBe(403);
      expect(response.body).toHaveProperty('code', 'auth.third_party_application_forbidden');
    });

    it('passes the client to the first-party assertion', async () => {
      await request.get('/my-account/identities/google/access-token');

      expect(assertFirstPartyClient).toHaveBeenCalledWith(
        expect.any(Object),
        'third-party-application'
      );
    });
  });
});

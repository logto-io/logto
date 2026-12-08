import { defaultManagementApi, ManagementApiScope } from '@logto/schemas';
import { createMockUtils, pickDefault } from '@logto/shared/esm';
import { exportJWK, generateKeyPair, SignJWT } from 'jose';
import type { Context } from 'koa';
import type { IRouterParamContext } from 'koa-router';
import Sinon from 'sinon';

import RequestError from '#src/errors/RequestError/index.js';
import { resetDevFeaturesEnabled, setDevFeaturesEnabled } from '#src/test-utils/dev-features.js';
import { mockEnvSet } from '#src/test-utils/env-set.js';
import { createContextWithRouteParameters } from '#src/utils/test-utils.js';

import type { WithAuthContext } from './index.js';

const { jest } = import.meta;
const { mockEsmWithActual } = createMockUtils(jest);

await mockEsmWithActual('./utils.js', () => ({
  getAdminTenantTokenValidationSet: jest.fn().mockResolvedValue({
    keys: [],
    issuer: ['https://admin.logto.app/oidc'],
  }),
}));

const koaAuth = await pickDefault(import('./index.js'));

const managementApiAudience = defaultManagementApi.resource.indicator;

const createBearerCtx = (token: string): WithAuthContext<Context & IRouterParamContext> => {
  const baseCtx = createContextWithRouteParameters();

  return {
    ...baseCtx,
    request: {
      ...baseCtx.request,
      headers: {
        ...baseCtx.request.headers,
        authorization: `Bearer ${token}`,
      },
    },
    auth: {
      type: 'user',
      id: '',
      scopes: new Set(),
    },
  };
};

const { privateKey, publicKey } = await generateKeyPair('ES256');
const publicJwk = { ...(await exportJWK(publicKey)), kid: 'test-key', alg: 'ES256' };
const originalOidc = mockEnvSet.oidc;

const signToken = async ({
  issuer = mockEnvSet.oidc.issuer,
  audience,
  scope = ManagementApiScope.ReadUsers,
}: {
  issuer?: string;
  audience: string;
  scope?: string;
}) =>
  new SignJWT({ client_id: 'm2m-app', scope })
    .setProtectedHeader({ alg: 'ES256', kid: 'test-key' })
    .setIssuer(issuer)
    .setSubject('m2m-app')
    .setAudience(audience)
    .setIssuedAt()
    .setExpirationTime('5m')
    .sign(privateKey);

describe('koaAuth real JWT audience and issuer verification', () => {
  const next = jest.fn();

  beforeAll(() => {
    Sinon.stub(mockEnvSet, 'oidc').get(() => ({
      ...originalOidc,
      publicJwks: [publicJwk],
    }));
  });

  afterAll(() => {
    Sinon.restore();
  });

  beforeEach(() => {
    next.mockClear();
    setDevFeaturesEnabled(true);
  });

  afterEach(() => {
    resetDevFeaturesEnabled();
  });

  it('rejects a signed M2M token carrying a Management API scope name when issued for another audience', async () => {
    const token = await signToken({ audience: 'https://api.customer.example.com' });

    await expect(
      koaAuth(mockEnvSet, managementApiAudience, { isManagementApi: true })(
        createBearerCtx(token),
        next
      )
    ).rejects.toMatchObject(new RequestError({ code: 'auth.unauthorized', status: 401 }));
    expect(next).not.toHaveBeenCalled();
  });

  it('rejects a signed M2M token for the Management API audience when issued by an untrusted issuer', async () => {
    const token = await signToken({
      issuer: 'https://untrusted.example.com/oidc',
      audience: managementApiAudience,
    });

    await expect(
      koaAuth(mockEnvSet, managementApiAudience, { isManagementApi: true })(
        createBearerCtx(token),
        next
      )
    ).rejects.toMatchObject(new RequestError({ code: 'auth.unauthorized', status: 401 }));
    expect(next).not.toHaveBeenCalled();
  });

  it('admits a signed M2M token matching both tenant issuer and Management API audience', async () => {
    const token = await signToken({ audience: managementApiAudience });
    const ctx = createBearerCtx(token);

    await koaAuth(mockEnvSet, managementApiAudience, { isManagementApi: true })(ctx, next);

    expect(next).toHaveBeenCalledTimes(1);
    expect(ctx.auth).toEqual({
      type: 'app',
      id: 'm2m-app',
      scopes: new Set([ManagementApiScope.ReadUsers]),
      isManagementApi: true,
    });
  });
});

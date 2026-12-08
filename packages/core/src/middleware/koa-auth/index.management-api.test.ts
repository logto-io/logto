import {
  adminTenantId,
  defaultManagementApi,
  ManagementApiScope,
  PredefinedScope,
} from '@logto/schemas';
import { createMockUtils, pickDefault } from '@logto/shared/esm';
import type { Context } from 'koa';
import Router, { type IRouterParamContext } from 'koa-router';

import { EnvSet } from '#src/env-set/index.js';
import RequestError from '#src/errors/RequestError/index.js';
import { resetDevFeaturesEnabled, setDevFeaturesEnabled } from '#src/test-utils/dev-features.js';
import { mockEnvSet } from '#src/test-utils/env-set.js';
import { createContextWithRouteParameters } from '#src/utils/test-utils.js';

import type { WithAuthContext } from './index.js';

const { jest } = import.meta;
const { mockEsmWithActual, mockEsm } = createMockUtils(jest);

await mockEsmWithActual('./utils.js', () => ({
  getAdminTenantTokenValidationSet: jest.fn().mockResolvedValue({
    keys: [],
    issuer: ['https://admin.logto.app/oidc'],
  }),
}));

const mockJwkSet = Symbol('mock-jwk-set');
const { jwtVerify } = mockEsm('jose', () => ({
  createLocalJWKSet: jest.fn(() => mockJwkSet),
  jwtVerify: jest.fn(),
}));

const { default: koaAuth, isKoaAuthMiddleware } = await import('./index.js').then(
  async (module) => ({
    default: await pickDefault(Promise.resolve(module)),
    isKoaAuthMiddleware: module.isKoaAuthMiddleware,
  })
);

const audience = defaultManagementApi.resource.indicator;
const forbiddenError = new RequestError({ code: 'auth.forbidden', status: 403 });

const createBearerCtx = (): WithAuthContext<Context & IRouterParamContext> => {
  const baseCtx = createContextWithRouteParameters();

  return {
    ...baseCtx,
    request: {
      ...baseCtx.request,
      headers: {
        ...baseCtx.request.headers,
        authorization: 'Bearer access_token',
      },
    },
    auth: {
      type: 'user',
      id: '',
      scopes: new Set(),
    },
  };
};

describe('koaAuth fine-grained Management API admission', () => {
  const next = jest.fn();

  beforeEach(() => {
    next.mockClear();
    jwtVerify.mockReset();
    setDevFeaturesEnabled(true);
  });

  afterEach(() => {
    resetDevFeaturesEnabled();
  });

  it('preserves the `authMiddleware` function name for OpenAPI and route inspection', () => {
    const router = new Router<unknown, WithAuthContext>();
    router.use(koaAuth(mockEnvSet, audience, { isManagementApi: true }));
    expect(
      router.stack.some((layer) =>
        layer.stack.some((middleware) => isKoaAuthMiddleware(middleware))
      )
    ).toBe(true);
  });

  it('admits a tenant-local M2M token carrying a recognized ManagementApiScope when dev features are enabled', async () => {
    jwtVerify.mockResolvedValueOnce({
      payload: {
        iss: mockEnvSet.oidc.issuer,
        sub: 'm2m-app',
        client_id: 'm2m-app',
        scope: `  ${ManagementApiScope.ReadUsers}   ${ManagementApiScope.ReadRoles}  `,
      },
    });

    const ctx = createBearerCtx();
    await koaAuth(mockEnvSet, audience, { isManagementApi: true })(ctx, next);

    expect(jwtVerify).toHaveBeenCalledWith('access_token', mockJwkSet, {
      issuer: [mockEnvSet.oidc.issuer, 'https://admin.logto.app/oidc'],
      audience,
    });
    expect(next).toHaveBeenCalledTimes(1);
    expect(ctx.auth).toEqual({
      type: 'app',
      id: 'm2m-app',
      scopes: new Set([ManagementApiScope.ReadUsers, ManagementApiScope.ReadRoles]),
      isManagementApi: true,
    });
  });

  it('admits a tenant-local M2M token carrying at least one recognized ManagementApiScope alongside custom scopes', async () => {
    jwtVerify.mockResolvedValueOnce({
      payload: {
        iss: mockEnvSet.oidc.issuer,
        sub: 'm2m-app',
        client_id: 'm2m-app',
        scope: `custom:ignored ${ManagementApiScope.CreateSubjectTokens}`,
      },
    });

    const ctx = createBearerCtx();
    await koaAuth(mockEnvSet, audience, { isManagementApi: true })(ctx, next);

    expect(jwtVerify).toHaveBeenCalledWith('access_token', mockJwkSet, {
      issuer: [mockEnvSet.oidc.issuer, 'https://admin.logto.app/oidc'],
      audience,
    });
    expect(next).toHaveBeenCalledTimes(1);
    expect(ctx.auth).toEqual({
      type: 'app',
      id: 'm2m-app',
      scopes: new Set(['custom:ignored', ManagementApiScope.CreateSubjectTokens]),
      isManagementApi: true,
    });
  });

  it('rejects scoped M2M tokens with 403 when dev features are disabled', async () => {
    setDevFeaturesEnabled(false);
    jwtVerify.mockResolvedValueOnce({
      payload: {
        iss: mockEnvSet.oidc.issuer,
        sub: 'm2m-app',
        client_id: 'm2m-app',
        scope: ManagementApiScope.ReadUsers,
      },
    });

    const ctx = createBearerCtx();
    await expect(
      koaAuth(mockEnvSet, audience, { isManagementApi: true })(ctx, next)
    ).rejects.toMatchError(forbiddenError);
    expect(next).not.toHaveBeenCalled();
  });

  it('rejects scoped M2M tokens with 403 when isManagementApi is false (e.g. /me router)', async () => {
    jwtVerify.mockResolvedValueOnce({
      payload: {
        iss: mockEnvSet.oidc.issuer,
        sub: 'm2m-app',
        client_id: 'm2m-app',
        scope: ManagementApiScope.ReadUsers,
      },
    });

    const ctx = createBearerCtx();
    await expect(koaAuth(mockEnvSet, audience)(ctx, next)).rejects.toMatchError(forbiddenError);
    expect(next).not.toHaveBeenCalled();
  });

  it('keeps the admin tenant all-only even when dev features and isManagementApi are enabled', async () => {
    const adminEnvSet = new EnvSet(adminTenantId, EnvSet.values.dbUrl);
    await adminEnvSet.load();

    jwtVerify.mockResolvedValueOnce({
      payload: {
        iss: adminEnvSet.oidc.issuer,
        sub: 'm2m-app',
        client_id: 'm2m-app',
        scope: ManagementApiScope.ReadUsers,
      },
    });

    const ctx = createBearerCtx();
    await expect(
      koaAuth(adminEnvSet, audience, { isManagementApi: true })(ctx, next)
    ).rejects.toMatchError(forbiddenError);

    jwtVerify.mockResolvedValueOnce({
      payload: {
        iss: adminEnvSet.oidc.issuer,
        sub: 'm2m-app',
        client_id: 'm2m-app',
        scope: PredefinedScope.All,
      },
    });

    const adminAllCtx = createBearerCtx();
    await koaAuth(adminEnvSet, audience, { isManagementApi: true })(adminAllCtx, next);
    expect(jwtVerify).toHaveBeenLastCalledWith('access_token', mockJwkSet, {
      issuer: [adminEnvSet.oidc.issuer],
      audience,
    });
    expect(adminAllCtx.auth).toEqual({
      type: 'app',
      id: 'm2m-app',
      scopes: new Set([PredefinedScope.All]),
      isManagementApi: true,
    });
  });

  it('rejects scoped M2M tokens issued by the admin tenant, while still admitting admin-issued `all` tokens', async () => {
    jwtVerify.mockResolvedValueOnce({
      payload: {
        iss: 'https://admin.logto.app/oidc',
        sub: 'm2m-app',
        client_id: 'm2m-app',
        scope: ManagementApiScope.ReadUsers,
      },
    });

    await expect(
      koaAuth(mockEnvSet, audience, { isManagementApi: true })(createBearerCtx(), next)
    ).rejects.toMatchError(forbiddenError);

    jwtVerify.mockResolvedValueOnce({
      payload: {
        iss: 'https://admin.logto.app/oidc',
        sub: 'console-user',
        client_id: 'admin-console',
        scope: PredefinedScope.All,
      },
    });

    const ctx = createBearerCtx();
    await koaAuth(mockEnvSet, audience, { isManagementApi: true })(ctx, next);
    expect(ctx.auth).toEqual({
      type: 'user',
      id: 'console-user',
      scopes: new Set([PredefinedScope.All]),
      isManagementApi: true,
    });
  });

  it('rejects scoped tokens with missing issuer, user identity, or non-string client_id', async () => {
    const payloads = [
      { sub: 'm2m-app', client_id: 'm2m-app', scope: ManagementApiScope.ReadUsers },
      {
        iss: mockEnvSet.oidc.issuer,
        sub: 'user-1',
        client_id: 'app-1',
        scope: ManagementApiScope.ReadUsers,
      },
      {
        iss: mockEnvSet.oidc.issuer,
        sub: 'user-1',
        scope: ManagementApiScope.ReadUsers,
      },
      {
        iss: mockEnvSet.oidc.issuer,
        sub: 'm2m-app',
        client_id: 123,
        scope: ManagementApiScope.ReadUsers,
      },
    ];

    for (const payload of payloads) {
      jwtVerify.mockResolvedValueOnce({ payload });
      // eslint-disable-next-line no-await-in-loop -- sequential verification per invalid payload variant
      await expect(
        koaAuth(mockEnvSet, audience, { isManagementApi: true })(createBearerCtx(), next)
      ).rejects.toMatchError(forbiddenError);
    }
  });

  it('rejects scoped M2M tokens with non-empty organization_id and allows empty/null organization_id', async () => {
    jwtVerify.mockResolvedValueOnce({
      payload: {
        iss: mockEnvSet.oidc.issuer,
        sub: 'm2m-app',
        client_id: 'm2m-app',
        organization_id: 'org-1',
        scope: ManagementApiScope.ReadUsers,
      },
    });

    await expect(
      koaAuth(mockEnvSet, audience, { isManagementApi: true })(createBearerCtx(), next)
    ).rejects.toMatchError(forbiddenError);

    for (const organizationId of ['', null]) {
      jwtVerify.mockResolvedValueOnce({
        payload: {
          iss: mockEnvSet.oidc.issuer,
          sub: 'm2m-app',
          client_id: 'm2m-app',
          organization_id: organizationId,
          scope: ManagementApiScope.ReadUsers,
        },
      });

      const ctx = createBearerCtx();
      // eslint-disable-next-line no-await-in-loop -- sequential verification per benign organization_id value
      await koaAuth(mockEnvSet, audience, { isManagementApi: true })(ctx, next);
      expect(ctx.auth).toEqual({
        type: 'app',
        id: 'm2m-app',
        scopes: new Set([ManagementApiScope.ReadUsers]),
        isManagementApi: true,
      });
    }
  });

  it('rejects scoped M2M tokens with empty or unrecognized scopes with 403', async () => {
    for (const scope of ['', '   ', 'unknown:scope another:scope']) {
      jwtVerify.mockResolvedValueOnce({
        payload: {
          iss: mockEnvSet.oidc.issuer,
          sub: 'm2m-app',
          client_id: 'm2m-app',
          scope,
        },
      });

      // eslint-disable-next-line no-await-in-loop -- sequential verification per scope string
      await expect(
        koaAuth(mockEnvSet, audience, { isManagementApi: true })(createBearerCtx(), next)
      ).rejects.toMatchError(forbiddenError);
    }
  });

  it('preserves 401 when JWT verification fails or sub is missing', async () => {
    jwtVerify.mockRejectedValueOnce(new Error('invalid audience'));
    await expect(
      koaAuth(mockEnvSet, audience, { isManagementApi: true })(createBearerCtx(), next)
    ).rejects.toMatchError(
      new RequestError({ code: 'auth.unauthorized', status: 401 }, new Error('invalid audience'))
    );

    jwtVerify.mockResolvedValueOnce({
      payload: {
        iss: mockEnvSet.oidc.issuer,
        client_id: 'm2m-app',
        scope: ManagementApiScope.ReadUsers,
      },
    });
    await expect(
      koaAuth(mockEnvSet, audience, { isManagementApi: true })(createBearerCtx(), next)
    ).rejects.toMatchError(new RequestError({ code: 'auth.jwt_sub_missing', status: 401 }));
  });
});

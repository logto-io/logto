import {
  ManagementApiScope,
  type OneTimeToken,
  OneTimeTokenStatus,
  PredefinedScope,
  readOnlyAccessHeader,
  RoleType,
} from '@logto/schemas';
import { pickDefault } from '@logto/shared/esm';
import Koa from 'koa';
import Router from 'koa-router';
import request from 'supertest';

import koaErrorHandler from '#src/middleware/koa-error-handler.js';
import koaI18next from '#src/middleware/koa-i18next.js';
import {
  isManagementApiPermissionMiddleware,
  registerManagementApiPolicyEnforcer,
} from '#src/middleware/koa-management-api-permission.js';
import koaReadOnlyAccess from '#src/middleware/koa-read-only-access.js';
import { createMockQuotaLibrary } from '#src/test-utils/quota.js';
import { MockTenant } from '#src/test-utils/tenant.js';

import type { ManagementApiRouter } from './types.js';

const { jest } = import.meta;

const {
  ReadOneTimeTokens,
  CreateOneTimeTokens,
  UpdateOneTimeTokens,
  DeleteOneTimeTokens,
  CreateVerificationCodes,
  UpdateVerificationCodes,
  CreateSubjectTokens,
} = ManagementApiScope;
const { All } = PredefinedScope;

const expectedRouteScopes: Readonly<
  Record<string, ManagementApiScope | PredefinedScope.All | undefined>
> = {
  'GET /one-time-tokens': ReadOneTimeTokens,
  'POST /one-time-tokens': CreateOneTimeTokens,
  'GET /one-time-tokens/:id': ReadOneTimeTokens,
  'DELETE /one-time-tokens/:id': DeleteOneTimeTokens,
  'POST /one-time-tokens/verify': UpdateOneTimeTokens,
  'PUT /one-time-tokens/:id/status': UpdateOneTimeTokens,
  'POST /verification-codes': CreateVerificationCodes,
  'POST /verification-codes/verify': UpdateVerificationCodes,
  'POST /subject-tokens': CreateSubjectTokens,
};

const requestMethods = new Map(
  (['delete', 'get', 'head', 'patch', 'post', 'put'] as const).map((verb) => [
    verb.toUpperCase(),
    verb,
  ])
);

const mockOneTimeToken: OneTimeToken = {
  tenantId: 'fake_tenant',
  id: 'ott-1',
  email: 'user@example.com',
  token: 'ott_secret_token_value',
  status: OneTimeTokenStatus.Active,
  context: {},
  createdAt: 1_700_000_000_000,
  expiresAt: 1_700_000_600_000,
};

const oneTimeTokenRoutes = await pickDefault(import('./one-time-tokens.js'));
const verificationCodeRoutes = await pickDefault(import('./verification-code.js'));
const subjectTokenRoutes = await pickDefault(import('./subject-token.js'));

const buildTokensApp = (scope: ManagementApiScope | PredefinedScope.All, authorizeOnly = false) => {
  const getOneTimeTokens = jest.fn(async () => [mockOneTimeToken]);
  const countOneTimeTokens = jest.fn(async () => ({ count: 1 }));
  const getOneTimeTokenById = jest.fn(async () => mockOneTimeToken);
  const insertOneTimeToken = jest.fn(
    async (data: Partial<OneTimeToken>): Promise<OneTimeToken> => ({
      ...mockOneTimeToken,
      ...data,
    })
  );
  const verifyOneTimeToken = jest.fn(async () => ({
    ...mockOneTimeToken,
    status: OneTimeTokenStatus.Consumed,
  }));
  const updateOneTimeTokenStatusById = jest.fn(async () => ({
    ...mockOneTimeToken,
    status: OneTimeTokenStatus.Expired,
  }));
  const findOrganizationsByIds = jest.fn(async () => [{ id: 'org-1' }]);
  const findOrganizationRolesByIds = jest.fn(async () => [
    { id: 'org-role-1', type: RoleType.User },
  ]);

  const tenant = new MockTenant(
    undefined,
    {
      oneTimeTokens: {
        getOneTimeTokens,
        countOneTimeTokens,
        getOneTimeTokenById,
        insertOneTimeToken,
        deleteOneTimeTokenById: jest.fn(),
        updateExpiredOneTimeTokensStatusByEmail: jest.fn(),
      },
    },
    undefined,
    {
      oneTimeTokens: {
        verifyOneTimeToken,
        updateOneTimeTokenStatusById,
      },
      quota: createMockQuotaLibrary(),
    }
  );
  /* eslint-disable @silverhand/fp/no-mutation -- stub organization lookup queries for JIT checks */
  tenant.queries.organizations.findByIds = findOrganizationsByIds as never;
  tenant.queries.organizations.roles.findByIds = findOrganizationRolesByIds as never;
  /* eslint-enable @silverhand/fp/no-mutation */

  const router: ManagementApiRouter = new Router();
  router.use(async (ctx, next) => {
    ctx.auth = {
      type: 'app',
      id: 'm2m-app',
      isManagementApi: true,
      scopes: new Set<string>([scope]),
    };
    return next();
  });
  router.use(koaReadOnlyAccess());
  registerManagementApiPolicyEnforcer(router);
  if (authorizeOnly) {
    router.use(async (ctx) => {
      ctx.status = 204;
    });
  }

  oneTimeTokenRoutes(router, tenant);
  verificationCodeRoutes(router, tenant);
  subjectTokenRoutes(router, tenant);

  const app = new Koa();
  app.use(koaI18next());
  app.use(koaErrorHandler());
  app.use(router.routes()).use(router.allowedMethods());

  return { app, router, insertOneTimeToken, findOrganizationsByIds };
};

describe('Tokens and Verification Codes Management API scopes', () => {
  it('declares the expected policy on every mounted token and verification code route', () => {
    const { router } = buildTokensApp(All, true);
    const operations = router.stack
      .filter(({ methods }) => methods.length > 0)
      .flatMap((layer) => {
        const permission = layer.stack.find((middleware) =>
          isManagementApiPermissionMiddleware(middleware)
        );
        const policy = permission ? permission.policy : All;
        return layer.methods
          .filter((method) => method !== 'HEAD')
          .map((method) => [`${method} ${layer.path}`, policy] as const);
      });

    expect(operations).toHaveLength(Object.keys(expectedRouteScopes).length);
    expect(Object.fromEntries(operations)).toEqual(expectedRouteScopes);
  });

  it.each([
    ReadOneTimeTokens,
    CreateOneTimeTokens,
    UpdateOneTimeTokens,
    DeleteOneTimeTokens,
    CreateVerificationCodes,
    UpdateVerificationCodes,
    CreateSubjectTokens,
    All,
  ])('enforces all mounted Tokens & Verification Codes routes for %s', async (scope) => {
    const { app, router } = buildTokensApp(scope, true);
    const client = request(app.callback());

    for (const layer of router.stack.filter(({ methods }) => methods.length > 0)) {
      const parameters = Object.fromEntries(layer.paramNames.map(({ name }) => [name, 'id']));
      const path = layer.url(parameters);
      for (const method of layer.methods) {
        const route = `${method === 'HEAD' ? 'GET' : method} ${layer.path}`;
        const requiredScope = expectedRouteScopes[route];
        const verb = requestMethods.get(method);
        if (!requiredScope || !verb) {
          throw new Error(`Unexpected token route: ${method} ${layer.path}`);
        }

        const allowed = scope === All || scope === requiredScope;
        // eslint-disable-next-line no-await-in-loop -- keep the loopback request sweep sequential
        const response = await client[verb](path);
        expect({ route: `${method} ${layer.path}`, status: response.status }).toEqual({
          route: `${method} ${layer.path}`,
          status: allowed ? 204 : 403,
        });
        if (!allowed && method !== 'HEAD') {
          expect(response.body).toHaveProperty('code', 'auth.forbidden');
        }
      }
    }
  });
});

describe('One-time token credential masking and inline JIT organization guard', () => {
  it.each([
    { scope: ReadOneTimeTokens, expectedToken: '******' },
    { scope: All, expectedToken: mockOneTimeToken.token },
  ])(
    'masks token values on GET /one-time-tokens and GET /one-time-tokens/:id for $scope',
    async ({ scope, expectedToken }) => {
      const { app } = buildTokensApp(scope);
      const listResponse = await request(app.callback()).get('/one-time-tokens');
      const getResponse = await request(app.callback()).get('/one-time-tokens/ott-1');

      expect(listResponse.status).toBe(200);
      expect(getResponse.status).toBe(200);
      expect(listResponse.body).toEqual([
        expect.objectContaining({ id: 'ott-1', token: expectedToken }),
      ]);
      expect(getResponse.body).toMatchObject({ id: 'ott-1', token: expectedToken });
    }
  );

  it.each([ReadOneTimeTokens, All])(
    'preserves assertNotReadOnly denial on one-time token reads for %s',
    async (scope) => {
      const { app } = buildTokensApp(scope);
      const listResponse = await request(app.callback())
        .get('/one-time-tokens')
        .set(readOnlyAccessHeader, 'true');
      const getResponse = await request(app.callback())
        .get('/one-time-tokens/ott-1')
        .set(readOnlyAccessHeader, 'true');

      expect(listResponse.status).toBe(403);
      expect(listResponse.body).toHaveProperty('code', 'auth.read_only_access');
      expect(getResponse.status).toBe(403);
      expect(getResponse.body).toHaveProperty('code', 'auth.read_only_access');
    }
  );

  it('returns newly minted token unmasked on POST /one-time-tokens for create:one_time_tokens', async () => {
    const { app } = buildTokensApp(CreateOneTimeTokens);
    const response = await request(app.callback())
      .post('/one-time-tokens')
      .send({
        email: 'user@example.com',
        context: { jitOrganizationIds: [], jitOrganizationRoles: [] },
      });

    expect(response.status).toBe(201);
    expect(typeof response.body.token).toBe('string');
    expect(response.body.token).not.toBe('******');
  });

  it.each([
    {
      label: 'jitOrganizationIds',
      context: { jitOrganizationIds: ['org-1'] },
    },
    {
      label: 'jitOrganizationRoles',
      context: {
        jitOrganizationIds: ['org-1'],
        jitOrganizationRoles: [{ organizationId: 'org-1', organizationRoleIds: ['org-role-1'] }],
      },
    },
    {
      label: 'jitOrganizationRoles without jitOrganizationIds',
      context: {
        jitOrganizationRoles: [{ organizationId: 'org-1', organizationRoleIds: ['org-role-1'] }],
      },
    },
  ])(
    'requires all on POST /one-time-tokens when context.$label is non-empty',
    async ({ context }) => {
      const scoped = buildTokensApp(CreateOneTimeTokens);
      const deniedResponse = await request(scoped.app.callback())
        .post('/one-time-tokens')
        .send({ email: 'user@example.com', context });

      expect(deniedResponse.status).toBe(403);
      expect(deniedResponse.body).toMatchObject({
        code: 'auth.forbidden',
        data: { requiredScopes: [All] },
      });
      expect(scoped.findOrganizationsByIds).not.toHaveBeenCalled();
      expect(scoped.insertOneTimeToken).not.toHaveBeenCalled();
    }
  );

  it('allows non-empty JIT organization context on POST /one-time-tokens with all scope', async () => {
    const full = buildTokensApp(All);
    const response = await request(full.app.callback())
      .post('/one-time-tokens')
      .send({
        email: 'user@example.com',
        context: {
          jitOrganizationIds: ['org-1'],
          jitOrganizationRoles: [{ organizationId: 'org-1', organizationRoleIds: ['org-role-1'] }],
        },
      });

    expect(response.status).toBe(201);
    expect(full.insertOneTimeToken).toHaveBeenCalledTimes(1);
  });

  it.each([
    { scope: UpdateOneTimeTokens, expectedToken: '******' },
    { scope: All, expectedToken: mockOneTimeToken.token },
  ])(
    'keeps echoed token masked on POST /one-time-tokens/verify and PUT /one-time-tokens/:id/status for $scope',
    async ({ scope, expectedToken }) => {
      const { app } = buildTokensApp(scope);

      const verifyResponse = await request(app.callback())
        .post('/one-time-tokens/verify')
        .send({ email: 'user@example.com', token: mockOneTimeToken.token });
      expect(verifyResponse.status).toBe(200);
      expect(verifyResponse.body).toMatchObject({
        id: 'ott-1',
        token: expectedToken,
        status: OneTimeTokenStatus.Consumed,
      });

      const statusResponse = await request(app.callback())
        .put('/one-time-tokens/ott-1/status')
        .send({ status: OneTimeTokenStatus.Expired });
      expect(statusResponse.status).toBe(200);
      expect(statusResponse.body).toMatchObject({
        id: 'ott-1',
        token: expectedToken,
        status: OneTimeTokenStatus.Expired,
      });
    }
  );
});

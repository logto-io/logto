import { type CreateHook, type Hook, ManagementApiScope, PredefinedScope } from '@logto/schemas';
import { pickDefault } from '@logto/shared/esm';
import Koa from 'koa';
import Router from 'koa-router';
import request from 'supertest';

import { mockHook } from '#src/__mocks__/hook.js';
import koaErrorHandler from '#src/middleware/koa-error-handler.js';
import koaI18next from '#src/middleware/koa-i18next.js';
import {
  isManagementApiPermissionMiddleware,
  registerManagementApiPolicyEnforcer,
} from '#src/middleware/koa-management-api-permission.js';
import { resetDevFeaturesEnabled, setDevFeaturesEnabled } from '#src/test-utils/dev-features.js';
import { createMockQuotaLibrary } from '#src/test-utils/quota.js';
import { MockTenant } from '#src/test-utils/tenant.js';

import type { ManagementApiRouter } from './types.js';

const { jest } = import.meta;

const { ReadHooks, CreateHooks, UpdateHooks, DeleteHooks } = ManagementApiScope;
const { All } = PredefinedScope;

const baseExpectedRouteScopes: Readonly<
  Record<string, ManagementApiScope | PredefinedScope.All | undefined>
> = {
  'GET /hooks': ReadHooks,
  'POST /hooks': CreateHooks,
  'GET /hooks/:id': ReadHooks,
  'PATCH /hooks/:id': UpdateHooks,
  'DELETE /hooks/:id': DeleteHooks,
  'GET /hooks/:id/recent-logs': ReadHooks,
  'POST /hooks/:id/test': UpdateHooks,
  'PATCH /hooks/:id/signing-key': UpdateHooks,
};

const devExpectedRouteScopes: Readonly<
  Record<string, ManagementApiScope | PredefinedScope.All | undefined>
> = {
  ...baseExpectedRouteScopes,
  'POST /hooks/:id/recent-logs/:logId/redeliver': UpdateHooks,
};

const requestMethods = new Map(
  (['delete', 'get', 'head', 'patch', 'post', 'put'] as const).map((verb) => [
    verb.toUpperCase(),
    verb,
  ])
);

const mockHookWithSecrets: Hook = {
  ...mockHook,
  id: 'hook-1',
  signingKey: 'whsec_original_secret',
  config: {
    url: 'https://hooks.example.com/events',
    headers: {
      Authorization: 'Bearer top-secret-token',
      'X-Api-Key': 'secret-api-key',
    },
  },
};

const hookRoutes = await pickDefault(import('./hook.js'));

const buildHooksApp = (scope: ManagementApiScope | PredefinedScope.All, authorizeOnly = false) => {
  const findAllHooks = jest.fn(async () => [mockHookWithSecrets]);
  const findHookById = jest.fn(async () => mockHookWithSecrets);
  const insertHook = jest.fn(
    async (data: CreateHook): Promise<Hook> => ({
      ...mockHookWithSecrets,
      ...data,
    })
  );
  const updateHookById = jest.fn(
    async (_id: string, data: Partial<CreateHook>): Promise<Hook> => ({
      ...mockHookWithSecrets,
      ...data,
      config: data.config ?? mockHookWithSecrets.config,
    })
  );

  const tenant = new MockTenant(
    undefined,
    {
      hooks: {
        getTotalNumberOfHooks: jest.fn(async () => ({ count: 1 })),
        findAllHooks,
        findHookById,
        insertHook,
        updateHookById,
        deleteHookById: jest.fn(),
      },
    },
    undefined,
    {
      quota: createMockQuotaLibrary(),
    }
  );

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
  registerManagementApiPolicyEnforcer(router);
  if (authorizeOnly) {
    router.use(async (ctx) => {
      ctx.status = 204;
    });
  }
  hookRoutes(router, tenant);

  const app = new Koa();
  app.use(koaI18next());
  app.use(koaErrorHandler());
  app.use(router.routes()).use(router.allowedMethods());

  return { app, router, findHookById, updateHookById };
};

describe('Webhooks Management API scopes', () => {
  afterEach(() => {
    resetDevFeaturesEnabled();
  });

  it.each([
    { devFeaturesEnabled: false, expected: baseExpectedRouteScopes },
    { devFeaturesEnabled: true, expected: devExpectedRouteScopes },
  ])(
    'declares the expected policy on every mounted Hooks route (devFeaturesEnabled=$devFeaturesEnabled)',
    ({ devFeaturesEnabled, expected }) => {
      setDevFeaturesEnabled(devFeaturesEnabled);
      const { router } = buildHooksApp(All, true);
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

      expect(operations).toHaveLength(Object.keys(expected).length);
      expect(Object.fromEntries(operations)).toEqual(expected);
    }
  );

  it.each([ReadHooks, CreateHooks, UpdateHooks, DeleteHooks, All])(
    'enforces all mounted Hooks routes (including dev redeliver) for %s',
    async (scope) => {
      setDevFeaturesEnabled(true);
      const { app, router } = buildHooksApp(scope, true);
      const client = request(app.callback());

      for (const layer of router.stack.filter(({ methods }) => methods.length > 0)) {
        const parameters = Object.fromEntries(layer.paramNames.map(({ name }) => [name, 'id']));
        const path = layer.url(parameters);
        for (const method of layer.methods) {
          const route = `${method === 'HEAD' ? 'GET' : method} ${layer.path}`;
          const requiredScope = devExpectedRouteScopes[route];
          const verb = requestMethods.get(method);
          if (!requiredScope || !verb) {
            throw new Error(`Unexpected Hooks route: ${method} ${layer.path}`);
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
    }
  );
});

describe('Webhooks Management API credential masking and placeholder protection', () => {
  it.each([
    {
      scope: ReadHooks,
      expectedSigningKey: '******',
      expectedHeaders: { Authorization: '******', 'X-Api-Key': '******' },
    },
    {
      scope: All,
      expectedSigningKey: mockHookWithSecrets.signingKey,
      expectedHeaders: mockHookWithSecrets.config.headers,
    },
  ])(
    'masks signingKey and config.headers on GET /hooks and GET /hooks/:id for $scope',
    async ({ scope, expectedSigningKey, expectedHeaders }) => {
      const { app } = buildHooksApp(scope);
      const listResponse = await request(app.callback()).get('/hooks');
      const getResponse = await request(app.callback()).get('/hooks/hook-1');

      expect(listResponse.status).toBe(200);
      expect(getResponse.status).toBe(200);

      for (const body of [listResponse.body[0], getResponse.body]) {
        expect(body).toMatchObject({
          signingKey: expectedSigningKey,
          config: {
            url: mockHookWithSecrets.config.url,
            headers: expectedHeaders,
          },
        });
      }
    }
  );

  it('returns newly minted signingKey unmasked on POST /hooks while masking headers for create:hooks', async () => {
    const { app } = buildHooksApp(CreateHooks);
    const response = await request(app.callback())
      .post('/hooks')
      .send({
        name: 'New hook',
        events: ['PostSignIn'],
        config: {
          url: 'https://hooks.example.com/new',
          headers: { Authorization: 'Bearer new-secret' },
        },
      });

    expect(response.status).toBe(201);
    expect(typeof response.body.signingKey).toBe('string');
    expect(response.body.signingKey).not.toBe('******');
    expect(response.body.config.headers).toEqual({ Authorization: '******' });
  });

  it('returns rotated signingKey unmasked on PATCH /hooks/:id/signing-key while keeping headers masked for update:hooks', async () => {
    const { app } = buildHooksApp(UpdateHooks);
    const response = await request(app.callback()).patch('/hooks/hook-1/signing-key');

    expect(response.status).toBe(200);
    expect(typeof response.body.signingKey).toBe('string');
    expect(response.body.signingKey).not.toBe('******');
    expect(response.body.config.headers).toEqual({
      Authorization: '******',
      'X-Api-Key': '******',
    });
  });

  it('echoes signingKey and config.headers masked on PATCH /hooks/:id for update:hooks', async () => {
    const { app, updateHookById } = buildHooksApp(UpdateHooks);
    const response = await request(app.callback())
      .patch('/hooks/hook-1')
      .send({
        name: 'Updated hook',
        config: {
          url: mockHookWithSecrets.config.url,
          headers: {
            Authorization: 'Bearer rotated-secret',
          },
        },
      });

    expect(response.status).toBe(200);
    expect(updateHookById).toHaveBeenCalledWith(
      'hook-1',
      {
        name: 'Updated hook',
        config: {
          url: mockHookWithSecrets.config.url,
          headers: {
            Authorization: 'Bearer rotated-secret',
          },
        },
      },
      'replace'
    );
    expect(response.body).toMatchObject({
      signingKey: '******',
      config: {
        headers: {
          Authorization: '******',
        },
      },
    });
  });

  it('rejects masked credential placeholder write-backs on PATCH /hooks/:id for update:hooks', async () => {
    const { app, updateHookById } = buildHooksApp(UpdateHooks);
    const response = await request(app.callback())
      .patch('/hooks/hook-1')
      .send({
        config: {
          url: mockHookWithSecrets.config.url,
          headers: {
            Authorization: '******',
          },
        },
      });

    expect(response.status).toBe(400);
    expect(response.body).toHaveProperty('code', 'guard.invalid_input');
    expect(updateHookById).not.toHaveBeenCalled();
  });

  it('allows updating non-config fields on PATCH /hooks/:id without touching stored headers', async () => {
    const { app, updateHookById } = buildHooksApp(UpdateHooks);
    const response = await request(app.callback())
      .patch('/hooks/hook-1')
      .send({ name: 'Renamed hook' });

    expect(response.status).toBe(200);
    expect(updateHookById).toHaveBeenCalledWith('hook-1', { name: 'Renamed hook' }, 'replace');
    expect(response.body).toMatchObject({
      signingKey: '******',
      config: {
        headers: {
          Authorization: '******',
          'X-Api-Key': '******',
        },
      },
    });
  });
});

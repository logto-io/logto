import {
  type AccountCenter,
  type CreateSignInExperience,
  ManagementApiScope,
  PredefinedScope,
  type SignInExperience,
} from '@logto/schemas';
import { pickDefault } from '@logto/shared/esm';
import Koa from 'koa';
import Router from 'koa-router';
import request from 'supertest';

import { mockSignInExperience, mockUser } from '#src/__mocks__/index.js';
import koaErrorHandler from '#src/middleware/koa-error-handler.js';
import koaI18next from '#src/middleware/koa-i18next.js';
import {
  isManagementApiPermissionMiddleware,
  registerManagementApiPolicyEnforcer,
} from '#src/middleware/koa-management-api-permission.js';
import { MockTenant } from '#src/test-utils/tenant.js';

import accountCentersRoutes from '../account-center/index.js';
import customPhraseRoutes from '../custom-phrase.js';
import customProfileFieldsRoutes from '../custom-profile-fields.js';
import type { ManagementApiRouter } from '../types.js';

const { jest } = import.meta;

const { ReadSignInExperience, UpdateSignInExperience, ReadUsers } = ManagementApiScope;
const { All } = PredefinedScope;

const expectedRouteScopes: Readonly<
  Record<string, ManagementApiScope | PredefinedScope.All | undefined>
> = {
  'GET /sign-in-exp': ReadSignInExperience,
  'PATCH /sign-in-exp': UpdateSignInExperience,
  'POST /sign-in-exp/default/check-password': ReadSignInExperience,
  'POST /sign-in-exp/default/custom-ui-assets': All,
  'GET /sign-in-exp/username-policy/case-sensitivity-conflicts': ReadSignInExperience,
  'GET /account-center': ReadSignInExperience,
  'PATCH /account-center': UpdateSignInExperience,
  'GET /custom-phrases': ReadSignInExperience,
  'GET /custom-phrases/:languageTag': ReadSignInExperience,
  'PUT /custom-phrases/:languageTag': UpdateSignInExperience,
  'DELETE /custom-phrases/:languageTag': UpdateSignInExperience,
  'GET /custom-profile-fields': ReadSignInExperience,
  'GET /custom-profile-fields/:name': ReadSignInExperience,
  'POST /custom-profile-fields': UpdateSignInExperience,
  'POST /custom-profile-fields/batch': UpdateSignInExperience,
  'PUT /custom-profile-fields/:name': UpdateSignInExperience,
  'DELETE /custom-profile-fields/:name': UpdateSignInExperience,
  'POST /custom-profile-fields/properties/sie-order': UpdateSignInExperience,
};

const requestMethods = new Map(
  (['delete', 'get', 'head', 'patch', 'post', 'put'] as const).map((verb) => [
    verb.toUpperCase(),
    verb,
  ])
);

const mockAccountCenter: AccountCenter = {
  tenantId: 'fake_tenant',
  id: 'default',
  enabled: true,
  fields: {},
  webauthnRelatedOrigins: [],
  deleteAccountUrl: null,
  customCss: '.existing {}',
  profileFields: null,
  maximumAuthenticationAgeInSeconds: 300,
};

const mockSignInExperienceForTest: SignInExperience = {
  ...mockSignInExperience,
  passwordPolicy: {
    rejects: {
      pwned: false,
      userInfo: false,
      repetitionAndSequence: false,
      words: [],
    },
  },
};

const signInExperiencesRoutes = await pickDefault(import('./index.js'));

const buildSieApp = (
  scopes: ReadonlyArray<ManagementApiScope | PredefinedScope.All>,
  authorizeOnly = false
) => {
  const findDefaultSignInExperience = jest.fn(async () => mockSignInExperienceForTest);
  const updateDefaultSignInExperience = jest.fn(
    async (data: Partial<CreateSignInExperience>): Promise<SignInExperience> => ({
      ...mockSignInExperienceForTest,
      ...data,
    })
  );
  const findDefaultAccountCenter = jest.fn(async () => mockAccountCenter);
  const updateDefaultAccountCenter = jest.fn(
    async (data: Partial<AccountCenter>): Promise<AccountCenter> => ({
      ...mockAccountCenter,
      ...Object.fromEntries(
        Object.entries<unknown>(data).filter(([, value]) => value !== undefined)
      ),
    })
  );
  const findUserById = jest.fn(async () => mockUser);
  const deleteConnectorById = jest.fn();

  const tenant = new MockTenant(
    undefined,
    {
      signInExperiences: {
        findDefaultSignInExperience,
        updateDefaultSignInExperience,
      },
      accountCenters: {
        findDefaultAccountCenter,
        updateDefaultAccountCenter,
      },
      users: {
        findUserById,
      },
      connectors: {
        deleteConnectorById,
      },
    },
    undefined,
    {
      customProfileFields: {
        normalizeProfileFields: jest.fn(async (fields) => fields) as never,
      },
    }
  );

  const router: ManagementApiRouter = new Router();
  router.use(async (ctx, next) => {
    ctx.auth = {
      type: 'app',
      id: 'm2m-app',
      isManagementApi: true,
      scopes: new Set<string>(scopes),
    };
    return next();
  });
  registerManagementApiPolicyEnforcer(router);
  if (authorizeOnly) {
    router.use(async (ctx) => {
      ctx.status = 204;
    });
  }

  signInExperiencesRoutes(router, tenant);
  accountCentersRoutes(router, tenant);
  customPhraseRoutes(router, tenant);
  customProfileFieldsRoutes(router, tenant);

  const app = new Koa();
  app.use(koaI18next());
  app.use(koaErrorHandler());
  app.use(router.routes()).use(router.allowedMethods());

  return {
    app,
    router,
    findDefaultSignInExperience,
    updateDefaultSignInExperience,
    updateDefaultAccountCenter,
    findUserById,
  };
};

describe('Sign-in Experience Management API scopes', () => {
  it('declares the expected policy on every mounted SIE, Account Center, phrase, and profile field route', () => {
    const { router } = buildSieApp([All], true);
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

  it.each([ReadSignInExperience, UpdateSignInExperience, All])(
    'enforces all mounted Sign-in Experience domain routes for %s',
    async (scope) => {
      const { app, router } = buildSieApp([scope], true);
      const client = request(app.callback());

      for (const layer of router.stack.filter(({ methods }) => methods.length > 0)) {
        const parameters = Object.fromEntries(layer.paramNames.map(({ name }) => [name, 'en']));
        const path = layer.url(parameters);
        for (const method of layer.methods) {
          const route = `${method === 'HEAD' ? 'GET' : method} ${layer.path}`;
          const requiredScope = expectedRouteScopes[route];
          const verb = requestMethods.get(method);
          if (!requiredScope || !verb) {
            throw new Error(`Unexpected SIE route: ${method} ${layer.path}`);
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

describe('Sign-in Experience capability gating, URL validation, and inline guards', () => {
  it.each([
    { field: 'customContent', payload: { customContent: { '/sign-in': 'hello' } } },
    { field: 'customContent empty object', payload: { customContent: {} } },
    { field: 'customCss non-empty', payload: { customCss: 'body { color: red; }' } },
    { field: 'customCss empty string', payload: { customCss: '' } },
    { field: 'customCss null', payload: { customCss: null } },
    { field: 'customUiAssets null', payload: { customUiAssets: null } },
    {
      field: 'customUiAssets object',
      payload: { customUiAssets: { id: 'asset-1', createdAt: 1_700_000_000_000 } },
    },
    { field: 'customUiCsp empty object', payload: { customUiCsp: {} } },
    {
      field: 'customUiCsp with scriptSrc',
      payload: { customUiCsp: { scriptSrc: ['https://cdn.example.com'] } },
    },
  ])(
    'rejects PATCH /sign-in-exp with $field for update:sign_in_experience',
    async ({ payload }) => {
      const { app, updateDefaultSignInExperience } = buildSieApp([UpdateSignInExperience]);
      const response = await request(app.callback()).patch('/sign-in-exp').send(payload);

      expect(response.status).toBe(403);
      expect(response.body).toMatchObject({
        code: 'auth.forbidden',
        data: { requiredScopes: [All] },
      });
      expect(updateDefaultSignInExperience).not.toHaveBeenCalled();
    }
  );

  it('allows PATCH /sign-in-exp without code-capability fields for update:sign_in_experience and with them for all', async () => {
    const scoped = buildSieApp([UpdateSignInExperience]);
    const scopedResponse = await request(scoped.app.callback())
      .patch('/sign-in-exp')
      .send({ termsOfUseUrl: 'https://logto.dev/terms' });
    expect(scopedResponse.status).toBe(200);
    expect(scoped.updateDefaultSignInExperience).toHaveBeenCalledTimes(1);

    const full = buildSieApp([All]);
    const fullSetResponse = await request(full.app.callback())
      .patch('/sign-in-exp')
      .send({ customContent: { '/sign-in': 'hello' }, customCss: '.ok {}' });
    expect(fullSetResponse.status).toBe(200);

    const fullClearResponse = await request(full.app.callback())
      .patch('/sign-in-exp')
      .send({ customContent: {}, customCss: null });
    expect(fullClearResponse.status).toBe(200);
    expect(full.updateDefaultSignInExperience).toHaveBeenCalledTimes(2);
  });

  it.each(['.btn { color: red; }', '', null])(
    'rejects PATCH /account-center with customCss=%p for update:sign_in_experience',
    async (customCss) => {
      const { app, updateDefaultAccountCenter } = buildSieApp([UpdateSignInExperience]);
      const response = await request(app.callback()).patch('/account-center').send({ customCss });

      expect(response.status).toBe(403);
      expect(response.body).toMatchObject({
        code: 'auth.forbidden',
        data: { requiredScopes: [All] },
      });
      expect(updateDefaultAccountCenter).not.toHaveBeenCalled();
    }
  );

  it('allows PATCH /account-center without customCss for update:sign_in_experience and with customCss for all', async () => {
    const scoped = buildSieApp([UpdateSignInExperience]);
    const scopedResponse = await request(scoped.app.callback())
      .patch('/account-center')
      .send({ enabled: true });
    expect(scopedResponse.status).toBe(200);
    expect(scoped.updateDefaultAccountCenter).toHaveBeenCalledTimes(1);

    const full = buildSieApp([All]);
    const fullResponse = await request(full.app.callback())
      .patch('/account-center')
      .send({ customCss: null });
    expect(fullResponse.status).toBe(200);
    expect(full.updateDefaultAccountCenter).toHaveBeenCalledTimes(1);
  });

  /* eslint-disable no-script-url -- verify non-http(s) script URLs are rejected for scoped requests */
  it.each([
    { termsOfUseUrl: 'javascript:alert(1)' },
    { privacyPolicyUrl: 'javascript:alert(1)' },
    { supportWebsiteUrl: 'mailto:support@logto.dev' },
    { unknownSessionRedirectUrl: 'myapp://callback' },
    { branding: { logoUrl: 'javascript:alert(1)' } },
    { branding: { darkLogoUrl: 'data:image/svg+xml,<svg/>' } },
    { branding: { favicon: 'javascript:void(0)' } },
    { branding: { darkFavicon: 'ftp://example.com/favicon.ico' } },
  ])(
    'rejects non-http(s) URL payload %p on PATCH /sign-in-exp for scoped tokens',
    async (payload) => {
      /* eslint-enable no-script-url */
      const { app, updateDefaultSignInExperience } = buildSieApp([UpdateSignInExperience]);
      const response = await request(app.callback()).patch('/sign-in-exp').send(payload);

      expect(response.status).toBe(400);
      expect(response.body).toMatchObject({ code: 'guard.invalid_input' });
      expect(updateDefaultSignInExperience).not.toHaveBeenCalled();
    }
  );

  it('keeps legacy non-http(s) URL support for all scope on PATCH and GET /sign-in-exp', async () => {
    const { app, findDefaultSignInExperience, updateDefaultSignInExperience } = buildSieApp([All]);
    const legacyBranding = { logoUrl: 'data:image/svg+xml,<svg/>' };
    findDefaultSignInExperience.mockResolvedValueOnce({
      ...mockSignInExperienceForTest,
      branding: legacyBranding,
    });

    const getResponse = await request(app.callback()).get('/sign-in-exp');
    expect(getResponse.status).toBe(200);
    expect(getResponse.body).toMatchObject({ branding: legacyBranding });

    const patchResponse = await request(app.callback()).patch('/sign-in-exp').send({
      supportWebsiteUrl: 'mailto:support@logto.dev',
      unknownSessionRedirectUrl: 'myapp://callback',
      branding: legacyBranding,
    });
    expect(patchResponse.status).toBe(200);
    expect(updateDefaultSignInExperience).toHaveBeenCalledTimes(1);
  });

  it('accepts valid http(s) URLs and empty/null clearing values on PATCH /sign-in-exp for scoped tokens', async () => {
    const { app, updateDefaultSignInExperience } = buildSieApp([UpdateSignInExperience]);
    const response = await request(app.callback())
      .patch('/sign-in-exp')
      .send({
        termsOfUseUrl: 'https://logto.dev/terms',
        privacyPolicyUrl: 'http://logto.dev/privacy',
        supportWebsiteUrl: '',
        unknownSessionRedirectUrl: null,
        branding: {
          logoUrl: 'https://logto.dev/logo.png',
          darkLogoUrl: 'http://logto.dev/logo-dark.png',
          favicon: 'https://logto.dev/favicon.ico',
          darkFavicon: 'https://logto.dev/favicon-dark.ico',
        },
      });

    expect(response.status).toBe(200);
    expect(updateDefaultSignInExperience).toHaveBeenCalledTimes(1);
  });

  it.each(['true', 'false', '1'])(
    'requires all when removeUnusedDemoSocialConnector=%s on PATCH /sign-in-exp',
    async (queryValue) => {
      const scoped = buildSieApp([UpdateSignInExperience]);
      const scopedResponse = await request(scoped.app.callback())
        .patch(`/sign-in-exp?removeUnusedDemoSocialConnector=${queryValue}`)
        .send({ termsOfUseUrl: 'https://logto.dev/terms' });

      expect(scopedResponse.status).toBe(403);
      expect(scopedResponse.body).toMatchObject({
        code: 'auth.forbidden',
        data: { requiredScopes: [All] },
      });
      expect(scoped.updateDefaultSignInExperience).not.toHaveBeenCalled();

      const full = buildSieApp([All]);
      const fullResponse = await request(full.app.callback())
        .patch(`/sign-in-exp?removeUnusedDemoSocialConnector=${queryValue}`)
        .send({ termsOfUseUrl: 'https://logto.dev/terms' });
      expect(fullResponse.status).toBe(200);
    }
  );

  it('requires read:users when body.userId is provided on POST /sign-in-exp/default/check-password', async () => {
    const readSieOnly = buildSieApp([ReadSignInExperience]);

    const withoutUserId = await request(readSieOnly.app.callback())
      .post('/sign-in-exp/default/check-password')
      .send({ password: 'Xk9!mQ7#vL2$zR4' });
    expect(withoutUserId.status).toBe(200);
    expect(readSieOnly.findUserById).not.toHaveBeenCalled();

    const withUserIdDenied = await request(readSieOnly.app.callback())
      .post('/sign-in-exp/default/check-password')
      .send({ password: 'Xk9!mQ7#vL2$zR4', userId: mockUser.id });
    expect(withUserIdDenied.status).toBe(403);
    expect(withUserIdDenied.body).toMatchObject({
      code: 'auth.forbidden',
      data: { requiredScopes: [ReadUsers] },
    });
    expect(readSieOnly.findUserById).not.toHaveBeenCalled();

    const withReadUsers = buildSieApp([ReadSignInExperience, ReadUsers]);
    const allowedResponse = await request(withReadUsers.app.callback())
      .post('/sign-in-exp/default/check-password')
      .send({ password: 'Xk9!mQ7#vL2$zR4', userId: mockUser.id });
    expect(allowedResponse.status).toBe(200);
    expect(withReadUsers.findUserById).toHaveBeenCalledWith(mockUser.id);
  });
});

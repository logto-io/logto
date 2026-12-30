import {
  ManagementApiScope,
  MfaFactor,
  PredefinedScope,
  readOnlyAccessHeader,
  type User,
  UsersPasswordEncryptionMethod,
} from '@logto/schemas';
import { pickDefault } from '@logto/shared/esm';
import Koa from 'koa';
import Router from 'koa-router';
import request from 'supertest';

import { mockUser } from '#src/__mocks__/index.js';
import koaErrorHandler from '#src/middleware/koa-error-handler.js';
import koaI18next from '#src/middleware/koa-i18next.js';
import {
  isManagementApiPermissionMiddleware,
  registerManagementApiPolicyEnforcer,
} from '#src/middleware/koa-management-api-permission.js';
import koaReadOnlyAccess from '#src/middleware/koa-read-only-access.js';
import { MockTenant } from '#src/test-utils/tenant.js';

import type { ManagementApiRouter } from '../types.js';

const { jest } = import.meta;

const { ReadUsers, CreateUsers, UpdateUsers, DeleteUsers } = ManagementApiScope;
const { All } = PredefinedScope;

const expectedRouteScopes: Readonly<
  Record<string, ManagementApiScope | PredefinedScope.All | undefined>
> = {
  'GET /users/:userId/social-connectors/:connectorId/access-token': All,
  'GET /users': ReadUsers,
  'POST /users': CreateUsers,
  'GET /users/:userId': ReadUsers,
  'PATCH /users/:userId': UpdateUsers,
  'DELETE /users/:userId': DeleteUsers,
  'GET /users/:userId/all-identities': ReadUsers,
  'GET /users/:userId/custom-data': ReadUsers,
  'PATCH /users/:userId/custom-data': UpdateUsers,
  'GET /users/:userId/grants': ReadUsers,
  'DELETE /users/:userId/grants/:grantId': UpdateUsers,
  'GET /users/:userId/has-password': ReadUsers,
  'POST /users/:userId/identities': All,
  'GET /users/:userId/identities/:target': ReadUsers,
  'PUT /users/:userId/identities/:target': All,
  'DELETE /users/:userId/identities/:target': All,
  'PATCH /users/:userId/is-suspended': UpdateUsers,
  'GET /users/:userId/logto-configs': ReadUsers,
  'PATCH /users/:userId/logto-configs': All,
  'GET /users/:userId/mfa-verifications': ReadUsers,
  'POST /users/:userId/mfa-verifications': All,
  'POST /users/:userId/mfa-verifications/totp/verify': All,
  'DELETE /users/:userId/mfa-verifications/:verificationId': All,
  'GET /users/:userId/organizations': ReadUsers,
  'PATCH /users/:userId/password': UpdateUsers,
  'PATCH /users/:userId/password/expiration': UpdateUsers,
  'POST /users/:userId/password/verify': UpdateUsers,
  'GET /users/:userId/personal-access-tokens': ReadUsers,
  'POST /users/:userId/personal-access-tokens': All,
  'PATCH /users/:userId/personal-access-tokens': All,
  'DELETE /users/:userId/personal-access-tokens/:name': All,
  'PATCH /users/:userId/personal-access-tokens/:name': All,
  'POST /users/:userId/personal-access-tokens/delete': All,
  'PATCH /users/:userId/profile': UpdateUsers,
  'GET /users/:userId/roles': ReadUsers,
  'POST /users/:userId/roles': All,
  'PUT /users/:userId/roles': All,
  'DELETE /users/:userId/roles/:roleId': All,
  'GET /users/:userId/sessions': ReadUsers,
  'GET /users/:userId/sessions/:sessionId': ReadUsers,
  'DELETE /users/:userId/sessions/:sessionId': UpdateUsers,
  'GET /users/:userId/sso-identities/:ssoConnectorId': ReadUsers,
  'GET /users/:userId/trusted-devices': ReadUsers,
  'DELETE /users/:userId/trusted-devices/:trustedDeviceId': UpdateUsers,
};

const requestMethods = new Map(
  (['delete', 'get', 'head', 'patch', 'post', 'put'] as const).map((verb) => [
    verb.toUpperCase(),
    verb,
  ])
);

const mockUserWithSecrets: User = {
  ...mockUser,
  passwordEncrypted: 'hashed-password',
  passwordEncryptionMethod: UsersPasswordEncryptionMethod.Argon2i,
  mfaVerifications: [
    {
      id: 'webauthn-id',
      type: MfaFactor.WebAuthn,
      createdAt: new Date().toISOString(),
      credentialId: 'cred-id',
      publicKey: 'public-key-secret',
      counter: 0,
      agent: 'Chrome',
      transports: [],
    },
  ],
};

const mockPat = {
  tenantId: 'default',
  userId: mockUser.id,
  name: 'my-token',
  value: 'pat_super_secret_value',
  createdAt: Date.now(),
  expiresAt: null,
};

const adminUserRoutes = await pickDefault(import('./index.js'));

const buildUsersApp = (scope: ManagementApiScope | PredefinedScope.All, authorizeOnly = false) => {
  const findUserById = jest.fn(async () => mockUserWithSecrets);
  const findUsers = jest.fn(async () => [mockUserWithSecrets]);
  const countUsers = jest.fn(async () => ({ count: 1 }));
  const getTokensByUserId = jest.fn(async () => [mockPat]);

  const tenant = new MockTenant(undefined, {
    users: {
      findUserById,
      findUsers,
      countUsers,
    },
    personalAccessTokens: {
      getTokensByUserId,
    },
  });

  const router: ManagementApiRouter = new Router();
  router.use(async (ctx, next) => {
    ctx.auth = {
      type: 'app',
      id: 'm2m-app',
      isManagementApi: true,
      scopes: new Set([scope]),
    };
    return next();
  });

  registerManagementApiPolicyEnforcer(router);
  router.use(koaReadOnlyAccess());
  if (authorizeOnly) {
    // The enforcer sees the real route layers. Stop before their business middleware runs.
    router.use((ctx) => {
      ctx.status = 204;
    });
  }
  adminUserRoutes(router, tenant);

  const app = new Koa();
  app.use(koaI18next());
  app.use(koaErrorHandler());
  app.use(router.routes()).use(router.allowedMethods());

  return { app, router };
};

describe('Users Management API route policies', () => {
  it('registers the complete Users method and scope map', () => {
    const { router } = buildUsersApp(All);
    const operations = router.stack.flatMap((layer) => {
      const permission = layer.stack.find((middleware) =>
        isManagementApiPermissionMiddleware(middleware)
      );
      return layer.methods
        .filter((method) => method !== 'HEAD')
        .map((method) => [`${method} ${layer.path}`, permission?.policy ?? All] as const);
    });

    expect(operations).toHaveLength(Object.keys(expectedRouteScopes).length);
    expect(Object.fromEntries(operations)).toEqual(expectedRouteScopes);
  });

  it.each([ReadUsers, CreateUsers, UpdateUsers, DeleteUsers, All])(
    'enforces all mounted Users routes for %s',
    async (scope) => {
      const { app, router } = buildUsersApp(scope, true);
      const client = request(app.callback());

      for (const layer of router.stack.filter(({ methods }) => methods.length > 0)) {
        const parameters = Object.fromEntries(layer.paramNames.map(({ name }) => [name, 'id']));
        const path = layer.url(parameters);
        for (const method of layer.methods) {
          const route = `${method === 'HEAD' ? 'GET' : method} ${layer.path}`;
          const requiredScope = expectedRouteScopes[route];
          const verb = requestMethods.get(method);
          if (!requiredScope || !verb) {
            throw new Error(`Unexpected Users route: ${method} ${layer.path}`);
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

describe('Users Management API credential exports', () => {
  const credentialCases = [
    { scope: ReadUsers, readOnly: false },
    { scope: ReadUsers, readOnly: true },
    { scope: All, readOnly: false },
    { scope: All, readOnly: true },
  ];

  it.each(credentialCases)(
    'applies the password hash export rules for $scope (read-only: $readOnly)',
    async ({ scope, readOnly }) => {
      const { app } = buildUsersApp(scope);
      const client = request(app.callback());
      const header = String(readOnly);
      const listResponse = await client
        .get('/users?includePasswordHash=true')
        .set(readOnlyAccessHeader, header);
      const getResponse = await client
        .get(`/users/${mockUser.id}?includePasswordHash=true`)
        .set(readOnlyAccessHeader, header);

      expect(listResponse.status).toBe(200);
      expect(getResponse.status).toBe(200);

      for (const user of [listResponse.body[0], getResponse.body]) {
        if (scope === All && !readOnly) {
          expect(user).toHaveProperty('passwordDigest', mockUserWithSecrets.passwordEncrypted);
          expect(user).toHaveProperty(
            'passwordAlgorithm',
            mockUserWithSecrets.passwordEncryptionMethod
          );
        } else {
          expect(user).not.toHaveProperty('passwordDigest');
          expect(user).not.toHaveProperty('passwordAlgorithm');
        }
      }
    }
  );

  it.each(credentialCases)(
    'applies the WebAuthn credential export rules for $scope (read-only: $readOnly)',
    async ({ scope, readOnly }) => {
      const { app } = buildUsersApp(scope);
      const response = await request(app.callback())
        .get(`/users/${mockUser.id}/mfa-verifications?includeWebAuthnCredentials=true`)
        .set(readOnlyAccessHeader, String(readOnly));

      expect(response.status).toBe(200);
      expect(response.body[0]).toHaveProperty('type', MfaFactor.WebAuthn);
      if (scope === All) {
        expect(response.body[0]).toHaveProperty('credentialId', 'cred-id');
        expect(response.body[0]).toHaveProperty('publicKey', 'public-key-secret');
      } else {
        expect(response.body[0]).not.toHaveProperty('credentialId');
        expect(response.body[0]).not.toHaveProperty('publicKey');
      }
    }
  );

  it.each([
    { scope: ReadUsers, expectedValue: '******' },
    { scope: All, expectedValue: mockPat.value },
  ])('applies PAT value masking for $scope', async ({ scope, expectedValue }) => {
    const { app } = buildUsersApp(scope);
    const response = await request(app.callback()).get(
      `/users/${mockUser.id}/personal-access-tokens`
    );

    expect(response.status).toBe(200);
    expect(response.body).toEqual([
      expect.objectContaining({
        name: mockPat.name,
        value: expectedValue,
      }),
    ]);
  });

  it.each([ReadUsers, All])('denies PAT exports to read-only callers with %s', async (scope) => {
    const { app } = buildUsersApp(scope);
    const response = await request(app.callback())
      .get(`/users/${mockUser.id}/personal-access-tokens`)
      .set(readOnlyAccessHeader, 'true');

    expect(response.status).toBe(403);
    expect(response.body).toHaveProperty('code', 'auth.read_only_access');
  });
});

import {
  ManagementApiScope,
  type Organization,
  PredefinedScope,
  internalPrefix,
  readOnlyAccessHeader,
} from '@logto/schemas';
import { pickDefault } from '@logto/shared/esm';
import Koa from 'koa';
import Router from 'koa-router';
import request from 'supertest';

import { mockApplication, wellConfiguredSsoConnector } from '#src/__mocks__/index.js';
import koaErrorHandler from '#src/middleware/koa-error-handler.js';
import { isGuardMiddleware } from '#src/middleware/koa-guard.js';
import koaI18next from '#src/middleware/koa-i18next.js';
import {
  isManagementApiPermissionMiddleware,
  registerManagementApiPolicyEnforcer,
} from '#src/middleware/koa-management-api-permission.js';
import { isPaginationMiddleware } from '#src/middleware/koa-pagination.js';
import koaReadOnlyAccess from '#src/middleware/koa-read-only-access.js';
import { MockTenant } from '#src/test-utils/tenant.js';

import type { ManagementApiRouter } from '../types.js';

const { jest } = import.meta;

const {
  ReadOrganizations,
  CreateOrganizations,
  UpdateOrganizations,
  DeleteOrganizations,
  ReadOrganizationRoles,
  ReadOrganizationScopes,
} = ManagementApiScope;
const { All } = PredefinedScope;

const expectedRouteScopes: Readonly<
  Record<string, ManagementApiScope | PredefinedScope.All | undefined>
> = {
  'GET /organizations': ReadOrganizations,
  'POST /organizations': CreateOrganizations,
  'GET /organizations/:id': ReadOrganizations,
  'PATCH /organizations/:id': UpdateOrganizations,
  'DELETE /organizations/:id': DeleteOrganizations,
  'GET /organizations/:id/users': ReadOrganizations,
  'POST /organizations/:id/users': UpdateOrganizations,
  'PUT /organizations/:id/users': UpdateOrganizations,
  'DELETE /organizations/:id/users/:userId': UpdateOrganizations,
  'POST /organizations/:id/users/roles': All,
  'GET /organizations/:id/users/:userId/roles': ReadOrganizations,
  'POST /organizations/:id/users/:userId/roles': All,
  'PUT /organizations/:id/users/:userId/roles': All,
  'DELETE /organizations/:id/users/:userId/roles/:organizationRoleId': All,
  'GET /organizations/:id/users/:userId/scopes': ReadOrganizations,
  'GET /organizations/:id/applications': ReadOrganizations,
  'POST /organizations/:id/applications': All,
  'PUT /organizations/:id/applications': All,
  'DELETE /organizations/:id/applications/:applicationId': All,
  'POST /organizations/:id/applications/roles': All,
  'GET /organizations/:id/applications/:applicationId/roles': ReadOrganizations,
  'POST /organizations/:id/applications/:applicationId/roles': All,
  'PUT /organizations/:id/applications/:applicationId/roles': All,
  'DELETE /organizations/:id/applications/:applicationId/roles/:organizationRoleId': All,
  'GET /organizations/:id/jit/email-domains': ReadOrganizations,
  'POST /organizations/:id/jit/email-domains': All,
  'PUT /organizations/:id/jit/email-domains': All,
  'DELETE /organizations/:id/jit/email-domains/:emailDomain': All,
  'GET /organizations/:id/jit/roles': ReadOrganizations,
  'POST /organizations/:id/jit/roles': All,
  'PUT /organizations/:id/jit/roles': All,
  'DELETE /organizations/:id/jit/roles/:organizationRoleId': All,
  'GET /organizations/:id/jit/sso-connectors': ReadOrganizations,
  'POST /organizations/:id/jit/sso-connectors': All,
  'PUT /organizations/:id/jit/sso-connectors': All,
  'DELETE /organizations/:id/jit/sso-connectors/:ssoConnectorId': All,
  'GET /organization-invitations': ReadOrganizations,
  'POST /organization-invitations': All,
  'GET /organization-invitations/:id': ReadOrganizations,
  'DELETE /organization-invitations/:id': All,
  'POST /organization-invitations/:id/message': All,
  'PUT /organization-invitations/:id/status': All,
  'GET /organization-roles': ReadOrganizationRoles,
  'POST /organization-roles': All,
  'GET /organization-roles/:id': ReadOrganizationRoles,
  'PATCH /organization-roles/:id': All,
  'DELETE /organization-roles/:id': All,
  'GET /organization-roles/:id/scopes': ReadOrganizationRoles,
  'POST /organization-roles/:id/scopes': All,
  'PUT /organization-roles/:id/scopes': All,
  'DELETE /organization-roles/:id/scopes/:organizationScopeId': All,
  'GET /organization-roles/:id/resource-scopes': ReadOrganizationRoles,
  'POST /organization-roles/:id/resource-scopes': All,
  'PUT /organization-roles/:id/resource-scopes': All,
  'DELETE /organization-roles/:id/resource-scopes/:scopeId': All,
  'GET /organization-scopes': ReadOrganizationScopes,
  'POST /organization-scopes': All,
  'GET /organization-scopes/:id': ReadOrganizationScopes,
  'PATCH /organization-scopes/:id': All,
  'DELETE /organization-scopes/:id': All,
};

const requestMethods = new Map(
  (['delete', 'get', 'head', 'patch', 'post', 'put'] as const).map((verb) => [
    verb.toUpperCase(),
    verb,
  ])
);

const mockOrganization: Organization = {
  tenantId: 'fake_tenant',
  id: 'org-1',
  name: 'Acme',
  description: 'Acme Corp',
  customData: {},
  isMfaRequired: false,
  isTrustedDeviceAllowed: false,
  color: {},
  branding: {},
  customCss: '.existing { color: red; }',
  createdAt: 1_700_000_000_000,
};

const mockOrgApplications = [
  {
    ...mockApplication,
    id: 'app-regular',
    secret: 'super_secret_app_value',
    organizationRoles: [],
  },
  {
    ...mockApplication,
    id: 'app-internal',
    secret: `${internalPrefix}internal_secret_value`,
    organizationRoles: [],
  },
];

const organizationRoutes = await pickDefault(import('./index.js'));

const buildOrganizationsApp = (
  scope: ManagementApiScope | PredefinedScope.All,
  authorizeOnly = false
) => {
  const tenant = new MockTenant();

  const insert = jest.fn(async (data: Partial<Organization>) => ({
    ...mockOrganization,
    ...data,
  }));
  const findById = jest.fn(async () => mockOrganization);
  const updateById = jest.fn(async (_id: string, data: Partial<Organization>) => ({
    ...mockOrganization,
    ...data,
  }));
  const getApplicationsByOrganizationId = jest.fn(async () => [
    mockOrgApplications.length,
    mockOrgApplications,
  ]);
  const getJitSsoConnectors = jest.fn(async () => [1, [wellConfiguredSsoConnector]]);

  /* eslint-disable @silverhand/fp/no-mutation -- stub organization query methods for route tests */
  tenant.queries.organizations.insert = insert as never;
  tenant.queries.organizations.findById = findById as never;
  tenant.queries.organizations.updateById = updateById as never;
  tenant.queries.organizations.relations.apps.getApplicationsByOrganizationId =
    getApplicationsByOrganizationId as never;
  tenant.queries.organizations.jit.ssoConnectors.getEntities = getJitSsoConnectors as never;
  /* eslint-enable @silverhand/fp/no-mutation */

  const router: ManagementApiRouter = new Router();
  router.use(async (ctx, next) => {
    ctx.auth = {
      type: 'app',
      id: 'm2m-app',
      isManagementApi: true,
      scopes: new Set<string>([scope]),
    };
    ctx.appendDataHookContext = jest.fn();
    return next();
  });
  router.use(koaReadOnlyAccess());
  registerManagementApiPolicyEnforcer(router);
  if (authorizeOnly) {
    router.use(async (ctx) => {
      ctx.status = 204;
    });
  }
  organizationRoutes(router, tenant);

  const app = new Koa();
  app.use(koaI18next());
  app.use(koaErrorHandler());
  app.use(router.routes()).use(router.allowedMethods());

  return { app, router, insert, updateById };
};

describe('Organizations Management API scopes', () => {
  it('declares the expected policy on every mounted Organizations route', () => {
    const { router } = buildOrganizationsApp(All, true);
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

  it('places SchemaRouter relation permission middleware before koaPagination and koaGuard', () => {
    const { router } = buildOrganizationsApp(All, true);
    const relationGetPaths = [
      '/organizations/:id/jit/roles',
      '/organizations/:id/jit/sso-connectors',
      '/organization-roles/:id/scopes',
      '/organization-roles/:id/resource-scopes',
    ];

    for (const path of relationGetPaths) {
      const layer = router.stack.find(
        (candidate) => candidate.path === path && candidate.methods.includes('GET')
      );
      expect(layer).toBeDefined();
      const permissionIndex = layer!.stack.findIndex((middleware) =>
        isManagementApiPermissionMiddleware(middleware)
      );
      const paginationIndex = layer!.stack.findIndex((middleware) =>
        isPaginationMiddleware(middleware)
      );
      const guardIndex = layer!.stack.findIndex((middleware) => isGuardMiddleware(middleware));

      expect(permissionIndex).toBeGreaterThanOrEqual(0);
      expect(paginationIndex).toBeGreaterThan(permissionIndex);
      expect(guardIndex).toBeGreaterThan(paginationIndex);
    }
  });

  it.each([
    ReadOrganizations,
    CreateOrganizations,
    UpdateOrganizations,
    DeleteOrganizations,
    ReadOrganizationRoles,
    ReadOrganizationScopes,
    All,
  ])('enforces all mounted Organizations routes for %s', async (scope) => {
    const { app, router } = buildOrganizationsApp(scope, true);
    const client = request(app.callback());

    for (const layer of router.stack.filter(({ methods }) => methods.length > 0)) {
      const parameters = Object.fromEntries(layer.paramNames.map(({ name }) => [name, 'id']));
      const path = layer.url(parameters);
      for (const method of layer.methods) {
        const route = `${method === 'HEAD' ? 'GET' : method} ${layer.path}`;
        const requiredScope = expectedRouteScopes[route];
        const verb = requestMethods.get(method);
        if (!requiredScope || !verb) {
          throw new Error(`Unexpected Organizations route: ${method} ${layer.path}`);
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

describe('Organizations Management API credential masking and capability gating', () => {
  it.each([
    {
      scope: ReadOrganizations,
      readOnly: false,
      expectedRegularSecret: '******',
    },
    {
      scope: ReadOrganizations,
      readOnly: true,
      expectedRegularSecret: undefined,
    },
    {
      scope: All,
      readOnly: false,
      expectedRegularSecret: 'super_secret_app_value',
    },
    {
      scope: All,
      readOnly: true,
      expectedRegularSecret: undefined,
    },
  ])(
    'masks organization application secrets for $scope (read-only: $readOnly)',
    async ({ scope, readOnly, expectedRegularSecret }) => {
      const { app } = buildOrganizationsApp(scope);
      const response = await request(app.callback())
        .get('/organizations/org-1/applications')
        .set(readOnlyAccessHeader, String(readOnly));

      expect(response.status).toBe(200);
      expect(response.body).toHaveLength(2);
      const [regularApp, internalApp] = response.body as Array<Record<string, unknown>>;
      expect(regularApp?.id).toBe('app-regular');
      if (expectedRegularSecret === undefined) {
        expect(regularApp).not.toHaveProperty('secret');
      } else {
        expect(regularApp).toHaveProperty('secret', expectedRegularSecret);
      }
      expect(internalApp?.id).toBe('app-internal');
      expect(internalApp).not.toHaveProperty('secret');
    }
  );

  it.each([
    { scope: ReadOrganizations, expectedConfig: {} },
    { scope: All, expectedConfig: wellConfiguredSsoConnector.config },
  ])(
    'masks JIT SSO connector config on GET /organizations/:id/jit/sso-connectors for $scope',
    async ({ scope, expectedConfig }) => {
      const { app } = buildOrganizationsApp(scope);
      const response = await request(app.callback()).get('/organizations/org-1/jit/sso-connectors');

      expect(response.status).toBe(200);
      expect(response.body).toEqual([
        expect.objectContaining({
          id: wellConfiguredSsoConnector.id,
          config: expectedConfig,
        }),
      ]);
    }
  );

  it.each(['.custom { color: blue; }', '', null])(
    'rejects POST /organizations with customCss=%p for create:organizations',
    async (customCss) => {
      const { app, insert } = buildOrganizationsApp(CreateOrganizations);
      const response = await request(app.callback())
        .post('/organizations')
        .send({ name: 'Acme', customCss });

      expect(response.status).toBe(403);
      expect(response.body).toMatchObject({
        code: 'auth.forbidden',
        data: { requiredScopes: [All] },
      });
      expect(insert).not.toHaveBeenCalled();
    }
  );

  it('allows POST /organizations without customCss for create:organizations and with customCss for all', async () => {
    const scoped = buildOrganizationsApp(CreateOrganizations);
    const scopedResponse = await request(scoped.app.callback())
      .post('/organizations')
      .send({ name: 'Acme' });
    expect(scopedResponse.status).toBe(201);
    expect(scoped.insert).toHaveBeenCalledTimes(1);

    const full = buildOrganizationsApp(All);
    const fullResponse = await request(full.app.callback())
      .post('/organizations')
      .send({ name: 'Acme', customCss: '.ok {}' });
    expect(fullResponse.status).toBe(201);
    expect(full.insert).toHaveBeenCalledTimes(1);
  });

  it.each(['.custom { color: blue; }', '', null])(
    'rejects PATCH /organizations/:id with customCss=%p for update:organizations',
    async (customCss) => {
      const { app, updateById } = buildOrganizationsApp(UpdateOrganizations);
      const response = await request(app.callback())
        .patch('/organizations/org-1')
        .send({ name: 'Acme Updated', customCss });

      expect(response.status).toBe(403);
      expect(response.body).toMatchObject({
        code: 'auth.forbidden',
        data: { requiredScopes: [All] },
      });
      expect(updateById).not.toHaveBeenCalled();
    }
  );

  it('allows PATCH /organizations/:id without customCss for update:organizations and with customCss for all', async () => {
    const scoped = buildOrganizationsApp(UpdateOrganizations);
    const scopedResponse = await request(scoped.app.callback())
      .patch('/organizations/org-1')
      .send({ name: 'Acme Updated', isMfaRequired: true });
    expect(scopedResponse.status).toBe(200);
    expect(scoped.updateById).toHaveBeenCalledTimes(1);

    const full = buildOrganizationsApp(All);
    const fullResponse = await request(full.app.callback())
      .patch('/organizations/org-1')
      .send({ customCss: null });
    expect(fullResponse.status).toBe(200);
    expect(full.updateById).toHaveBeenCalledTimes(1);
  });
});

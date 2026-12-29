import { ManagementApiScope, PredefinedScope } from '@logto/schemas';
import Koa from 'koa';
import Router from 'koa-router';
import request from 'supertest';

import koaErrorHandler from '#src/middleware/koa-error-handler.js';
import koaI18next from '#src/middleware/koa-i18next.js';
import {
  isManagementApiPermissionMiddleware,
  registerManagementApiPolicyEnforcer,
} from '#src/middleware/koa-management-api-permission.js';
import { MockTenant } from '#src/test-utils/tenant.js';

import applicationRoutes from './applications/application.js';
import captchaProviderRoutes from './captcha-provider/index.js';
import cimdRoutes from './cimd.js';
import connectorRoutes from './connector/index.js';
import dashboardRoutes from './dashboard.js';
import domainRoutes from './domain.js';
import emailTemplateRoutes from './email-template/index.js';
import logRoutes from './log.js';
import logtoConfigRoutes from './logto-config/index.js';
import resourceRoutes from './resource.js';
import resourceScopeRoutes from './resource.scope.js';
import roleRoutes from './role.js';
import roleScopeRoutes from './role.scope.js';
import samlApplicationRoutes from './saml-application/index.js';
import secretsRoutes from './secret.js';
import sentinelActivitiesRoutes from './sentinel-activities.js';
import ssoConnectors from './sso-connector/index.js';
import systemRoutes from './system.js';
import type { ManagementApiRouter } from './types.js';
import userAssetsRoutes from './user-assets.js';

const {
  ReadApplications,
  ReadRoles,
  ReadApiResources,
  ReadConnectors,
  ReadTenantSettings,
  ReadLogs,
  ReadDashboard,
} = ManagementApiScope;
const { All } = PredefinedScope;

const expectedRouteScopes: Readonly<
  Record<string, ManagementApiScope | PredefinedScope.All | undefined>
> = {
  // Applications, SAML applications & CIMD (14 GETs + 31 all-only writes)
  'GET /applications': ReadApplications,
  'POST /applications': All,
  'GET /applications/:id': ReadApplications,
  'PATCH /applications/:id': All,
  'DELETE /applications/:id': All,
  'PATCH /applications/:applicationId/custom-data': All,
  'GET /applications/:applicationId/roles': ReadApplications,
  'POST /applications/:applicationId/roles': All,
  'PUT /applications/:applicationId/roles': All,
  'DELETE /applications/:applicationId/roles/:roleId': All,
  'GET /applications/:id/organizations': ReadApplications,
  'GET /applications/:applicationId/access-control': ReadApplications,
  'PUT /applications/:applicationId/access-control': All,
  'GET /applications/:applicationId/provider-token-grants': ReadApplications,
  'PUT /applications/:applicationId/provider-token-grants/:connectorId': All,
  'DELETE /applications/:applicationId/provider-token-grants/:connectorId': All,
  'GET /applications/:applicationId/sign-in-experience': ReadApplications,
  'PUT /applications/:applicationId/sign-in-experience': All,
  'GET /applications/:applicationId/user-consent-scopes': ReadApplications,
  'POST /applications/:applicationId/user-consent-scopes': All,
  'DELETE /applications/:applicationId/user-consent-scopes/:scopeType/:scopeId': All,
  'GET /applications/:id/protected-app-metadata/custom-domains': ReadApplications,
  'POST /applications/:id/protected-app-metadata/custom-domains': All,
  'DELETE /applications/:id/protected-app-metadata/custom-domains/:domain': All,
  'DELETE /applications/:id/legacy-secret': All,
  'GET /applications/:id/secrets': ReadApplications,
  'POST /applications/:id/secrets': All,
  'DELETE /applications/:id/secrets/:name': All,
  'PATCH /applications/:id/secrets/:name': All,
  'DELETE /applications/:id/users/:userId/consent': All,
  'GET /applications/:id/users/:userId/consent-organizations': ReadApplications,
  'PUT /applications/:id/users/:userId/consent-organizations': All,
  'POST /applications/:id/users/:userId/consent-organizations': All,
  'DELETE /applications/:id/users/:userId/consent-organizations/:organizationId': All,
  'GET /cimd/user-consent-scopes': ReadApplications,
  'POST /cimd/user-consent-scopes': All,
  'DELETE /cimd/user-consent-scopes/:scopeType/:scopeId': All,
  'POST /saml-applications': All,
  'GET /saml-applications/:id': ReadApplications,
  'PATCH /saml-applications/:id': All,
  'DELETE /saml-applications/:id': All,
  'GET /saml-applications/:id/secrets': ReadApplications,
  'POST /saml-applications/:id/secrets': All,
  'DELETE /saml-applications/:id/secrets/:secretId': All,
  'PATCH /saml-applications/:id/secrets/:secretId': All,

  // Roles (5 GETs + 9 all-only writes)
  'GET /roles': ReadRoles,
  'POST /roles': All,
  'GET /roles/:id': ReadRoles,
  'PATCH /roles/:id': All,
  'DELETE /roles/:id': All,
  'GET /roles/:id/users': ReadRoles,
  'POST /roles/:id/users': All,
  'DELETE /roles/:id/users/:userId': All,
  'GET /roles/:id/applications': ReadRoles,
  'POST /roles/:id/applications': All,
  'DELETE /roles/:id/applications/:applicationId': All,
  'GET /roles/:id/scopes': ReadRoles,
  'POST /roles/:id/scopes': All,
  'DELETE /roles/:id/scopes/:scopeId': All,

  // API resources (3 GETs + 7 all-only writes)
  'GET /resources': ReadApiResources,
  'POST /resources': All,
  'GET /resources/:id': ReadApiResources,
  'PATCH /resources/:id': All,
  'PATCH /resources/:id/is-default': All,
  'DELETE /resources/:id': All,
  'GET /resources/:resourceId/scopes': ReadApiResources,
  'POST /resources/:resourceId/scopes': All,
  'PATCH /resources/:resourceId/scopes/:scopeId': All,
  'DELETE /resources/:resourceId/scopes/:scopeId': All,

  // Connectors & Enterprise SSO (9 GETs + 13 all-only writes)
  'GET /connector-factories': ReadConnectors,
  'GET /connector-factories/:id': ReadConnectors,
  'POST /connectors': All,
  'GET /connectors': ReadConnectors,
  'GET /connectors/:id': ReadConnectors,
  'DELETE /connectors/:id': All,
  'PATCH /connectors/:id': All,
  'POST /connectors/:connectorId/authorization-uri': All,
  'POST /connectors/:factoryId/test': All,
  'GET /sso-connector-providers': ReadConnectors,
  'POST /sso-connectors': All,
  'GET /sso-connectors': ReadConnectors,
  'GET /sso-connectors/:id': ReadConnectors,
  'DELETE /sso-connectors/:id': All,
  'PATCH /sso-connectors/:id': All,
  'PUT /sso-connectors/:id/idp-initiated-auth-config': All,
  'GET /sso-connectors/:id/idp-initiated-auth-config': ReadConnectors,
  'DELETE /sso-connectors/:id/idp-initiated-auth-config': All,
  'GET /sso-connectors/:id/signing-keys': ReadConnectors,
  'POST /sso-connectors/:id/signing-keys': All,
  'PATCH /sso-connectors/:id/signing-keys/:keyId': All,
  'DELETE /sso-connectors/:id/signing-keys/:keyId': All,

  // Tenant settings (21 GETs + 30 all-only writes)
  'GET /captcha-provider': ReadTenantSettings,
  'PUT /captcha-provider': All,
  'DELETE /captcha-provider': All,
  'PUT /email-templates': All,
  'GET /email-templates': ReadTenantSettings,
  'GET /email-templates/:id': ReadTenantSettings,
  'PATCH /email-templates/:id/details': All,
  'DELETE /email-templates/:id': All,
  'DELETE /email-templates': All,
  'GET /domains': ReadTenantSettings,
  'GET /domains/:id': ReadTenantSettings,
  'GET /domains/:id/verification-files': ReadTenantSettings,
  'PUT /domains/:id/verification-files': All,
  'POST /domains': All,
  'POST /domains/cleanup': All,
  'DELETE /domains/:id': All,
  'GET /configs/admin-console': ReadTenantSettings,
  'PATCH /configs/admin-console': All,
  'GET /configs/oidc/session': ReadTenantSettings,
  'PATCH /configs/oidc/session': All,
  'GET /configs/oidc/:keyType': ReadTenantSettings,
  'DELETE /configs/oidc/:keyType/:keyId': All,
  'POST /configs/oidc/:keyType/rotate': All,
  'GET /configs/actions': ReadTenantSettings,
  'POST /configs/actions/test': All,
  'GET /configs/actions/:actionType': ReadTenantSettings,
  'PUT /configs/actions/:actionType': All,
  'PATCH /configs/actions/:actionType': All,
  'DELETE /configs/actions/:actionType': All,
  'GET /configs/cimd': ReadTenantSettings,
  'PATCH /configs/cimd': All,
  // The response contains fixed verification codes, so reading it is not a read-only scope.
  'GET /configs/test-identifiers': All,
  'PUT /configs/test-identifiers': All,
  'GET /configs/demo-apps': ReadTenantSettings,
  'PUT /configs/demo-apps': All,
  'GET /configs/id-token': ReadTenantSettings,
  'PUT /configs/id-token': All,
  'GET /configs/oidc-conformance': ReadTenantSettings,
  'PATCH /configs/oidc-conformance': All,
  'PUT /configs/jwt-customizer/:tokenTypePath': All,
  'PATCH /configs/jwt-customizer/:tokenTypePath': All,
  'GET /configs/jwt-customizer': ReadTenantSettings,
  'GET /configs/jwt-customizer/:tokenTypePath': ReadTenantSettings,
  'DELETE /configs/jwt-customizer/:tokenTypePath': All,
  'POST /configs/jwt-customizer/test': All,
  'GET /systems/application': ReadTenantSettings,
  'GET /systems/license': ReadTenantSettings,
  'GET /systems/license/usage-statement': ReadTenantSettings,
  'PUT /systems/license': All,
  'GET /user-assets/service-status': ReadTenantSettings,
  'POST /user-assets': All,
  'POST /sentinel-activities/delete': All,
  'DELETE /secrets/:id': All,

  // Logs (2 GETs + 1 all-only write)
  'GET /logs': ReadLogs,
  'GET /logs/:id': ReadLogs,
  'DELETE /logs': All,

  // Dashboard (3 GETs)
  'GET /dashboard/users/total': ReadDashboard,
  'GET /dashboard/users/new': ReadDashboard,
  'GET /dashboard/users/active': ReadDashboard,
};

const requestMethods = new Map(
  (['delete', 'get', 'head', 'patch', 'post', 'put'] as const).map((verb) => [
    verb.toUpperCase(),
    verb,
  ])
);

const buildReadOnlyDomainsApp = (scope: ManagementApiScope | PredefinedScope.All) => {
  const tenant = new MockTenant();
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
  router.use(async (ctx) => {
    ctx.status = 204;
  });

  applicationRoutes(router, tenant);
  cimdRoutes(router, tenant);
  samlApplicationRoutes(router, tenant);
  roleRoutes(router, tenant);
  roleScopeRoutes(router, tenant);
  resourceRoutes(router, tenant);
  resourceScopeRoutes(router, tenant);
  connectorRoutes(router, tenant);
  ssoConnectors(router, tenant);
  captchaProviderRoutes(router, tenant);
  emailTemplateRoutes(router, tenant);
  domainRoutes(router, tenant);
  logtoConfigRoutes(router, tenant);
  systemRoutes(router, tenant);
  userAssetsRoutes(router, tenant);
  sentinelActivitiesRoutes(router, tenant);
  secretsRoutes(router, tenant);
  logRoutes(router, tenant);
  dashboardRoutes(router, tenant);

  const app = new Koa();
  app.use(koaI18next());
  app.use(koaErrorHandler());
  app.use(router.routes()).use(router.allowedMethods());

  return { app, router };
};

describe('Remaining read-only Management API scopes', () => {
  it('declares the expected policy on every mounted route across the 7 read-only domains', () => {
    const { router } = buildReadOnlyDomainsApp(All);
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
    ReadApplications,
    ReadRoles,
    ReadApiResources,
    ReadConnectors,
    ReadTenantSettings,
    ReadLogs,
    ReadDashboard,
    All,
  ])('enforces all mounted routes across the 7 read-only domains for %s', async (scope) => {
    const { app, router } = buildReadOnlyDomainsApp(scope);
    const client = request(app.callback());

    for (const layer of router.stack.filter(({ methods }) => methods.length > 0)) {
      const parameters = Object.fromEntries(layer.paramNames.map(({ name }) => [name, 'id']));
      const path = layer.url(parameters);
      for (const method of layer.methods) {
        const route = `${method === 'HEAD' ? 'GET' : method} ${layer.path}`;
        const requiredScope = expectedRouteScopes[route];
        const verb = requestMethods.get(method);
        if (!requiredScope || !verb) {
          throw new Error(`Unexpected read-only domain route: ${method} ${layer.path}`);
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

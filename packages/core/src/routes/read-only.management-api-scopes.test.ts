/* eslint-disable max-lines -- covers all 7 remaining read-only Management API domains (54 GET routes + write boundaries) and credential masking in one suite. */
import {
  type ApplicationSecret,
  type CaptchaConfig,
  CaptchaType,
  internalPrefix,
  LogtoActionKey,
  LogtoJwtTokenKey,
  LogtoJwtTokenKeyType,
  ManagementApiScope,
  PredefinedScope,
  readOnlyAccessHeader,
  type Role,
  RoleType,
  SsoProviderType,
} from '@logto/schemas';
import { pickDefault } from '@logto/shared/esm';
import Koa from 'koa';
import Router from 'koa-router';
import request from 'supertest';

import {
  mockApplication,
  mockGoogleConnector,
  wellConfiguredSsoConnector,
} from '#src/__mocks__/index.js';
import koaErrorHandler from '#src/middleware/koa-error-handler.js';
import koaI18next from '#src/middleware/koa-i18next.js';
import {
  isManagementApiPermissionMiddleware,
  registerManagementApiPolicyEnforcer,
} from '#src/middleware/koa-management-api-permission.js';
import koaReadOnlyAccess from '#src/middleware/koa-read-only-access.js';
import { MockTenant } from '#src/test-utils/tenant.js';

import type { ManagementApiRouter } from './types.js';

const { jest } = import.meta;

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
  // Applications, SAML applications & CIMD (13 GETs + 28 all-only writes)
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

  // Tenant settings (19 GETs + 28 all-only writes)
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
  'GET /configs/id-token': ReadTenantSettings,
  'PUT /configs/id-token': All,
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

const mockRegularApp = {
  ...mockApplication,
  id: 'app-regular',
  secret: 'legacy_client_secret',
};

const mockInternalApp = {
  ...mockApplication,
  id: 'app-internal',
  secret: `${internalPrefix}internal_secret`,
};

const mockRole: Role = {
  tenantId: 'fake_tenant',
  id: 'role-1',
  name: 'reader',
  description: 'reader role',
  type: RoleType.MachineToMachine,
  isDefault: false,
};

const mockAppSecret: ApplicationSecret = {
  tenantId: 'fake_tenant',
  applicationId: mockRegularApp.id,
  name: 'default',
  value: 'app_secret_super_sensitive',
  createdAt: 1_700_000_000_000,
  expiresAt: null,
};

const mockAction = {
  script: 'export default async function () { return true; }',
  environmentVariables: { API_SECRET: 'action_env_secret' },
};

const mockJwtCustomizer = {
  script: 'const getCustomJwtClaims = async () => ({});',
  environmentVariables: { JWT_SECRET: 'jwt_env_secret' },
};

const fetchConnectorProviderDetails = jest.fn(
  async (connector: typeof wellConfiguredSsoConnector) => ({
    ...connector,
    name: 'OIDC',
    providerType: SsoProviderType.OIDC,
    providerLogo: 'https://example.com/logo.svg',
    providerLogoDark: 'https://example.com/logo-dark.svg',
    providerConfig: {
      issuer: 'https://idp.example.com',
      clientSecret: 'leaked_oidc_client_secret',
    },
  })
);

const actualSsoConnectorUtils = await import('./sso-connector/utils.js');

jest.unstable_mockModule('./sso-connector/utils.js', () => ({
  ...actualSsoConnectorUtils,
  fetchConnectorProviderDetails,
}));

const applicationRoutes = await pickDefault(import('./applications/application.js'));
const captchaProviderRoutes = await pickDefault(import('./captcha-provider/index.js'));
const cimdRoutes = await pickDefault(import('./cimd.js'));
const connectorRoutes = await pickDefault(import('./connector/index.js'));
const dashboardRoutes = await pickDefault(import('./dashboard.js'));
const domainRoutes = await pickDefault(import('./domain.js'));
const emailTemplateRoutes = await pickDefault(import('./email-template/index.js'));
const logRoutes = await pickDefault(import('./log.js'));
const logtoConfigRoutes = await pickDefault(import('./logto-config/index.js'));
const resourceRoutes = await pickDefault(import('./resource.js'));
const resourceScopeRoutes = await pickDefault(import('./resource.scope.js'));
const roleRoutes = await pickDefault(import('./role.js'));
const roleScopeRoutes = await pickDefault(import('./role.scope.js'));
const samlApplicationRoutes = await pickDefault(import('./saml-application/index.js'));
const secretsRoutes = await pickDefault(import('./secret.js'));
const sentinelActivitiesRoutes = await pickDefault(import('./sentinel-activities.js'));
const ssoConnectors = await pickDefault(import('./sso-connector/index.js'));
const systemRoutes = await pickDefault(import('./system.js'));
const userAssetsRoutes = await pickDefault(import('./user-assets.js'));

const buildReadOnlyDomainsApp = (
  scope: ManagementApiScope | PredefinedScope.All,
  options?: { authorizeOnly?: boolean; captchaConfig?: CaptchaConfig }
) => {
  const { authorizeOnly = false, captchaConfig } = options ?? {};

  const tenant = new MockTenant(
    undefined,
    {
      applications: {
        findApplications: jest.fn(async () => [mockRegularApp, mockInternalApp]),
        countApplications: jest.fn(async () => ({ count: 2 })),
        findApplicationById: jest.fn(async () => mockRegularApp),
        countM2mApplicationsByIds: jest.fn(async () => ({ count: 1 })),
        findM2mApplicationsByIds: jest.fn(async () => [mockRegularApp]),
      },
      applicationSecrets: {
        getSecretsByApplicationId: jest.fn(async () => [mockAppSecret]),
      },
      roles: {
        findRoleById: jest.fn(async () => mockRole),
      },
      applicationsRoles: {
        findApplicationsRolesByApplicationId: jest.fn(async () => []),
        findApplicationsRolesByRoleId: jest.fn(async () => [
          {
            tenantId: 'fake_tenant',
            id: 'rel-1',
            applicationId: mockRegularApp.id,
            roleId: mockRole.id,
          },
        ]),
      },
      captchaProviders: {
        findCaptchaProvider: jest.fn(async () =>
          captchaConfig
            ? {
                tenantId: 'fake_tenant',
                id: 'default',
                config: captchaConfig,
                createdAt: 1_700_000_000_000,
                updatedAt: 1_700_000_000_000,
              }
            : undefined
        ),
      },
    },
    {
      getLogtoConnectors: jest.fn(async () => [mockGoogleConnector]),
      getLogtoConnectorById: jest.fn(async () => mockGoogleConnector),
    },
    {
      ssoConnectors: {
        getSsoConnectors: jest.fn(
          async (): Promise<[number, Array<typeof wellConfiguredSsoConnector>]> => [
            1,
            [wellConfiguredSsoConnector],
          ]
        ),
        getSsoConnectorById: jest.fn(async () => wellConfiguredSsoConnector),
      },
    }
  );

  /* eslint-disable @silverhand/fp/no-mutation -- stub logtoConfigs methods for masking tests */
  tenant.logtoConfigs.getActions = jest.fn(async () => ({
    [LogtoActionKey.PreRegister]: mockAction,
  })) as never;
  tenant.logtoConfigs.getAction = jest.fn(async () => mockAction) as never;
  tenant.logtoConfigs.getJwtCustomizers = jest.fn(async () => ({
    [LogtoJwtTokenKey.AccessToken]: mockJwtCustomizer,
  })) as never;
  tenant.logtoConfigs.getJwtCustomizer = jest.fn(async () => mockJwtCustomizer) as never;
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
    const { router } = buildReadOnlyDomainsApp(All, { authorizeOnly: true });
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
    const { app, router } = buildReadOnlyDomainsApp(scope, { authorizeOnly: true });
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

describe('Read-only Management API credential masking', () => {
  it('masks application legacy secret and application secrets for read:applications while preserving assertNotReadOnly', async () => {
    const { app } = buildReadOnlyDomainsApp(ReadApplications);
    const client = request(app.callback());

    const listResponse = await client.get('/applications');
    expect(listResponse.status).toBe(200);
    expect(listResponse.body[0]).toMatchObject({ id: mockRegularApp.id, secret: '******' });
    expect(listResponse.body[1]).toMatchObject({ id: mockInternalApp.id });
    expect(listResponse.body[1]).not.toHaveProperty('secret');

    const getResponse = await client.get(`/applications/${mockRegularApp.id}`);
    expect(getResponse.status).toBe(200);
    expect(getResponse.body).toMatchObject({ id: mockRegularApp.id, secret: '******' });

    const secretsResponse = await client.get(`/applications/${mockRegularApp.id}/secrets`);
    expect(secretsResponse.status).toBe(200);
    expect(secretsResponse.body).toEqual([
      expect.objectContaining({ name: mockAppSecret.name, value: '******' }),
    ]);

    const readOnlySecretsResponse = await client
      .get(`/applications/${mockRegularApp.id}/secrets`)
      .set(readOnlyAccessHeader, 'true');
    expect(readOnlySecretsResponse.status).toBe(403);
    expect(readOnlySecretsResponse.body).toHaveProperty('code', 'auth.read_only_access');
  });

  it('masks application secrets on GET /roles/:id/applications for read:roles', async () => {
    const { app } = buildReadOnlyDomainsApp(ReadRoles);
    const response = await request(app.callback()).get(`/roles/${mockRole.id}/applications`);

    expect(response.status).toBe(200);
    expect(response.body).toEqual([
      expect.objectContaining({ id: mockRegularApp.id, secret: '******' }),
    ]);
  });

  it('masks connector config and SSO connector config/providerConfig fail-closed for read:connectors', async () => {
    const { app } = buildReadOnlyDomainsApp(ReadConnectors);
    const client = request(app.callback());

    const connectorsList = await client.get('/connectors');
    const connectorDetail = await client.get(`/connectors/${mockGoogleConnector.dbEntry.id}`);
    expect(connectorsList.status).toBe(200);
    expect(connectorDetail.status).toBe(200);
    expect(connectorsList.body[0]).toMatchObject({ config: {} });
    expect(connectorDetail.body).toMatchObject({ config: {} });

    const ssoList = await client.get('/sso-connectors');
    const ssoDetail = await client.get(`/sso-connectors/${wellConfiguredSsoConnector.id}`);
    expect(ssoList.status).toBe(200);
    expect(ssoDetail.status).toBe(200);
    expect(ssoList.body[0]).toMatchObject({ config: {}, providerConfig: {} });
    expect(ssoDetail.body).toMatchObject({ config: {}, providerConfig: {} });
  });

  const captchaConfigs: CaptchaConfig[] = [
    { type: CaptchaType.Turnstile, siteKey: 'site', secretKey: 'turnstile_secret' },
    {
      type: CaptchaType.RecaptchaEnterprise,
      siteKey: 'site',
      secretKey: 'recaptcha_secret',
      projectId: 'proj',
    },
    {
      type: CaptchaType.Cap,
      endpoint: 'https://cap.example.com',
      siteKey: 'site',
      secretKey: 'cap_secret',
    },
    { type: CaptchaType.Geetest, siteKey: 'site', secretKey: 'geetest_secret' },
    { type: CaptchaType.FriendlyCaptcha, siteKey: 'site', secretKey: 'friendly_secret' },
  ];

  it.each(captchaConfigs)(
    'masks CAPTCHA secretKey for $type under read:tenant_settings',
    async (captchaConfig) => {
      const { app } = buildReadOnlyDomainsApp(ReadTenantSettings, { captchaConfig });
      const response = await request(app.callback()).get('/captcha-provider');

      expect(response.status).toBe(200);
      expect(response.body.config).toMatchObject({
        type: captchaConfig.type,
        siteKey: 'site',
        secretKey: '******',
      });
    }
  );

  it('masks Actions and JWT customizer environmentVariables while keeping script readable under read:tenant_settings', async () => {
    const { app } = buildReadOnlyDomainsApp(ReadTenantSettings);
    const client = request(app.callback());

    const actionsList = await client.get('/configs/actions');
    const actionDetail = await client.get(`/configs/actions/${LogtoActionKey.PreRegister}`);
    expect(actionsList.status).toBe(200);
    expect(actionDetail.status).toBe(200);
    expect(actionsList.body[0].value).toMatchObject({
      script: mockAction.script,
      environmentVariables: { API_SECRET: '******' },
    });
    expect(actionDetail.body).toMatchObject({
      script: mockAction.script,
      environmentVariables: { API_SECRET: '******' },
    });

    const jwtList = await client.get('/configs/jwt-customizer');
    const jwtDetail = await client.get(
      `/configs/jwt-customizer/${LogtoJwtTokenKeyType.AccessToken}`
    );
    expect(jwtList.status).toBe(200);
    expect(jwtDetail.status).toBe(200);
    expect(jwtList.body[0].value).toMatchObject({
      script: mockJwtCustomizer.script,
      environmentVariables: { JWT_SECRET: '******' },
    });
    expect(jwtDetail.body).toMatchObject({
      script: mockJwtCustomizer.script,
      environmentVariables: { JWT_SECRET: '******' },
    });
  });
});
/* eslint-enable max-lines */

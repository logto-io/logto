import {
  type ApplicationSecret,
  type CaptchaConfig,
  CaptchaType,
  internalPrefix,
  LogtoActionKey,
  LogtoJwtTokenKey,
  LogtoJwtTokenKeyType,
  ManagementApiScope,
  type PredefinedScope,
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
import { registerManagementApiPolicyEnforcer } from '#src/middleware/koa-management-api-permission.js';
import koaReadOnlyAccess from '#src/middleware/koa-read-only-access.js';
import { MockTenant } from '#src/test-utils/tenant.js';

import type { ManagementApiRouter } from './types.js';

const { jest } = import.meta;

const { ReadApplications, ReadRoles, ReadConnectors, ReadTenantSettings } = ManagementApiScope;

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
const connectorRoutes = await pickDefault(import('./connector/index.js'));
const logtoConfigRoutes = await pickDefault(import('./logto-config/index.js'));
const roleRoutes = await pickDefault(import('./role.js'));
const ssoConnectors = await pickDefault(import('./sso-connector/index.js'));

const buildMaskingApp = (
  scope: ManagementApiScope | PredefinedScope.All,
  options?: { captchaConfig?: CaptchaConfig }
) => {
  const { captchaConfig } = options ?? {};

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

  applicationRoutes(router, tenant);
  roleRoutes(router, tenant);
  connectorRoutes(router, tenant);
  ssoConnectors(router, tenant);
  captchaProviderRoutes(router, tenant);
  logtoConfigRoutes(router, tenant);

  const app = new Koa();
  app.use(koaI18next());
  app.use(koaErrorHandler());
  app.use(router.routes()).use(router.allowedMethods());

  return { app };
};

describe('Read-only Management API credential masking', () => {
  it('masks application legacy secret and application secrets for read:applications while preserving assertNotReadOnly', async () => {
    const { app } = buildMaskingApp(ReadApplications);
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
    const { app } = buildMaskingApp(ReadRoles);
    const response = await request(app.callback()).get(`/roles/${mockRole.id}/applications`);

    expect(response.status).toBe(200);
    expect(response.body).toEqual([
      expect.objectContaining({ id: mockRegularApp.id, secret: '******' }),
    ]);
  });

  it('masks connector config and SSO connector config/providerConfig fail-closed for read:connectors', async () => {
    const { app } = buildMaskingApp(ReadConnectors);
    const client = request(app.callback());

    const connectorsList = await client.get('/connectors');
    const connectorDetail = await client.get(`/connectors/${mockGoogleConnector.dbEntry.id}`);
    expect(connectorsList.status).toBe(200);
    expect(connectorDetail.status).toBe(200);
    expect(connectorsList.body[0].config).toEqual({});
    expect(connectorDetail.body.config).toEqual({});
    expect(JSON.stringify(connectorsList.body)).not.toContain('fake_client_secret');
    expect(JSON.stringify(connectorDetail.body)).not.toContain('fake_client_secret');

    const ssoList = await client.get('/sso-connectors');
    const ssoDetail = await client.get(`/sso-connectors/${wellConfiguredSsoConnector.id}`);
    expect(ssoList.status).toBe(200);
    expect(ssoDetail.status).toBe(200);
    expect(ssoList.body[0].config).toEqual({});
    expect(ssoList.body[0].providerConfig).toEqual({});
    expect(ssoDetail.body.config).toEqual({});
    expect(ssoDetail.body.providerConfig).toEqual({});
    expect(JSON.stringify(ssoList.body)).not.toContain('"clientSecret"');
    expect(JSON.stringify(ssoList.body)).not.toContain('leaked_oidc_client_secret');
    expect(JSON.stringify(ssoDetail.body)).not.toContain('"clientSecret"');
    expect(JSON.stringify(ssoDetail.body)).not.toContain('leaked_oidc_client_secret');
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
    {
      type: CaptchaType.FCaptcha,
      endpoint: 'https://fcaptcha.example.com',
      siteKey: 'site',
      secretKey: 'fcaptcha_secret',
    },
    { type: CaptchaType.Geetest, siteKey: 'site', secretKey: 'geetest_secret' },
    { type: CaptchaType.FriendlyCaptcha, siteKey: 'site', secretKey: 'friendly_secret' },
  ];

  it.each(captchaConfigs)(
    'masks CAPTCHA secretKey for $type under read:tenant_settings',
    async (captchaConfig) => {
      const { app } = buildMaskingApp(ReadTenantSettings, { captchaConfig });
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
    const { app } = buildMaskingApp(ReadTenantSettings);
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

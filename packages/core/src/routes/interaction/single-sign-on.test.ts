import { InteractionEvent } from '@logto/schemas';
import { createMockUtils } from '@logto/shared/esm';

import { mockSignInExperience } from '#src/__mocks__/index.js';
import { wellConfiguredSsoConnector } from '#src/__mocks__/sso.js';
import type koaAuditLog from '#src/middleware/koa-audit-log.js';
import { resetDevFeaturesEnabled, setDevFeaturesEnabled } from '#src/test-utils/dev-features.js';
import { createMockLogContext } from '#src/test-utils/koa-audit-log.js';
import { createMockProvider } from '#src/test-utils/oidc-provider.js';
import { MockTenant } from '#src/test-utils/tenant.js';
import { createRequester } from '#src/utils/test-utils.js';

import { interactionPrefix, ssoPath } from './const.js';

const { jest } = import.meta;
const { mockEsmWithActual } = createMockUtils(jest);

const { getSsoAuthentication, handleSsoAuthentication, registerWithSsoAuthentication } =
  await mockEsmWithActual('#src/libraries/verification-helpers/single-sign-on.js', () => ({
    getSsoAuthentication: jest.fn(),
    handleSsoAuthentication: jest.fn().mockResolvedValue('foo'),
    registerWithSsoAuthentication: jest.fn().mockResolvedValue({ id: 'foo' }),
  }));

await mockEsmWithActual('#src/libraries/verification-helpers/single-sign-on-session.js', () => ({
  getSingleSignOnAuthenticationResult: jest.fn().mockResolvedValue({ userInfo: { id: 'foo' } }),
}));

const { createLog, prependAllLogEntries } = createMockLogContext();

await mockEsmWithActual(
  '#src/middleware/koa-audit-log.js',
  (): { default: typeof koaAuditLog } => ({
    // eslint-disable-next-line unicorn/consistent-function-scoping -- mirrors `koaAuditLog`, a factory that returns a middleware
    default: () => async (ctx, next) => {
      ctx.createLog = createLog;
      ctx.prependAllLogEntries = prependAllLogEntries;

      return next();
    },
  })
);

const getSsoConnectorById = jest.fn();

const { default: interactionRoutes } = await import('./index.js');

describe('interaction single sign on routes', () => {
  const sessionRequest = createRequester({
    anonymousRoutes: interactionRoutes,
    tenantContext: new MockTenant(
      createMockProvider(
        jest.fn().mockResolvedValue({
          params: {},
          jti: 'jti',
          result: { event: InteractionEvent.SignIn },
        })
      ),
      {
        signInExperiences: {
          findDefaultSignInExperience: jest.fn().mockResolvedValue(mockSignInExperience),
        },
      },
      undefined,
      {
        ssoConnectors: { getSsoConnectorById },
        actions: { isActionEnabled: jest.fn().mockResolvedValue(false) },
      }
    ),
  });
  const post = async (path: string, bypassMfa: boolean) => {
    getSsoConnectorById.mockResolvedValue({ ...wellConfiguredSsoConnector, bypassMfa });

    return sessionRequest
      .post(`${interactionPrefix}/${ssoPath}/${wellConfiguredSsoConnector.id}/${path}`)
      .send({});
  };
  const allowedCases = [
    { bypassMfa: true, isDevFeaturesEnabled: true },
    { bypassMfa: false, isDevFeaturesEnabled: false },
  ];

  afterEach(() => {
    jest.clearAllMocks();
    resetDevFeaturesEnabled();
  });

  describe('POST /interaction/single-sign-on/:connectorId/authentication', () => {
    it('should refuse a connector with bypass off before the result is stored', async () => {
      const response = await post('authentication', false);

      expect(response.status).toBe(422);
      expect(getSsoAuthentication).not.toBeCalled();
      expect(handleSsoAuthentication).not.toBeCalled();
    });

    it.each(allowedCases)(
      'should sign in with bypass: $bypassMfa, dev features: $isDevFeaturesEnabled',
      async ({ bypassMfa, isDevFeaturesEnabled }) => {
        setDevFeaturesEnabled(isDevFeaturesEnabled);
        const response = await post('authentication', bypassMfa);

        expect(response.status).toBe(200);
        expect(response.body).toEqual({ redirectTo: 'redirectTo' });
      }
    );
  });

  describe('POST /interaction/single-sign-on/:connectorId/registration', () => {
    it('should refuse a connector with bypass off before the user is created', async () => {
      const response = await post('registration', false);

      expect(response.status).toBe(422);
      expect(registerWithSsoAuthentication).not.toBeCalled();
    });

    it.each(allowedCases)(
      'should register with bypass: $bypassMfa, dev features: $isDevFeaturesEnabled',
      async ({ bypassMfa, isDevFeaturesEnabled }) => {
        setDevFeaturesEnabled(isDevFeaturesEnabled);
        const response = await post('registration', bypassMfa);

        expect(response.status).toBe(200);
        expect(registerWithSsoAuthentication).toBeCalledTimes(1);
        expect(getSsoConnectorById).toBeCalledTimes(isDevFeaturesEnabled ? 1 : 0);
      }
    );
  });
});

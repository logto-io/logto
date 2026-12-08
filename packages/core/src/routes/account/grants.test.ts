import { UserScope } from '@logto/core-kit';
import { AccountCenterControlValue } from '@logto/schemas';
import { pickDefault } from '@logto/shared/esm';

import { mockUser } from '#src/__mocks__/index.js';
import RequestError from '#src/errors/RequestError/index.js';
import { DeletionError } from '#src/errors/SlonikError/index.js';
import koaErrorHandler from '#src/middleware/koa-error-handler.js';
import koaI18next from '#src/middleware/koa-i18next.js';
import koaSlonikErrorHandler from '#src/middleware/koa-slonik-error-handler.js';
import type Libraries from '#src/tenants/Libraries.js';
import { resetDevFeaturesEnabled, setDevFeaturesEnabled } from '#src/test-utils/dev-features.js';
import { MockTenant, type Partial2 } from '#src/test-utils/tenant.js';
import { createRequester } from '#src/utils/test-utils.js';

const { jest } = import.meta;

const assertFirstPartyClient = jest.fn(async () => true);
jest.unstable_mockModule('#src/utils/assert-first-party-client.js', () => ({
  assertFirstPartyClient,
}));

const findUserActiveApplicationGrants = jest.fn(async () => [
  {
    id: 'grant-1',
    payload: {
      exp: 1_700_000_600,
      iat: 1_700_000_000,
      jti: 'jti-1',
      kind: 'Grant' as const,
      clientId: 'app-1',
      accountId: mockUser.id,
    },
    expiresAt: 1_700_000_600_000,
    application: {
      id: 'app-1',
      name: 'App One',
    },
    organizations: [{ id: 'org-1', name: 'Org One' }],
  },
]);
const revokeUserGrantById = jest.fn(async () => {
  await Promise.resolve();
});
const removeUserSessionAuthorizationByGrantId = jest.fn(async () => {
  await Promise.resolve();
});
const revokeUserApplicationGrants = jest.fn(async () => {
  await Promise.resolve();
});

const mockedLibraries = {
  session: {
    findUserActiveApplicationGrants,
    revokeUserGrantById,
    removeUserSessionAuthorizationByGrantId,
    revokeUserApplicationGrants,
  },
} satisfies Partial2<Libraries>;

const accountGrantRoutes = await pickDefault(import('./grants.js'));

const buildRequester = ({
  field = AccountCenterControlValue.Edit,
  identityVerified = true,
  scopes = new Set([UserScope.Sessions]),
  clientId = 'first-party-app',
  isFirstPartyClient = true,
}: {
  field?: AccountCenterControlValue;
  identityVerified?: boolean;
  scopes?: Set<string>;
  clientId?: string;
  isFirstPartyClient?: boolean;
} = {}) => {
  const tenantContext = new MockTenant(undefined, undefined, undefined, mockedLibraries);
  const deleteConsentOrganization = jest
    .spyOn(tenantContext.queries.applications.userConsentOrganizations, 'delete')
    .mockResolvedValue();

  const requester = createRequester({
    middlewares: [koaI18next(), koaErrorHandler(), koaSlonikErrorHandler()],
    authedRoutes: [
      (router) => {
        router.use(async (ctx, next) => {
          ctx.auth = {
            ...ctx.auth,
            id: mockUser.id,
            identityVerified,
            scopes,
            clientId,
            isFirstPartyClient,
          };
          ctx.accountCenter = {
            enabled: true,
            fields: { session: field },
          };
          ctx.appendDataHookContext = jest.fn();

          return next();
        });
      },
      accountGrantRoutes as never,
    ],
    tenantContext,
  });

  return { requester, tenantContext, deleteConsentOrganization };
};

describe('account grant routes', () => {
  afterEach(() => {
    jest.clearAllMocks();
    resetDevFeaturesEnabled();
  });

  it('returns active grants including consented organizations on GET /my-account/grants', async () => {
    setDevFeaturesEnabled(true);
    const { requester } = buildRequester({ field: AccountCenterControlValue.ReadOnly });

    const response = await requester.get('/my-account/grants?appType=thirdParty');

    expect(response.status).toBe(200);
    expect(findUserActiveApplicationGrants).toHaveBeenCalledWith(mockUser.id, 'thirdParty');
    expect(response.body).toEqual({
      grants: [
        expect.objectContaining({
          id: 'grant-1',
          organizations: [{ id: 'org-1', name: 'Org One' }],
        }),
      ],
    });
  });

  describe('when dev features are disabled', () => {
    it('does not register the application or consent-organization revocation endpoints', async () => {
      setDevFeaturesEnabled(false);
      const { requester, deleteConsentOrganization } = buildRequester();

      const orgResponse = await requester.delete(
        '/my-account/applications/app-1/consent-organizations/org-1'
      );
      const appResponse = await requester.delete('/my-account/applications/app-1');

      expect(orgResponse.status).toBe(404);
      expect(appResponse.status).toBe(404);
      expect(deleteConsentOrganization).not.toHaveBeenCalled();
      expect(revokeUserApplicationGrants).not.toHaveBeenCalled();
    });
  });

  describe('DELETE /my-account/applications/:applicationId/consent-organizations/:organizationId', () => {
    beforeEach(() => {
      setDevFeaturesEnabled(true);
    });

    it('deletes the consented organization row and returns 204', async () => {
      const { requester, deleteConsentOrganization } = buildRequester();

      const response = await requester.delete(
        '/my-account/applications/app-1/consent-organizations/org-1'
      );

      expect(response.status).toBe(204);
      expect(deleteConsentOrganization).toHaveBeenCalledWith({
        applicationId: 'app-1',
        userId: mockUser.id,
        organizationId: 'org-1',
      });
    });

    it('returns 404 when the organization consent record does not exist', async () => {
      const { requester, deleteConsentOrganization } = buildRequester();
      deleteConsentOrganization.mockRejectedValueOnce(
        new DeletionError('application_user_consent_organizations')
      );

      const response = await requester.delete(
        '/my-account/applications/app-1/consent-organizations/missing-org'
      );

      expect(response.status).toBe(404);
      expect(response.body).toHaveProperty('code', 'entity.not_found');
    });

    it.each([
      {
        name: 'identity is not verified',
        options: { identityVerified: false },
        status: 401,
        code: 'verification_record.permission_denied',
      },
      {
        name: 'session field is read-only',
        options: { field: AccountCenterControlValue.ReadOnly },
        status: 400,
        code: 'account_center.field_not_editable',
      },
      {
        name: 'sessions scope is missing',
        options: { scopes: new Set<string>() },
        status: 401,
        code: 'auth.unauthorized',
      },
    ])('rejects DELETE when $name', async ({ options, status, code }) => {
      const { requester, deleteConsentOrganization } = buildRequester(options);

      const response = await requester.delete(
        '/my-account/applications/app-1/consent-organizations/org-1'
      );

      expect(response.status).toBe(status);
      expect(response.body).toHaveProperty('code', code);
      expect(deleteConsentOrganization).not.toHaveBeenCalled();
    });

    it('rejects DELETE from a third-party application', async () => {
      assertFirstPartyClient.mockRejectedValueOnce(
        new RequestError({ code: 'auth.third_party_application_forbidden', status: 403 })
      );
      const { requester, deleteConsentOrganization } = buildRequester({
        clientId: 'third-party-app',
      });

      const response = await requester.delete(
        '/my-account/applications/app-1/consent-organizations/org-1'
      );

      expect(response.status).toBe(403);
      expect(response.body).toHaveProperty('code', 'auth.third_party_application_forbidden');
      expect(deleteConsentOrganization).not.toHaveBeenCalled();
    });
  });

  describe('DELETE /my-account/applications/:applicationId', () => {
    beforeEach(() => {
      setDevFeaturesEnabled(true);
    });

    it('revokes all grants, session authorizations, and org consents for the application', async () => {
      const { requester, tenantContext } = buildRequester();

      const response = await requester.delete('/my-account/applications/app-1');

      expect(response.status).toBe(204);
      expect(revokeUserApplicationGrants).toHaveBeenCalledWith(
        tenantContext.provider,
        mockUser.id,
        'app-1'
      );
    });

    it('accepts URL-encoded CIMD client identifiers as applicationId', async () => {
      const { requester, tenantContext } = buildRequester();
      const cimdClientId = 'https://client.example.com/oauth/metadata.json';

      const response = await requester.delete(
        `/my-account/applications/${encodeURIComponent(cimdClientId)}`
      );

      expect(response.status).toBe(204);
      expect(revokeUserApplicationGrants).toHaveBeenCalledWith(
        tenantContext.provider,
        mockUser.id,
        cimdClientId
      );
    });

    it.each([
      {
        name: 'identity is not verified',
        options: { identityVerified: false },
        status: 401,
        code: 'verification_record.permission_denied',
      },
      {
        name: 'session field is read-only',
        options: { field: AccountCenterControlValue.ReadOnly },
        status: 400,
        code: 'account_center.field_not_editable',
      },
      {
        name: 'sessions scope is missing',
        options: { scopes: new Set<string>() },
        status: 401,
        code: 'auth.unauthorized',
      },
    ])('rejects DELETE when $name', async ({ options, status, code }) => {
      const { requester } = buildRequester(options);

      const response = await requester.delete('/my-account/applications/app-1');

      expect(response.status).toBe(status);
      expect(response.body).toHaveProperty('code', code);
      expect(revokeUserApplicationGrants).not.toHaveBeenCalled();
    });

    it('rejects DELETE from a third-party application', async () => {
      assertFirstPartyClient.mockRejectedValueOnce(
        new RequestError({ code: 'auth.third_party_application_forbidden', status: 403 })
      );
      const { requester } = buildRequester({ clientId: 'third-party-app' });

      const response = await requester.delete('/my-account/applications/app-1');

      expect(response.status).toBe(403);
      expect(response.body).toHaveProperty('code', 'auth.third_party_application_forbidden');
      expect(revokeUserApplicationGrants).not.toHaveBeenCalled();
    });
  });
});

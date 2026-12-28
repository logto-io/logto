import { appInsights } from '@logto/app-insights/node';
import { UserScope } from '@logto/core-kit';
import { AccountCenterControlValue } from '@logto/schemas';

import { mockApplication } from '#src/__mocks__/index.js';
import RequestError from '#src/errors/RequestError/index.js';
import { DeletionError } from '#src/errors/SlonikError/index.js';
import koaErrorHandler from '#src/middleware/koa-error-handler.js';
import koaI18next from '#src/middleware/koa-i18next.js';
import koaSlonikErrorHandler from '#src/middleware/koa-slonik-error-handler.js';
import { resetDevFeaturesEnabled, setDevFeaturesEnabled } from '#src/test-utils/dev-features.js';
import { MockTenant } from '#src/test-utils/tenant.js';
import { createRequester } from '#src/utils/test-utils.js';

import accountGrantRoutes from './grants.js';

const { jest } = import.meta;
const alice = 'user-alice';
const taskBoard = 'app-taskboard';
const applicationPath = `/my-account/applications/${taskBoard}`;
const organizationPath = `${applicationPath}/consent-organizations/org-engineering`;

const tenantContext = new MockTenant(undefined, {
  applications: {
    findApplicationById: async (id) => {
      if (id === 'https://calendar.example.com/client.json') {
        throw new RequestError({
          code: 'entity.not_exists_with_id',
          status: 404,
          id,
          name: 'applications',
        });
      }
      return { ...mockApplication, id, isThirdParty: id === taskBoard };
    },
  },
});
const { applications, oidcModelInstances } = tenantContext.queries;
const deleteConsent = jest
  .spyOn(applications.userConsentOrganizations, 'delete')
  .mockResolvedValue();
const deleteAllConsents = jest
  .spyOn(applications.userConsentOrganizations, 'deleteAllByApplicationAndUser')
  .mockResolvedValue();
const deleteUserConsent = jest
  .spyOn(applications.userConsentUsers, 'deleteConsent')
  .mockResolvedValue();
const findGrants = jest.spyOn(oidcModelInstances, 'findUserGrantsByClientId').mockResolvedValue([]);
const findAuthorizations = jest
  .spyOn(oidcModelInstances, 'findUserActiveSessionAuthorizations')
  .mockResolvedValue([]);
const removeAuthorization = jest
  .spyOn(oidcModelInstances, 'removeUserSessionAuthorization')
  .mockResolvedValue();
const { provider } = tenantContext;
const consumeGrant = jest.spyOn(provider.Grant.adapter, 'consume').mockResolvedValue();
const revokeAccessTokens = jest.spyOn(provider.AccessToken, 'revokeByGrantId').mockResolvedValue();
const destroyGrant = jest.spyOn(provider.Grant.adapter, 'destroy').mockResolvedValue();

const taskBoardGrant = (id: string, consumedAt?: number) => ({
  id,
  payload: { accountId: alice, clientId: taskBoard },
  expiresAt: Date.now() + 60_000,
  consumedAt: consumedAt ?? null,
});

const buildRequester = ({
  identityVerified = true,
  scopes = [UserScope.Sessions],
  session = AccountCenterControlValue.Edit,
  clientId = 'app-account-center',
} = {}) =>
  createRequester({
    tenantContext,
    middlewares: [koaI18next(), koaErrorHandler(), koaSlonikErrorHandler()],
    authedRoutes: [
      (router) => {
        router.use(async (ctx, next) => {
          ctx.auth = {
            ...ctx.auth,
            id: alice,
            identityVerified,
            scopes: new Set(scopes),
            clientId,
          };
          ctx.accountCenter = { enabled: true, fields: { session } };
          return next();
        });
      },
      accountGrantRoutes as never,
    ],
  });

beforeEach(() => {
  setDevFeaturesEnabled(true);
});

afterEach(() => {
  resetDevFeaturesEnabled();
  jest.clearAllMocks();
});

describe.each([organizationPath, applicationPath])('DELETE %s', (path) => {
  it('does not register the route with dev features disabled', async () => {
    setDevFeaturesEnabled(false);
    await buildRequester().delete(path).expect(404);
  });

  it.each([
    {
      options: { identityVerified: false },
      status: 401,
      code: 'verification_record.permission_denied',
    },
    { options: { scopes: [] }, status: 401, code: 'auth.unauthorized' },
    {
      options: { session: AccountCenterControlValue.ReadOnly },
      status: 400,
      code: 'account_center.field_not_editable',
    },
    {
      options: { clientId: taskBoard },
      status: 403,
      code: 'auth.third_party_application_forbidden',
    },
  ])('rejects $code before changing access', async ({ options, status, code }) => {
    const response = await buildRequester(options).delete(path).expect(status);
    expect(response.body).toHaveProperty('code', code);
    expect(deleteConsent).not.toHaveBeenCalled();
    expect(deleteAllConsents).not.toHaveBeenCalled();
    expect(findGrants).not.toHaveBeenCalled();
    expect(findAuthorizations).not.toHaveBeenCalled();
  });

  it('rejects first-party and unregistered targets', async () => {
    const request = buildRequester();
    const response = await request.delete(path.replace(taskBoard, 'app-intranet')).expect(422);
    expect(response.body).toHaveProperty('code', 'application.third_party_application_only');
    await request
      .delete(
        path.replace(taskBoard, encodeURIComponent('https://calendar.example.com/client.json'))
      )
      .expect(404);
    expect(deleteConsent).not.toHaveBeenCalled();
    expect(deleteAllConsents).not.toHaveBeenCalled();
    expect(findGrants).not.toHaveBeenCalled();
    expect(findAuthorizations).not.toHaveBeenCalled();
  });
});

it('disconnects only Engineering without looking up grants or sessions', async () => {
  await buildRequester().delete(organizationPath).expect(204);
  expect(deleteConsent).toHaveBeenCalledWith({
    userId: alice,
    applicationId: taskBoard,
    organizationId: 'org-engineering',
  });
  expect(deleteAllConsents).not.toHaveBeenCalled();
  expect(deleteUserConsent).not.toHaveBeenCalled();
  expect(findGrants).not.toHaveBeenCalled();
  expect(findAuthorizations).not.toHaveBeenCalled();
});

it('returns entity.not_found when Engineering is already disconnected', async () => {
  deleteConsent.mockRejectedValueOnce(new DeletionError());
  const response = await buildRequester().delete(organizationPath).expect(404);
  expect(response.body).toHaveProperty('code', 'entity.not_found');
});

it('reports failed grants, sessions and consent cleanup while attempting every item', async () => {
  const trackException = jest.spyOn(appInsights, 'trackException').mockResolvedValue();
  const laptop = { sessionUid: 'session-laptop', grantId: 'grant-taskboard-laptop' };
  const phone = { sessionUid: 'session-phone', grantId: 'grant-taskboard-phone' };
  findGrants.mockResolvedValueOnce([taskBoardGrant(laptop.grantId), taskBoardGrant(phone.grantId)]);
  findAuthorizations.mockResolvedValueOnce([laptop, phone]);
  destroyGrant.mockRejectedValueOnce(new Error('Laptop grant unavailable'));
  removeAuthorization.mockResolvedValueOnce().mockRejectedValueOnce(new Error('Phone unavailable'));
  deleteAllConsents.mockRejectedValueOnce(new Error('Consent storage unavailable'));

  const response = await buildRequester().delete(applicationPath).expect(500);
  expect(response.body).toMatchObject({
    code: 'oidc.failed_to_revoke_grant',
    data: {
      details: {
        revokedGrantIds: [phone.grantId],
        failedRevokeGrants: [{ grantId: laptop.grantId }],
        failedSessionAuthorizationRemovalGrants: [phone],
        failedSteps: ['consents'],
      },
    },
  });
  const diagnostics = JSON.stringify(trackException.mock.calls[0]?.[0]);
  trackException.mockRestore();
  for (const message of [
    'Laptop grant unavailable',
    'Phone unavailable',
    'Consent storage unavailable',
  ]) {
    expect(diagnostics).toContain(message);
    expect(response.text).not.toContain(message);
  }
  expect(findGrants).toHaveBeenCalledWith(alice, taskBoard);
  expect(findAuthorizations).toHaveBeenCalledWith(alice, taskBoard);
  expect(deleteAllConsents).toHaveBeenCalledWith(taskBoard, alice);
  expect(deleteUserConsent).not.toHaveBeenCalled();
  for (const { grantId, sessionUid } of [laptop, phone]) {
    expect(destroyGrant).toHaveBeenCalledWith(grantId);
    expect(removeAuthorization).toHaveBeenCalledWith(alice, sessionUid, taskBoard);
  }
});

it('cleans up every credential for a TaskBoard grant already marked for revocation', async () => {
  const pending = taskBoardGrant('grant-taskboard-phone', Date.now());
  findGrants.mockResolvedValueOnce([pending]);
  const handlers = [
    jest.spyOn(provider.RefreshToken, 'revokeByGrantId'),
    jest.spyOn(provider.AuthorizationCode, 'revokeByGrantId'),
    jest.spyOn(provider.DeviceCode, 'revokeByGrantId'),
    jest.spyOn(provider.BackchannelAuthenticationRequest, 'revokeByGrantId'),
  ];

  await buildRequester().delete(applicationPath).expect(204);
  expect(consumeGrant).toHaveBeenCalledWith(pending.id);
  expect(revokeAccessTokens).toHaveBeenCalledWith(pending.id);
  for (const handler of handlers) {
    expect(handler).toHaveBeenCalledWith(pending.id);
    handler.mockRestore();
  }
  expect(destroyGrant).toHaveBeenCalledWith(pending.id);
});

it('retries failed token cleanup before reporting that TaskBoard was removed', async () => {
  const grant = taskBoardGrant('grant-taskboard-laptop');
  const pendingTokens = new Set([grant.id]);
  findGrants
    .mockResolvedValueOnce([grant])
    .mockResolvedValueOnce([{ ...grant, consumedAt: Date.now() }]);
  revokeAccessTokens
    .mockRejectedValueOnce(new Error('Token cleanup failed'))
    .mockImplementationOnce(async (grantId) => {
      pendingTokens.delete(grantId);
    });

  const request = buildRequester();
  const response = await request.delete(applicationPath).expect(500);
  expect(response.body).toHaveProperty('code', 'oidc.failed_to_revoke_grant');
  expect(response.body).toHaveProperty('data.details.failedRevokeGrants', [{ grantId: grant.id }]);
  expect(consumeGrant).toHaveBeenCalledWith(grant.id);
  expect(destroyGrant).not.toHaveBeenCalled();
  expect(deleteUserConsent).not.toHaveBeenCalled();
  expect(pendingTokens.has(grant.id)).toBe(true);

  await request.delete(applicationPath).expect(204);
  expect(findGrants).toHaveBeenCalledTimes(2);
  expect(revokeAccessTokens).toHaveBeenCalledTimes(2);
  expect(pendingTokens.size).toBe(0);
  expect(destroyGrant).toHaveBeenCalledWith(grant.id);
  expect(deleteUserConsent).toHaveBeenCalledWith(taskBoard, alice);
  expect(destroyGrant.mock.invocationCallOrder[0]).toBeLessThan(
    deleteUserConsent.mock.invocationCallOrder[0] ?? 0
  );
});

it('retries a failed user consent deletion even with no grants left', async () => {
  deleteUserConsent.mockRejectedValueOnce(new Error('Consent storage unavailable'));
  const request = buildRequester();
  const response = await request.delete(applicationPath).expect(500);
  expect(response.body).toHaveProperty('code', 'oidc.failed_to_revoke_grant');
  expect(response.body).toHaveProperty('data.details.failedSteps', ['userConsent']);
  await request.delete(applicationPath).expect(204);
  expect(deleteUserConsent).toHaveBeenCalledTimes(2);
});

it('rescans sessions after a failed write even when the last grant is gone', async () => {
  const phone = { sessionUid: 'session-phone', grantId: 'grant-taskboard-phone' };
  findGrants.mockResolvedValueOnce([taskBoardGrant(phone.grantId)]);
  findAuthorizations.mockResolvedValueOnce([phone]);
  removeAuthorization.mockRejectedValueOnce(new Error('Phone unavailable'));

  const request = buildRequester();
  const response = await request.delete(applicationPath).expect(500);
  expect(response.body).toMatchObject({
    code: 'oidc.failed_to_cleanup_session_authorization',
    data: {
      details: {
        revokedGrantIds: [phone.grantId],
        failedSessionAuthorizationRemovalGrants: [phone],
      },
    },
  });

  findAuthorizations.mockResolvedValueOnce([phone]);
  await request.delete(applicationPath).expect(204);
  expect(destroyGrant).toHaveBeenCalledTimes(1);
  expect(removeAuthorization).toHaveBeenCalledTimes(2);
  expect(deleteAllConsents).toHaveBeenCalledTimes(2);
});

it('keeps user consent but clears organization consent if grant and session lookups fail', async () => {
  findGrants.mockRejectedValueOnce(new Error('Grant lookup failed'));
  findAuthorizations.mockRejectedValueOnce(new Error('Session lookup failed'));
  const response = await buildRequester().delete(applicationPath).expect(500);
  expect(response.body).toHaveProperty('code', 'oidc.failed_to_revoke_grant');
  expect(response.body).toHaveProperty('data.details.failedSteps', ['grants', 'sessions']);
  expect(deleteAllConsents).toHaveBeenCalledTimes(1);
  expect(deleteUserConsent).not.toHaveBeenCalled();
});

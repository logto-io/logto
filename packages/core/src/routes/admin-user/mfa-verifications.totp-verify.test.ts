import {
  AdditionalIdentifier,
  SentinelActionResult,
  SentinelActivityAction,
  SentinelActivityTargetType,
  SentinelDecision,
  type User,
} from '@logto/schemas';
import { createMockUtils, pickDefault } from '@logto/shared/esm';
import { type Nullable } from '@silverhand/essentials';
import { sha256 } from 'hash-wasm';

import { mockUser, mockUserTotpMfaVerification } from '#src/__mocks__/index.js';
import RequestError from '#src/errors/RequestError/index.js';
import koaErrorHandler from '#src/middleware/koa-error-handler.js';
import koaI18next, { type WithI18nContext } from '#src/middleware/koa-i18next.js';
import {
  koaManagementApiHooks,
  type WithHookContext,
} from '#src/middleware/koa-management-api-hooks.js';
import type Queries from '#src/tenants/Queries.js';
import { MockTenant, type Partial2 } from '#src/test-utils/tenant.js';
import { createRequester } from '#src/utils/test-utils.js';

const { jest } = import.meta;
const { mockEsmWithActual } = createMockUtils(jest);

const mockedQueries = {
  users: {
    findUserById: jest.fn(async () => mockUser),
    updateUserTotpMfaVerificationLastUsed: jest.fn(async (): Promise<Nullable<User>> => mockUser),
  },
} satisfies Partial2<Queries>;

const { findUserById, updateUserTotpMfaVerificationLastUsed } = mockedQueries.users;

const { getTotpTokenTimeStep } = await mockEsmWithActual(
  '#src/libraries/verification-helpers/totp-validation.js',
  () => ({
    getTotpTokenTimeStep: jest.fn((): number | undefined => 100),
  })
);

const adminUserRoutes = await pickDefault(import('./mfa-verifications.js'));

describe('POST /users/:userId/mfa-verifications/totp/verify', () => {
  const tenantContext = new MockTenant(undefined, mockedQueries);
  const reportActivitySpy = jest.spyOn(tenantContext.sentinel, 'reportActivity');
  const triggerExceptionHooksSpy = jest
    .spyOn(tenantContext.libraries.hooks, 'triggerExceptionHooks')
    .mockResolvedValue();
  const userRequest = createRequester<unknown, WithI18nContext & WithHookContext, unknown>({
    middlewares: [
      koaI18next(),
      koaErrorHandler(),
      koaManagementApiHooks(tenantContext.libraries.hooks),
    ],
    authedRoutes: adminUserRoutes,
    tenantContext,
  });

  beforeEach(() => {
    getTotpTokenTimeStep.mockReturnValue(100);
    updateUserTotpMfaVerificationLastUsed.mockResolvedValue(mockUser);
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  it('should return 204 when the TOTP code is valid', async () => {
    findUserById.mockResolvedValueOnce({
      ...mockUser,
      mfaVerifications: [mockUserTotpMfaVerification],
    });

    const response = await userRequest
      .post(`/users/${mockUser.id}/mfa-verifications/totp/verify`)
      .send({ code: '123456' });

    expect(response.status).toEqual(204);
    expect(findUserById).toHaveBeenCalledTimes(1);
    expect(getTotpTokenTimeStep).toHaveBeenCalledWith(mockUserTotpMfaVerification.key, '123456');
    expect(updateUserTotpMfaVerificationLastUsed).toHaveBeenCalledWith(
      mockUser.id,
      mockUserTotpMfaVerification.id,
      100
    );
    expect(reportActivitySpy).toHaveBeenCalledWith({
      targetType: SentinelActivityTargetType.User,
      targetHash: await sha256(mockUser.id),
      action: SentinelActivityAction.MfaTotp,
      actionResult: SentinelActionResult.Success,
      payload: { callerType: 'user', callerId: 'foo' },
    });
  });

  it('should return 400 when the TOTP code is invalid', async () => {
    findUserById.mockResolvedValueOnce({
      ...mockUser,
      mfaVerifications: [mockUserTotpMfaVerification],
    });
    // eslint-disable-next-line unicorn/no-useless-undefined -- mock an invalid TOTP check returning undefined
    getTotpTokenTimeStep.mockReturnValueOnce(undefined);

    const response = await userRequest
      .post(`/users/${mockUser.id}/mfa-verifications/totp/verify`)
      .send({ code: '000000' });

    expect(response.status).toEqual(400);
    expect(response.body).toMatchObject({ code: 'session.mfa.invalid_totp_code' });
    expect(updateUserTotpMfaVerificationLastUsed).not.toHaveBeenCalled();
    expect(reportActivitySpy).toHaveBeenCalledWith({
      targetType: SentinelActivityTargetType.User,
      targetHash: await sha256(mockUser.id),
      action: SentinelActivityAction.MfaTotp,
      actionResult: SentinelActionResult.Failed,
      payload: { callerType: 'user', callerId: 'foo' },
    });
  });

  it('should return 400 when the TOTP code time step was already used', async () => {
    findUserById.mockResolvedValueOnce({
      ...mockUser,
      mfaVerifications: [
        {
          ...mockUserTotpMfaVerification,
          lastUsedTimeStep: 100,
        },
      ],
    });

    const response = await userRequest
      .post(`/users/${mockUser.id}/mfa-verifications/totp/verify`)
      .send({ code: '123456' });

    expect(response.status).toEqual(400);
    expect(response.body).toMatchObject({ code: 'session.mfa.invalid_totp_code' });
    expect(updateUserTotpMfaVerificationLastUsed).not.toHaveBeenCalled();
  });

  it('should return 400 when atomic last-used update fails', async () => {
    findUserById.mockResolvedValueOnce({
      ...mockUser,
      mfaVerifications: [mockUserTotpMfaVerification],
    });
    updateUserTotpMfaVerificationLastUsed.mockResolvedValueOnce(null);

    const response = await userRequest
      .post(`/users/${mockUser.id}/mfa-verifications/totp/verify`)
      .send({ code: '123456' });

    expect(response.status).toEqual(400);
    expect(response.body).toMatchObject({ code: 'session.mfa.invalid_totp_code' });
  });

  it('should return 400 with invalid_totp_code when the user has no TOTP factor', async () => {
    findUserById.mockResolvedValueOnce({
      ...mockUser,
      mfaVerifications: [],
    });

    const response = await userRequest
      .post(`/users/${mockUser.id}/mfa-verifications/totp/verify`)
      .send({ code: '123456' });

    expect(response.status).toEqual(400);
    expect(response.body).toMatchObject({ code: 'session.mfa.invalid_totp_code' });
    expect(updateUserTotpMfaVerificationLastUsed).not.toHaveBeenCalled();
  });

  it('should return 400 and trigger lockout hook when blocked by Sentinel on a valid code', async () => {
    findUserById.mockResolvedValueOnce({
      ...mockUser,
      mfaVerifications: [mockUserTotpMfaVerification],
    });
    reportActivitySpy.mockResolvedValueOnce([SentinelDecision.Blocked, Date.now() + 60_000]);

    const response = await userRequest
      .post(`/users/${mockUser.id}/mfa-verifications/totp/verify`)
      .send({ code: '123456' });

    expect(response.status).toEqual(400);
    expect(response.body).toMatchObject({
      code: 'session.verification_blocked_too_many_attempts',
    });
    // `withSentinel` evaluates the verification before checking the decision, matching sign-in.
    expect(updateUserTotpMfaVerificationLastUsed).toHaveBeenCalledWith(
      mockUser.id,
      mockUserTotpMfaVerification.id,
      100
    );
    expect(triggerExceptionHooksSpy).toHaveBeenCalledTimes(1);
    const hookManager = triggerExceptionHooksSpy.mock.calls[0]?.[1];
    expect(hookManager?.exceptionHookContextArray).toEqual([
      {
        event: 'Identifier.Lockout',
        type: AdditionalIdentifier.UserId,
        value: mockUser.id,
      },
    ]);
  });

  it('should return blocked error over invalid_totp_code when blocked by Sentinel on an invalid code', async () => {
    findUserById.mockResolvedValueOnce({
      ...mockUser,
      mfaVerifications: [mockUserTotpMfaVerification],
    });
    // eslint-disable-next-line unicorn/no-useless-undefined -- mock an invalid TOTP check returning undefined
    getTotpTokenTimeStep.mockReturnValueOnce(undefined);
    reportActivitySpy.mockResolvedValueOnce([SentinelDecision.Blocked, Date.now() + 60_000]);

    const response = await userRequest
      .post(`/users/${mockUser.id}/mfa-verifications/totp/verify`)
      .send({ code: '000000' });

    expect(response.status).toEqual(400);
    expect(response.body).toMatchObject({
      code: 'session.verification_blocked_too_many_attempts',
    });
    expect(updateUserTotpMfaVerificationLastUsed).not.toHaveBeenCalled();
  });

  it.each([{ code: '' }, {}, { code: 123_456 }])(
    'should return 400 for invalid request body %j',
    async (body) => {
      const response = await userRequest
        .post(`/users/${mockUser.id}/mfa-verifications/totp/verify`)
        .send(body);

      expect(response.status).toEqual(400);
      expect(findUserById).not.toHaveBeenCalled();
      expect(reportActivitySpy).not.toHaveBeenCalled();
    }
  );

  it('should return 404 when the user does not exist', async () => {
    findUserById.mockRejectedValueOnce(new RequestError({ code: 'entity.not_found', status: 404 }));

    const response = await userRequest
      .post('/users/non-existent/mfa-verifications/totp/verify')
      .send({ code: '123456' });

    expect(response.status).toEqual(404);
    expect(reportActivitySpy).not.toHaveBeenCalled();
  });
});

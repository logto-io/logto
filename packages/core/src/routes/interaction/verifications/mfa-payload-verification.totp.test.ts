import {
  AdditionalIdentifier,
  InteractionEvent,
  MfaFactor,
  Sentinel,
  SentinelActionResult,
  SentinelActivityAction,
  SentinelDecision,
  type ActivityReport,
} from '@logto/schemas';
import { createMockUtils } from '@logto/shared/esm';

import RequestError from '#src/errors/RequestError/index.js';
import { type WithI18nContext } from '#src/middleware/koa-i18next.js';
import { type WithHookContext } from '#src/middleware/koa-management-api-hooks.js';
import { withSentinel } from '#src/routes/experience/classes/libraries/sentinel-guard.js';
import { MockTenant } from '#src/test-utils/tenant.js';

const { jest } = import.meta;
const { mockEsm } = createMockUtils(jest);

const { getTotpTokenTimeStep } = mockEsm(
  '#src/libraries/verification-helpers/totp-validation.js',
  () => ({
    getTotpTokenTimeStep: jest.fn().mockReturnValue(100),
    validateTotpToken: jest.fn(),
  })
);

const { verifyMfaPayloadVerification } = await import('./mfa-payload-verification.js');

class CountingSentinel extends Sentinel {
  activities: readonly ActivityReport[] = [];

  constructor(private readonly failureLimit: number) {
    super();
  }

  override async reportActivity(activity: ActivityReport) {
    this.activities = [...this.activities, activity];
    const failures = this.activities.filter(
      ({ action, targetHash, actionResult }) =>
        action === activity.action &&
        targetHash === activity.targetHash &&
        actionResult === SentinelActionResult.Failed
    ).length;

    return [
      failures >= this.failureLimit ? SentinelDecision.Blocked : SentinelDecision.Allowed,
      Date.now() + 60_000,
    ] as const;
  }
}

const accountId = 'accountId';
const sentinel = new CountingSentinel(3);
const tenant = new MockTenant(undefined, {
  users: {
    findUserById: jest.fn().mockResolvedValue({
      mfaVerifications: [{ type: MfaFactor.TOTP, key: 'key', id: 'id' }],
    }),
  },
});
jest
  .spyOn(tenant.sentinel, 'reportActivity')
  .mockImplementation(async (activity) => sentinel.reportActivity(activity));

const submitLegacyTotp = async () =>
  verifyMfaPayloadVerification(
    tenant,
    { type: MfaFactor.TOTP, code: '123456' },
    { event: InteractionEvent.SignIn },
    { rpId: 'rpId', origin: 'origin', accountId }
  );

const failExperienceTotp = async () =>
  expect(
    withSentinel(
      {
        ctx: {
          appendExceptionHookContext: jest.fn(),
          i18n: { languages: ['en'] },
        } as unknown as WithI18nContext & WithHookContext,
        sentinel,
        queries: tenant.queries,
        action: SentinelActivityAction.MfaTotp,
        identifier: { type: AdditionalIdentifier.UserId, value: accountId },
        payload: {},
      },
      Promise.reject(new RequestError('session.mfa.invalid_totp_code'))
    )
  ).rejects.toThrow();

describe('verifyMfaPayloadVerification totp sentinel', () => {
  it('refuses a correct code once failures on either API reach the limit', async () => {
    await failExperienceTotp();
    await failExperienceTotp();
    await expect(submitLegacyTotp()).resolves.toMatchObject({ type: MfaFactor.TOTP });

    // eslint-disable-next-line unicorn/no-useless-undefined -- undefined is the wrong-code result under test
    getTotpTokenTimeStep.mockReturnValueOnce(undefined);
    await expect(submitLegacyTotp()).rejects.toThrow();

    await expect(submitLegacyTotp()).rejects.toMatchObject({
      code: 'session.verification_blocked_too_many_attempts',
    });
  });
});

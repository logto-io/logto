/* eslint-disable max-lines */
import { appInsights } from '@logto/app-insights/node';
import { TemplateType } from '@logto/connector-kit';
import {
  AuthenticationContextMode,
  AuthenticationFactor,
  AuthenticationFactorClass,
  AuthenticationMethodReference,
  AuthenticationProofRole,
  ConnectorType,
  InteractionEvent,
  LogtoAcr,
  MfaFactor,
  MfaPolicy,
  MfaVerificationCodeEnrollment,
  SignInIdentifier,
  VerificationType,
  type Mfa,
  type TrustedDevice,
  type User,
  userMfaDataKey,
} from '@logto/schemas';
import { pickDefault } from '@logto/shared/esm';
import { conditional } from '@silverhand/essentials';
import type { Middleware } from 'koa';
import type { IRouterParamContext } from 'koa-router';

import { mockSignInExperience } from '#src/__mocks__/sign-in-experience.js';
import { createMockTrustedDevice } from '#src/__mocks__/trusted-device.js';
import {
  mockUser,
  mockUserBackupCodeMfaVerification,
  mockUserTotpMfaVerification,
  mockUserWebAuthnMfaVerification,
} from '#src/__mocks__/user.js';
import { EnvSet } from '#src/env-set/index.js';
import RequestError from '#src/errors/RequestError/index.js';
import koaErrorHandler from '#src/middleware/koa-error-handler.js';
import koaI18next from '#src/middleware/koa-i18next.js';
import { resetDevFeaturesEnabled, setDevFeaturesEnabled } from '#src/test-utils/dev-features.js';
import { createMockLogContext } from '#src/test-utils/koa-audit-log.js';
import { createMockProvider } from '#src/test-utils/oidc-provider.js';
import { MockTenant } from '#src/test-utils/tenant.js';
import { createRequester } from '#src/utils/test-utils.js';

import { MfaValidator } from './classes/libraries/mfa-validator.js';

const { jest } = import.meta;

const experienceRoutes = await pickDefault(import('./index.js'));

const eligibleTrustedDeviceVerificationCases: Array<{
  name: string;
  factor: MfaFactor;
  mfaVerification?: User['mfaVerifications'][number];
  verificationRecord: Record<string, unknown>;
}> = [
  {
    name: 'TOTP',
    factor: MfaFactor.TOTP,
    mfaVerification: mockUserTotpMfaVerification,
    verificationRecord: {
      id: 'totp-verification-id',
      type: VerificationType.TOTP,
      userId: mockUser.id,
      verified: true,
    },
  },
  {
    name: 'WebAuthn',
    factor: MfaFactor.WebAuthn,
    mfaVerification: mockUserWebAuthnMfaVerification,
    verificationRecord: {
      id: 'webauthn-verification-id',
      type: VerificationType.WebAuthn,
      userId: mockUser.id,
      verified: true,
    },
  },
  {
    name: 'email OTP',
    factor: MfaFactor.EmailVerificationCode,
    verificationRecord: {
      id: 'email-mfa-verification-id',
      type: VerificationType.MfaEmailVerificationCode,
      identifier: { type: SignInIdentifier.Email, value: mockUser.primaryEmail },
      templateType: TemplateType.MfaVerification,
      verified: true,
      userId: mockUser.id,
    },
  },
  {
    name: 'SMS OTP',
    factor: MfaFactor.PhoneVerificationCode,
    verificationRecord: {
      id: 'phone-mfa-verification-id',
      type: VerificationType.MfaPhoneVerificationCode,
      identifier: { type: SignInIdentifier.Phone, value: mockUser.primaryPhone },
      templateType: TemplateType.MfaVerification,
      verified: true,
      userId: mockUser.id,
    },
  },
];

const buildTrustedDevice = (userId: string): TrustedDevice =>
  createMockTrustedDevice({ tenantId: 'tenant-id', userId });

const createLogMiddleware = (): {
  middleware: Middleware<unknown, IRouterParamContext>;
  createLog: jest.Mock;
  mockAppend: jest.Mock;
} => {
  const logContext = createMockLogContext();

  const middleware: Middleware<unknown, IRouterParamContext> = async (ctx, next) => {
    // @ts-expect-error -- mock log context
    ctx.createLog = logContext.createLog;
    // @ts-expect-error -- mock log context
    ctx.prependAllLogEntries = logContext.prependAllLogEntries;
    return next();
  };

  // `createMockLogContext` types `createLog` as the context member, while it really is a jest mock.
  return {
    middleware,
    createLog: jest.mocked(logContext.createLog),
    mockAppend: logContext.mockAppend,
  };
};

const createRequesterWithMocks = ({
  interactionEvent = InteractionEvent.SignIn,
  adaptiveMfaEnabled = false,
  user = mockUser,
  mfa = mockSignInExperience.mfa,
  singleSignOnEnabled = mockSignInExperience.singleSignOnEnabled,
  passwordExpiration = { enabled: false },
  interactionResult = {},
  persistInteractionResult = false,
  trustedDevicePolicy = { enabled: false, durationDays: 30 },
  trustedDeviceOptedOut = false,
  interactionDetailsOverrides = {},
  connectors = [],
}: {
  interactionEvent?: InteractionEvent;
  adaptiveMfaEnabled?: boolean;
  user?: typeof mockUser;
  mfa?: Mfa;
  singleSignOnEnabled?: boolean;
  passwordExpiration?: { enabled: boolean; validPeriodDays?: number };
  interactionResult?: Record<string, unknown>;
  persistInteractionResult?: boolean;
  trustedDevicePolicy?: { enabled: boolean; durationDays: number };
  trustedDeviceOptedOut?: boolean;
  /** Extra provider interaction fields, e.g. the login `prompt` and the `session`. */
  interactionDetailsOverrides?: Record<string, unknown>;
  connectors?: Array<{ type: ConnectorType }>;
} = {}) => {
  const mockedInteractionDetails: {
    params: { client_id: string };
    jti: string;
    result: Record<string, unknown>;
  } = {
    params: { client_id: 'client_id' },
    jti: 'jti',
    result: {
      interactionEvent,
      userId: user.id,
      ...interactionResult,
    },
    ...interactionDetailsOverrides,
  };
  const interactionDetails = jest.fn().mockImplementation(async () => mockedInteractionDetails);
  const provider = createMockProvider(interactionDetails);

  if (persistInteractionResult) {
    (provider.interactionResult as jest.Mock).mockImplementation(
      async (
        _request: unknown,
        _response: unknown,
        result: Record<string, unknown>,
        options?: { mergeWithLastSubmission?: boolean }
      ) => {
        // eslint-disable-next-line @silverhand/fp/no-mutation
        mockedInteractionDetails.result = options?.mergeWithLastSubmission
          ? { ...mockedInteractionDetails.result, ...result }
          : result;
        return 'redirectTo';
      }
    );
  }

  const userGeoLocations = {
    upsertUserGeoLocation: jest.fn().mockResolvedValue(null),
  };
  const userSignInCountries = {
    upsertUserSignInCountry: jest.fn().mockResolvedValue(null),
    pruneUserSignInCountriesByUserId: jest.fn().mockResolvedValue(null),
  };
  const users = {
    findUserById: jest.fn().mockResolvedValue(user),
    updateUserById: jest.fn().mockResolvedValue(user),
    hasUser: jest.fn().mockResolvedValue(false),
    hasUserWithEmail: jest.fn().mockResolvedValue(false),
    hasUserWithNormalizedPhone: jest.fn().mockResolvedValue(false),
    hasUserWithIdentity: jest.fn().mockResolvedValue(false),
  };
  const signInExperiences = {
    findDefaultSignInExperience: jest.fn().mockResolvedValue({
      ...mockSignInExperience,
      adaptiveMfa: { enabled: adaptiveMfaEnabled },
      mfa,
      singleSignOnEnabled,
      passwordExpiration,
    }),
  };
  const getEffectivePolicy = jest.fn().mockResolvedValue(trustedDevicePolicy);
  const hasCredential = jest.fn().mockReturnValue(true);
  const hasOptOut = jest.fn().mockReturnValue(trustedDeviceOptedOut);
  const validateCredential = jest.fn();
  const createCredential = jest.fn();
  const updateMetadata = jest.fn();
  const writeOptOut = jest.fn();

  const tenant = new MockTenant(
    provider,
    {
      users,
      signInExperiences,
      userGeoLocations,
      userSignInCountries,
    },
    { getLogtoConnectors: jest.fn().mockResolvedValue(connectors) },
    {
      trustedDevicePolicy: {
        getEffectivePolicy,
      },
      trustedDevices: {
        hasCredential,
        hasOptOut,
        validateCredential,
        createCredential,
        updateMetadata,
        writeOptOut,
      },
    }
  );

  const { middleware: logMiddleware, createLog, mockAppend } = createLogMiddleware();
  const requester = createRequester({
    anonymousRoutes: experienceRoutes,
    tenantContext: tenant,
    middlewares: [koaI18next(), koaErrorHandler(), logMiddleware],
  });

  return {
    requester,
    userGeoLocations,
    userSignInCountries,
    createLog,
    mockAppend,
    users,
    provider,
    getEffectivePolicy,
    validateCredential,
    createCredential,
    hasOptOut,
    writeOptOut,
    updateMetadata,
  };
};

const createMfaRequiredRequester = () => {
  const user = {
    ...mockUser,
    mfaVerifications: [mockUserTotpMfaVerification],
  };

  return createRequesterWithMocks({
    user,
    mfa: {
      policy: MfaPolicy.Mandatory,
      factors: [MfaFactor.TOTP],
    },
  }).requester;
};

/** A requester whose provider interaction already stores the given authentication context. */
const createStoredContextRequester = (authenticationContext: Record<string, unknown>) =>
  createRequesterWithMocks({ interactionResult: { authenticationContext } });

describe('PUT /experience', () => {
  const stepUpContext = {
    requestedAcrValues: [LogtoAcr.Mfa],
    mode: AuthenticationContextMode.StepUp,
    reauthenticationRequired: false,
  };
  const totpUser = { ...mockUser, mfaVerifications: [mockUserTotpMfaVerification] };
  const totpMfa: Mfa = { policy: MfaPolicy.PromptAtSignInAndSignUp, factors: [MfaFactor.TOTP] };

  const createStepUpRequester = ({
    user = totpUser,
    withoutSession = false,
    details = { authenticationContext: stepUpContext },
    mfa = totpMfa,
  }: {
    user?: User;
    mfa?: Mfa;
    /** Create the interaction without an authenticated session. */
    withoutSession?: boolean;
    details?: Record<string, unknown>;
  } = {}) =>
    createRequesterWithMocks({
      user,
      mfa,
      persistInteractionResult: true,
      // A fresh provider interaction: nothing has been stored yet.
      interactionResult: { interactionEvent: undefined, userId: undefined },
      interactionDetailsOverrides: {
        prompt: { name: 'login', reasons: ['acr_unmet'], details },
        ...conditional(
          !withoutSession && {
            session: { accountId: user.id, acr: LogtoAcr.FirstFactor, amr: ['pwd'] },
          }
        ),
      },
      connectors: [{ type: ConnectorType.Email }],
    });

  it('should create a plain sign-in interaction', async () => {
    const { requester, provider } = createRequesterWithMocks({
      persistInteractionResult: true,
      interactionResult: { interactionEvent: undefined, userId: undefined },
      interactionDetailsOverrides: {
        prompt: { name: 'login', reasons: ['no_session'], details: {} },
      },
    });

    const response = await requester
      .put('/experience')
      .send({ interactionEvent: InteractionEvent.SignIn });

    expect(response.status).toBe(204);
    expect(provider.interactionResult).toHaveBeenCalledWith(
      expect.anything(),
      expect.anything(),
      expect.objectContaining({ interactionEvent: InteractionEvent.SignIn }),
      { mergeWithLastSubmission: true }
    );
    expect(jest.mocked(provider.interactionResult).mock.calls[0]?.[2]).not.toHaveProperty(
      'authenticationContext'
    );

    const interaction = await requester.get('/experience/interaction');

    expect(interaction.status).toBe(200);
    expect(interaction.body).not.toHaveProperty('userId');
    expect(interaction.body).not.toHaveProperty('authenticationContext');
  });

  it('should pin the subject of a step-up and expose the context', async () => {
    const { requester, provider } = createStepUpRequester();

    const response = await requester
      .put('/experience')
      .send({ interactionEvent: InteractionEvent.SignIn });

    expect(response.status).toBe(204);
    expect(provider.interactionResult).toHaveBeenCalledWith(
      expect.anything(),
      expect.anything(),
      expect.objectContaining({ authenticationContext: stepUpContext }),
      { mergeWithLastSubmission: true }
    );
    // The subject is not written into storage: nothing has verified it yet.
    expect(jest.mocked(provider.interactionResult).mock.calls[0]?.[2]).toMatchObject({
      userId: undefined,
    });

    const interaction = await requester.get('/experience/interaction');

    expect(interaction.status).toBe(200);
    expect(interaction.body).not.toHaveProperty('userId');
    expect(interaction.body).toMatchObject({
      interactionEvent: InteractionEvent.SignIn,
      authenticationContext: {
        ...stepUpContext,
        availableMethods: [VerificationType.TOTP],
        establishableMethods: [],
        enrollableFactors: [],
        subjectProofConnectors: [],
        maskedIdentifiers: { email: '****@logto.io' },
      },
    });
  });

  it('should finish a step-up the pinned user cannot reach with unmet_authentication_requirements', async () => {
    // A password user without a factor can reach `mfa` only by enrolling one, which the tenant
    // does not enable here.
    const { requester, provider } = createStepUpRequester({
      user: mockUser,
      mfa: { policy: MfaPolicy.PromptAtSignInAndSignUp, factors: [] },
    });

    const response = await requester
      .put('/experience')
      .send({ interactionEvent: InteractionEvent.SignIn });

    expect(response.status).toBe(200);
    expect(response.body).toEqual({ redirectTo: 'redirectTo' });
    expect(provider.interactionResult).toHaveBeenCalledTimes(1);
    expect(provider.interactionResult).toHaveBeenCalledWith(
      expect.anything(),
      expect.anything(),
      expect.objectContaining({ error: 'unmet_authentication_requirements' })
    );
  });

  it('should finish a step-up the session already satisfies without a login result', async () => {
    // `mfa` is unreachable on a tenant with no MFA factor, so the step-up pursues the `1fa` the
    // session carries: there is nothing to ask for, and nothing verified to refresh `auth_time`.
    const { requester, provider } = createStepUpRequester({
      user: mockUser,
      mfa: { policy: MfaPolicy.PromptAtSignInAndSignUp, factors: [] },
      details: {
        authenticationContext: {
          requestedAcrValues: [LogtoAcr.Mfa, LogtoAcr.FirstFactor],
          mode: AuthenticationContextMode.StepUp,
          reauthenticationRequired: false,
        },
      },
    });

    const response = await requester
      .put('/experience')
      .send({ interactionEvent: InteractionEvent.SignIn });

    expect(response.status).toBe(200);
    expect(response.body).toEqual({ redirectTo: 'redirectTo' });
    expect(provider.interactionResult).toHaveBeenCalledTimes(1);
    expect(jest.mocked(provider.interactionResult).mock.calls[0]?.[2]).not.toHaveProperty('login');
  });

  it('should reject a step-up with a non-sign-in event', async () => {
    const { requester, provider } = createStepUpRequester();

    const response = await requester
      .put('/experience')
      .send({ interactionEvent: InteractionEvent.Register });

    expect(response.status).toBe(400);
    expect(response.body).toMatchObject({ code: 'session.step_up.invalid_interaction_event' });
    expect(provider.interactionResult).not.toHaveBeenCalled();
  });

  it('should reject a step-up without a session subject', async () => {
    const { requester, provider } = createStepUpRequester({ withoutSession: true });

    const response = await requester
      .put('/experience')
      .send({ interactionEvent: InteractionEvent.SignIn });

    expect(response.status).toBe(400);
    expect(response.body).toMatchObject({ code: 'session.step_up.subject_not_found' });
    expect(provider.interactionResult).not.toHaveBeenCalled();
  });

  describe('when the pinned subject no longer exists', () => {
    // `findUserById` uses `pool.one`, whose `NotFoundError` is mapped to this error by
    // `koaSlonikErrorHandler` when the user row has been deleted.
    const subjectNotFound = new RequestError({ code: 'entity.not_found', status: 404 });

    it('should respond 404 on creation', async () => {
      const { requester, provider, users } = createStepUpRequester();
      users.findUserById.mockRejectedValueOnce(subjectNotFound);

      const response = await requester
        .put('/experience')
        .send({ interactionEvent: InteractionEvent.SignIn });

      expect(response.status).toBe(404);
      expect(response.body).toMatchObject({ code: 'entity.not_found' });
      expect(provider.interactionResult).not.toHaveBeenCalled();
    });

    it('should respond 404 on fetching the interaction', async () => {
      const { requester, users } = createStepUpRequester();

      const created = await requester
        .put('/experience')
        .send({ interactionEvent: InteractionEvent.SignIn });
      expect(created.status).toBe(204);

      users.findUserById.mockRejectedValueOnce(subjectNotFound);

      const response = await requester.get('/experience/interaction');

      expect(response.status).toBe(404);
      expect(response.body).toMatchObject({ code: 'entity.not_found' });
    });
  });
});

describe('step-up route allow-list', () => {
  const stepUpContext = {
    requestedAcrValues: [LogtoAcr.FirstFactor],
    mode: AuthenticationContextMode.StepUp,
    reauthenticationRequired: false,
  };

  const forbiddenPostRoutes = [
    '/experience/verification/totp/secret',
    '/experience/verification/backup-code/generate',
    '/experience/verification/web-authn/registration',
    '/experience/verification/one-time-token/verify',
    '/experience/verification/new-password-identity',
    '/experience/verification/sign-in-passkey/authentication',
    '/experience/verification/social/connector-id/authorization-uri',
    '/experience/verification/sso/connector-id/authorization-uri',
    '/experience/profile',
    '/experience/profile/mfa/mfa-skipped',
    '/experience/profile/mfa/mfa-enabled',
    '/experience/profile/trusted-device',
    '/experience/user-assets/avatar',
  ];

  it.each(forbiddenPostRoutes)('should return 403 for %s in pure step-up', async (path) => {
    const { requester } = createStoredContextRequester(stepUpContext);
    const response = await requester.post(path).send();

    expect(response.status).toBe(403);
    expect(response.body).toMatchObject({ code: 'session.step_up.forbidden_route' });
  });

  it('should return 403 for interaction-event switching in pure step-up', async () => {
    const { requester } = createStoredContextRequester(stepUpContext);
    const response = await requester
      .put('/experience/interaction-event')
      .send({ interactionEvent: InteractionEvent.Register });

    expect(response.status).toBe(403);
    expect(response.body).toMatchObject({ code: 'session.step_up.forbidden_route' });
  });

  it('should return 403 for a raw identifier on the password route in pure step-up', async () => {
    const { requester } = createStoredContextRequester(stepUpContext);
    const response = await requester.post('/experience/verification/password').send({
      identifier: { type: SignInIdentifier.Email, value: mockUser.primaryEmail },
      password: 'Password123',
    });

    expect(response.status).toBe(403);
    expect(response.body).toMatchObject({ code: 'session.step_up.forbidden_identifier' });
  });

  it('should return 403 for raw identifier payloads on the verification code routes in pure step-up', async () => {
    const { requester } = createStoredContextRequester(stepUpContext);

    const sendResponse = await requester.post('/experience/verification/verification-code').send({
      identifier: { type: SignInIdentifier.Email, value: mockUser.primaryEmail },
      interactionEvent: InteractionEvent.SignIn,
    });

    expect(sendResponse.status).toBe(403);
    expect(sendResponse.body).toMatchObject({ code: 'session.step_up.forbidden_identifier' });

    const verifyResponse = await requester
      .post('/experience/verification/verification-code/verify')
      .send({
        identifier: { type: SignInIdentifier.Email, value: mockUser.primaryEmail },
        verificationId: 'verification-id',
        code: '000000',
      });

    expect(verifyResponse.status).toBe(403);
    expect(verifyResponse.body).toMatchObject({ code: 'session.step_up.forbidden_identifier' });
  });

  it('should bind backup codes in pure step-up only with a TOTP enrolled in the same interaction', async () => {
    const createRequester = (mfa?: Record<string, unknown>) =>
      createRequesterWithMocks({
        user: { ...mockUser, mfaVerifications: [mockUserWebAuthnMfaVerification] },
        mfa: {
          policy: MfaPolicy.PromptAtSignInAndSignUp,
          factors: [MfaFactor.TOTP, MfaFactor.BackupCode],
        },
        interactionResult: {
          authenticationContext: stepUpContext,
          // A fresh password verification: enough to open the enrollment routes.
          authenticationProofs: [
            {
              id: 'password',
              factor: AuthenticationFactor.Password,
              class: AuthenticationFactorClass.FirstFactor,
              amr: [AuthenticationMethodReference.Password],
              role: AuthenticationProofRole.Identify,
            },
          ],
          verificationRecords: [
            {
              id: 'backup-code-verification-id',
              type: VerificationType.BackupCode,
              userId: mockUser.id,
              backupCodes: ['code-1', 'code-2'],
            },
          ],
          ...conditional(mfa && { mfa }),
        },
      }).requester;
    const bindBackupCode = async (requester: ReturnType<typeof createRequester>) =>
      requester
        .post('/experience/profile/mfa')
        .send({ type: MfaFactor.BackupCode, verificationId: 'backup-code-verification-id' });

    // The user's existing passkey does not let a first factor alone replace their backup codes.
    const rejected = await bindBackupCode(createRequester());
    expect(rejected.status).toBe(403);
    expect(rejected.body).toMatchObject({ code: 'session.step_up.forbidden_route' });

    const accepted = await bindBackupCode(
      createRequester({ totp: { type: MfaFactor.TOTP, secret: 'secret' } })
    );
    expect(accepted.status).toBe(204);
  });

  it('should allow reading the interaction in pure step-up', async () => {
    const { requester } = createStoredContextRequester(stepUpContext);
    const response = await requester.get('/experience/interaction');

    expect(response.status).toBe(200);
  });

  it('should not forbid submitting in pure step-up', async () => {
    const { requester } = createStoredContextRequester(stepUpContext);
    const response = await requester.post('/experience/submit');

    // The route stays reachable; the submission itself fails the ACR assertion, not the allow-list.
    expect(response.body).not.toMatchObject({ code: 'session.step_up.forbidden_route' });
  });

  it('should not restrict a SignIn with a requested ACR', async () => {
    const { requester } = createStoredContextRequester({ requestedAcrValues: [LogtoAcr.Mfa] });
    const response = await requester
      .put('/experience/interaction-event')
      .send({ interactionEvent: InteractionEvent.SignIn });

    expect(response.status).toBe(204);
  });

  it('should not restrict a plain interaction', async () => {
    const { requester } = createRequesterWithMocks();
    const response = await requester
      .put('/experience/interaction-event')
      .send({ interactionEvent: InteractionEvent.SignIn });

    expect(response.status).toBe(204);
  });
});

describe('POST /experience/profile', () => {
  it('should keep MFA guard for non-social profile updates during sign-in', async () => {
    const requester = createMfaRequiredRequester();
    const response = await requester.post('/experience/profile').send({
      type: 'password',
      value: 'Password123',
    });

    expect(response.status).toBe(403);
  });

  it('should keep identified-user guard for social profile updates during sign-in', async () => {
    const { requester } = createRequesterWithMocks({
      /* @ts-expect-error -- override user with empty object to simulate missing user scenario */
      user: {},
      mfa: {
        policy: MfaPolicy.Mandatory,
        factors: [MfaFactor.TOTP],
      },
    });

    const response = await requester.post('/experience/profile').send({
      type: 'social',
      verificationId: 'any-social-verification-id',
    });

    expect(response.status).toBe(404);
    expect(response.text).toContain('User identifier not found');
  });
});

const totpBindRecord = (userId: string) => ({
  id: 'totp-bind-verification-id',
  type: VerificationType.TOTP,
  userId,
  secret: 'totp-secret',
  verified: true,
});

describe('POST /experience/profile/mfa', () => {
  const mfaSettings: Mfa = {
    policy: MfaPolicy.PromptAtSignInAndSignUp,
    factors: [MfaFactor.EmailVerificationCode, MfaFactor.TOTP],
  };

  it('should require an existing MFA factor to be verified before binding on sign-in', async () => {
    const user = {
      ...mockUser,
      logtoConfig: { [userMfaDataKey]: { skipMfaOnSignIn: true } },
      mfaVerifications: [],
    };
    const { requester } = createRequesterWithMocks({
      user,
      mfa: mfaSettings,
      interactionResult: { verificationRecords: [totpBindRecord(user.id)] },
    });

    const response = await requester.post('/experience/profile/mfa').send({
      type: MfaFactor.TOTP,
      verificationId: 'totp-bind-verification-id',
    });

    expect(response.status).toBe(403);
    expect(response.body).toMatchObject({
      code: 'session.mfa.require_mfa_verification',
      data: { availableFactors: [MfaFactor.EmailVerificationCode] },
    });
  });

  it('should require MFA verification before binding when adaptive MFA does not trigger', async () => {
    const user = {
      ...mockUser,
      // The adaptive result or the policy fallback both skip the MFA gate, so only the binding
      // guard can reject the enrollment.
      logtoConfig: { [userMfaDataKey]: { skipMfaOnSignIn: true } },
      lastSignInAt: Date.now(),
      mfaVerifications: [],
    };
    const { requester } = createRequesterWithMocks({
      adaptiveMfaEnabled: true,
      user,
      mfa: mfaSettings,
      interactionResult: { verificationRecords: [totpBindRecord(user.id)] },
    });

    const response = await requester
      .post('/experience/profile/mfa')
      .set('x-logto-cf-bot-score', '99')
      .send({
        type: MfaFactor.TOTP,
        verificationId: 'totp-bind-verification-id',
      });

    expect(response.status).toBe(403);
    expect(response.body).toMatchObject({ code: 'session.mfa.require_mfa_verification' });
  });

  it('should require MFA verification before binding when a trusted device satisfied MFA', async () => {
    const user = {
      ...mockUser,
      mfaVerifications: [],
    };
    const { requester, validateCredential } = createRequesterWithMocks({
      user,
      mfa: {
        policy: MfaPolicy.Mandatory,
        factors: [MfaFactor.EmailVerificationCode, MfaFactor.TOTP],
      },
      interactionResult: { verificationRecords: [totpBindRecord(user.id)] },
      trustedDevicePolicy: { enabled: true, durationDays: 30 },
    });
    validateCredential.mockResolvedValue(buildTrustedDevice(user.id));

    const response = await requester
      .post('/experience/profile/mfa')
      .set('x-logto-cf-bot-score', '10')
      .send({
        type: MfaFactor.TOTP,
        verificationId: 'totp-bind-verification-id',
      });

    expect(response.status).toBe(403);
    expect(response.body).toMatchObject({ code: 'session.mfa.require_mfa_verification' });
  });

  it('should allow binding a new factor after an existing MFA factor is verified', async () => {
    const user = {
      ...mockUser,
      logtoConfig: { [userMfaDataKey]: { skipMfaOnSignIn: true } },
      mfaVerifications: [],
    };
    const { requester } = createRequesterWithMocks({
      user,
      mfa: mfaSettings,
      interactionResult: {
        verificationRecords: [
          {
            id: 'email-mfa-verification-id',
            type: VerificationType.MfaEmailVerificationCode,
            identifier: { type: SignInIdentifier.Email, value: user.primaryEmail },
            templateType: TemplateType.MfaVerification,
            verified: true,
            userId: user.id,
          },
          totpBindRecord(user.id),
        ],
      },
    });

    const response = await requester.post('/experience/profile/mfa').send({
      type: MfaFactor.TOTP,
      verificationId: 'totp-bind-verification-id',
    });

    expect(response.status).toBe(204);
  });

  it('should allow factor binding on a sign-in when the user has no MFA factor yet', async () => {
    const user = {
      ...mockUser,
      primaryEmail: null,
      primaryPhone: null,
      logtoConfig: { [userMfaDataKey]: { skipMfaOnSignIn: true } },
      mfaVerifications: [],
    };
    const { requester } = createRequesterWithMocks({
      user,
      mfa: {
        policy: MfaPolicy.PromptAtSignInAndSignUp,
        factors: [MfaFactor.TOTP],
      },
      interactionResult: { verificationRecords: [totpBindRecord(user.id)] },
    });

    const response = await requester.post('/experience/profile/mfa').send({
      type: MfaFactor.TOTP,
      verificationId: 'totp-bind-verification-id',
    });

    expect(response.status).toBe(204);
  });

  it('should block email MFA binding on a sign-in that skipped MFA verification', async () => {
    const user = {
      ...mockUser,
      primaryEmail: null,
      logtoConfig: { [userMfaDataKey]: { skipMfaOnSignIn: true } },
      mfaVerifications: [mockUserTotpMfaVerification],
    };
    const { requester } = createRequesterWithMocks({
      user,
      mfa: {
        policy: MfaPolicy.PromptAtSignInAndSignUp,
        factors: [MfaFactor.TOTP, MfaFactor.EmailVerificationCode],
      },
      interactionResult: {
        verificationRecords: [
          {
            id: 'email-bind-verification-id',
            type: VerificationType.EmailVerificationCode,
            identifier: { type: SignInIdentifier.Email, value: 'new-email@logto.dev' },
            templateType: TemplateType.BindMfa,
            verified: true,
          },
        ],
      },
    });

    const response = await requester.post('/experience/profile/mfa').send({
      type: MfaFactor.EmailVerificationCode,
      verificationId: 'email-bind-verification-id',
    });

    expect(response.status).toBe(403);
    expect(response.body).toMatchObject({ code: 'session.mfa.require_mfa_verification' });
  });

  it('should keep blocking passkey binding on a sign-in that skipped MFA verification', async () => {
    const user = {
      ...mockUser,
      logtoConfig: { [userMfaDataKey]: { skipMfaOnSignIn: true } },
      mfaVerifications: [],
    };
    const { requester } = createRequesterWithMocks({ user, mfa: mfaSettings });

    const response = await requester
      .post('/experience/profile/mfa/passkey')
      .send({ verificationId: 'sign-in-passkey-verification-id' });

    expect(response.status).toBe(403);
    expect(response.body).toMatchObject({ code: 'session.mfa.require_mfa_verification' });
  });

  it('should allow backup-code binding after a passkey sign-in', async () => {
    const user = {
      ...mockUser,
      mfaVerifications: [mockUserTotpMfaVerification],
    };
    const { requester } = createRequesterWithMocks({
      user,
      mfa: {
        policy: MfaPolicy.Mandatory,
        factors: [MfaFactor.TOTP, MfaFactor.BackupCode],
      },
      interactionResult: {
        authenticationProofs: [
          {
            id: 'sign-in-passkey-verification-id',
            factor: AuthenticationFactor.WebAuthn,
            class: AuthenticationFactorClass.Both,
            amr: [
              AuthenticationMethodReference.ProofOfPossession,
              AuthenticationMethodReference.UserPresence,
              AuthenticationMethodReference.Mfa,
            ],
            role: AuthenticationProofRole.Identify,
          },
        ],
        verificationRecords: [
          {
            id: 'sign-in-passkey-verification-id',
            type: VerificationType.SignInPasskey,
            userId: user.id,
            verified: true,
          },
          {
            id: 'backup-code-bind-verification-id',
            type: VerificationType.BackupCode,
            userId: user.id,
            backupCodes: ['code-1'],
          },
        ],
      },
    });

    const response = await requester.post('/experience/profile/mfa').send({
      type: MfaFactor.BackupCode,
      verificationId: 'backup-code-bind-verification-id',
    });

    expect(response.status).toBe(204);
  });

  it.each([
    {
      name: 'passkey',
      record: {
        id: 'other-user-passkey-verification-id',
        type: VerificationType.SignInPasskey,
        userId: 'other-user-id',
        verified: true,
      },
    },
    {
      name: 'enterprise SSO',
      record: {
        id: 'other-user-sso-verification-id',
        type: VerificationType.EnterpriseSso,
        connectorId: 'sso-connector-id',
        enterpriseSsoUserInfo: { id: 'other-user-id' },
        issuer: 'issuer',
      },
    },
  ])(
    'should reject binding when a verified $name record belongs to another user',
    async ({ record }) => {
      const user = {
        ...mockUser,
        logtoConfig: { [userMfaDataKey]: { skipMfaOnSignIn: true } },
        mfaVerifications: [],
      };
      const { requester } = createRequesterWithMocks({
        user,
        mfa: mfaSettings,
        interactionResult: {
          verificationRecords: [record, totpBindRecord(user.id)],
        },
      });

      const response = await requester.post('/experience/profile/mfa').send({
        type: MfaFactor.TOTP,
        verificationId: 'totp-bind-verification-id',
      });

      expect(response.status).toBe(403);
      expect(response.body).toMatchObject({ code: 'session.mfa.require_mfa_verification' });
    }
  );

  it('rejects email/phone MFA binding when the factor is disabled in sign-in experience', async () => {
    const user = {
      ...mockUser,
      primaryEmail: 'alice@logto.dev',
      mfaVerifications: [],
    };
    const { requester } = createRequesterWithMocks({
      user,
      mfa: { policy: MfaPolicy.Mandatory, factors: [MfaFactor.TOTP] },
      interactionResult: {
        verificationRecords: [
          {
            id: 'email-bind-id',
            type: VerificationType.EmailVerificationCode,
            identifier: { type: SignInIdentifier.Email, value: user.primaryEmail },
            templateType: TemplateType.BindMfa,
            verified: true,
          },
        ],
      },
    });

    const response = await requester.post('/experience/profile/mfa').send({
      type: MfaFactor.EmailVerificationCode,
      verificationId: 'email-bind-id',
    });

    expect(response.status).toBe(400);
    expect(response.body).toMatchObject({ code: 'session.mfa.mfa_factor_not_enabled' });
  });
});

describe('POST /experience/profile/mfa skip endpoints', () => {
  it.each([
    '/experience/profile/mfa/mfa-suggestion-skipped',
    '/experience/profile/mfa/passkey-skipped',
  ])('should return 403 for %s when MFA verification is required', async (path) => {
    const response = await createMfaRequiredRequester().post(path);

    expect(response.status).toBe(403);
    expect(response.body).toMatchObject({ code: 'session.mfa.require_mfa_verification' });
  });
});

describe('POST /experience/submit', () => {
  afterEach(() => {
    resetDevFeaturesEnabled();
    jest.useRealTimers();
    jest.restoreAllMocks();
  });

  it('should submit a pure step-up under the step-up audit key and reject an unmet context', async () => {
    const { requester, createLog } = createRequesterWithMocks({
      interactionResult: {
        authenticationContext: {
          requestedAcrValues: [LogtoAcr.Mfa],
          mode: AuthenticationContextMode.StepUp,
          reauthenticationRequired: false,
        },
      },
    });

    const response = await requester.post('/experience/submit');

    expect(response.status).toBe(403);
    expect(response.body).toMatchObject({ code: 'session.step_up.acr_not_satisfied' });
    expect(createLog).toHaveBeenCalledWith('Interaction.SignIn.StepUp.Submit');
  });

  it('should keep the sign-in submit path and audit key for a non-step-up interaction', async () => {
    const { requester, createLog } = createRequesterWithMocks();

    const response = await requester.post('/experience/submit');

    expect(response.status).toBe(200);
    expect(createLog).toHaveBeenCalledWith('Interaction.SignIn.Submit');
  });

  it('returns 200 with an OIDC error redirect when requested MFA cannot be reached', async () => {
    setDevFeaturesEnabled(true);
    const { requester, provider, users, userGeoLocations, mockAppend } = createRequesterWithMocks({
      mfa: { policy: MfaPolicy.NoPrompt, factors: [] },
      interactionResult: {
        authenticationContext: { requestedAcrValues: [LogtoAcr.Mfa] },
        authenticationProofs: [
          {
            id: 'password',
            factor: AuthenticationFactor.Password,
            class: AuthenticationFactorClass.FirstFactor,
            amr: [AuthenticationMethodReference.Password],
            role: AuthenticationProofRole.Identify,
          },
        ],
      },
    });

    const response = await requester.post('/experience/submit');

    expect(response.status).toBe(200);
    expect(response.body).toEqual({ redirectTo: 'redirectTo' });
    expect(provider.interactionResult).toHaveBeenCalledWith(
      expect.anything(),
      expect.anything(),
      expect.objectContaining({ error: 'unmet_authentication_requirements' })
    );
    expect(users.updateUserById).not.toHaveBeenCalled();
    expect(userGeoLocations.upsertUserGeoLocation).not.toHaveBeenCalled();
    expect(mockAppend).toHaveBeenCalledWith({ error: 'unmet_authentication_requirements' });
  });

  it('should record geo context when dev features are disabled', async () => {
    setDevFeaturesEnabled(false);
    const { requester, userGeoLocations, userSignInCountries } = createRequesterWithMocks();

    const response = await requester
      .post('/experience/submit')
      .set('x-logto-cf-country', 'JP')
      .set('x-logto-cf-latitude', '35.6762')
      .set('x-logto-cf-longitude', '139.6503');

    expect(response.status).toBe(200);
    expect(userGeoLocations.upsertUserGeoLocation).toHaveBeenCalledWith(
      mockUser.id,
      35.6762,
      139.6503
    );
    expect(userSignInCountries.upsertUserSignInCountry).toHaveBeenCalledWith(mockUser.id, 'JP');
  });

  it('should record geo location and sign-in country after successful sign-in', async () => {
    setDevFeaturesEnabled(true);
    const { requester, userGeoLocations, userSignInCountries } = createRequesterWithMocks();

    const response = await requester
      .post('/experience/submit')
      .set('x-logto-cf-country', 'JP')
      .set('x-logto-cf-latitude', '35.6762')
      .set('x-logto-cf-longitude', '139.6503');

    expect(response.status).toBe(200);
    expect(userGeoLocations.upsertUserGeoLocation).toHaveBeenCalledWith(
      mockUser.id,
      35.6762,
      139.6503
    );
    expect(userSignInCountries.upsertUserSignInCountry).toHaveBeenCalledWith(mockUser.id, 'JP');
  });

  it('should append adaptive MFA context to submit audit log', async () => {
    setDevFeaturesEnabled(true);
    const { requester, mockAppend } = createRequesterWithMocks({ adaptiveMfaEnabled: true });

    const response = await requester
      .post('/experience/submit')
      .set('x-logto-cf-country', 'JP')
      .set('x-logto-cf-latitude', '35.6762')
      .set('x-logto-cf-longitude', '139.6503')
      .set('x-logto-cf-bot-score', '42')
      .set('x-logto-cf-bot-verified', 'true');

    expect(response.status).toBe(200);
    expect(mockAppend).toHaveBeenCalledWith(
      expect.objectContaining({
        adaptiveMfaContext: {
          location: {
            country: 'JP',
            latitude: 35.6762,
            longitude: 139.6503,
          },
          ipRiskSignals: {
            botScore: 42,
            botVerified: true,
          },
        },
      })
    );
  });

  it('should append adaptive MFA result to submit audit log', async () => {
    setDevFeaturesEnabled(true);
    const { requester, mockAppend } = createRequesterWithMocks({ adaptiveMfaEnabled: true });

    const response = await requester.post('/experience/submit').set('x-logto-cf-bot-score', '10');

    expect(response.status).toBe(200);
    const adaptiveMfaResult = mockAppend.mock.calls
      .map(
        ([payload]) =>
          (payload as { adaptiveMfaResult?: { requiresMfa: boolean; triggeredRules: unknown[] } })
            .adaptiveMfaResult
      )
      .find(Boolean);

    expect(adaptiveMfaResult?.requiresMfa).toBe(true);
    expect(adaptiveMfaResult?.triggeredRules).toEqual(
      expect.arrayContaining([expect.objectContaining({ rule: 'untrusted_ip' })])
    );
  });

  it('should allow zero coordinates and record them', async () => {
    setDevFeaturesEnabled(true);
    const { requester, userGeoLocations } = createRequesterWithMocks();

    const response = await requester
      .post('/experience/submit')
      .set('x-logto-cf-country', 'JP')
      .set('x-logto-cf-latitude', '0')
      .set('x-logto-cf-longitude', '0');

    expect(response.status).toBe(200);
    expect(userGeoLocations.upsertUserGeoLocation).toHaveBeenCalledWith(mockUser.id, 0, 0);
  });

  it('should skip invalid coordinates but still record valid country', async () => {
    setDevFeaturesEnabled(true);
    const { requester, userGeoLocations, userSignInCountries } = createRequesterWithMocks();

    const response = await requester
      .post('/experience/submit')
      .set('x-logto-cf-country', 'JP')
      .set('x-logto-cf-latitude', 'abc')
      .set('x-logto-cf-longitude', '181');

    expect(response.status).toBe(200);
    expect(userGeoLocations.upsertUserGeoLocation).not.toHaveBeenCalled();
    expect(userSignInCountries.upsertUserSignInCountry).toHaveBeenCalledWith(mockUser.id, 'JP');
  });

  it('should skip out-of-range latitude but still record valid country', async () => {
    setDevFeaturesEnabled(true);
    const { requester, userGeoLocations, userSignInCountries } = createRequesterWithMocks();

    const response = await requester
      .post('/experience/submit')
      .set('x-logto-cf-country', 'JP')
      .set('x-logto-cf-latitude', '91')
      .set('x-logto-cf-longitude', '10');

    expect(response.status).toBe(200);
    expect(userGeoLocations.upsertUserGeoLocation).not.toHaveBeenCalled();
    expect(userSignInCountries.upsertUserSignInCountry).toHaveBeenCalledWith(mockUser.id, 'JP');
  });

  it('should skip invalid country codes but record coordinates', async () => {
    setDevFeaturesEnabled(true);
    const invalidCountries = ['JPN', 'jpn'];

    for (const country of invalidCountries) {
      const { requester, userGeoLocations, userSignInCountries } = createRequesterWithMocks();

      // eslint-disable-next-line no-await-in-loop
      const response = await requester
        .post('/experience/submit')
        .set('x-logto-cf-country', country)
        .set('x-logto-cf-latitude', '35.6762')
        .set('x-logto-cf-longitude', '139.6503');

      expect(response.status).toBe(200);
      expect(userGeoLocations.upsertUserGeoLocation).toHaveBeenCalledWith(
        mockUser.id,
        35.6762,
        139.6503
      );
      expect(userSignInCountries.upsertUserSignInCountry).toHaveBeenCalledWith(
        mockUser.id,
        undefined
      );
    }
  });

  it('should normalize lowercase country codes', async () => {
    setDevFeaturesEnabled(true);
    const { requester, userSignInCountries } = createRequesterWithMocks();

    const response = await requester
      .post('/experience/submit')
      .set('x-logto-cf-country', 'jp')
      .set('x-logto-cf-latitude', '35.6762')
      .set('x-logto-cf-longitude', '139.6503');

    expect(response.status).toBe(200);
    expect(userSignInCountries.upsertUserSignInCountry).toHaveBeenCalledWith(mockUser.id, 'JP');
  });

  it('should record country when coordinates are missing', async () => {
    setDevFeaturesEnabled(true);
    const { requester, userGeoLocations, userSignInCountries } = createRequesterWithMocks();

    const response = await requester.post('/experience/submit').set('x-logto-cf-country', 'JP');

    expect(response.status).toBe(200);
    expect(userGeoLocations.upsertUserGeoLocation).not.toHaveBeenCalled();
    expect(userSignInCountries.upsertUserSignInCountry).toHaveBeenCalledWith(mockUser.id, 'JP');
  });

  it('should skip recording coordinates when only latitude is provided', async () => {
    setDevFeaturesEnabled(true);
    const { requester, userGeoLocations, userSignInCountries } = createRequesterWithMocks();

    const response = await requester
      .post('/experience/submit')
      .set('x-logto-cf-latitude', '51.5074');

    expect(response.status).toBe(200);
    expect(userGeoLocations.upsertUserGeoLocation).not.toHaveBeenCalled();
    expect(userSignInCountries.upsertUserSignInCountry).toHaveBeenCalledWith(
      mockUser.id,
      undefined
    );
  });

  it('should record coordinates when country is missing', async () => {
    setDevFeaturesEnabled(true);
    const { requester, userGeoLocations, userSignInCountries } = createRequesterWithMocks();

    const response = await requester
      .post('/experience/submit')
      .set('x-logto-cf-latitude', '51.5074')
      .set('x-logto-cf-longitude', '-0.1278');

    expect(response.status).toBe(200);
    expect(userGeoLocations.upsertUserGeoLocation).toHaveBeenCalledWith(
      mockUser.id,
      51.5074,
      -0.1278
    );
    expect(userSignInCountries.upsertUserSignInCountry).toHaveBeenCalledWith(
      mockUser.id,
      undefined
    );
  });

  it('should skip recording when no geo headers are provided', async () => {
    setDevFeaturesEnabled(true);
    const { requester, userGeoLocations, userSignInCountries } = createRequesterWithMocks();

    const response = await requester.post('/experience/submit');

    expect(response.status).toBe(200);
    expect(userGeoLocations.upsertUserGeoLocation).not.toHaveBeenCalled();
    expect(userSignInCountries.upsertUserSignInCountry).not.toHaveBeenCalled();
  });

  it('should record geo context when adaptive MFA is disabled', async () => {
    setDevFeaturesEnabled(true);
    const { requester, userGeoLocations, userSignInCountries } = createRequesterWithMocks({
      adaptiveMfaEnabled: false,
    });

    const response = await requester
      .post('/experience/submit')
      .set('x-logto-cf-country', 'JP')
      .set('x-logto-cf-latitude', '35.6762')
      .set('x-logto-cf-longitude', '139.6503');

    expect(response.status).toBe(200);
    expect(userGeoLocations.upsertUserGeoLocation).toHaveBeenCalledWith(
      mockUser.id,
      35.6762,
      139.6503
    );
    expect(userSignInCountries.upsertUserSignInCountry).toHaveBeenCalledWith(mockUser.id, 'JP');
  });

  it('should record geo context for register interactions', async () => {
    setDevFeaturesEnabled(true);
    const { requester, userGeoLocations, userSignInCountries } = createRequesterWithMocks({
      interactionEvent: InteractionEvent.Register,
    });

    const response = await requester
      .post('/experience/submit')
      .set('x-logto-cf-country', 'JP')
      .set('x-logto-cf-latitude', '35.6762')
      .set('x-logto-cf-longitude', '139.6503');

    expect(response.status).toBe(200);
    expect(userGeoLocations.upsertUserGeoLocation).toHaveBeenCalledWith(
      mockUser.id,
      35.6762,
      139.6503
    );
    expect(userSignInCountries.upsertUserSignInCountry).toHaveBeenCalledWith(mockUser.id, 'JP');
  });

  it.each(eligibleTrustedDeviceVerificationCases)(
    'should create a trusted device after eligible $name verification and explicit opt-in',
    async ({ factor, mfaVerification, verificationRecord }) => {
      setDevFeaturesEnabled(false);
      const user = {
        ...mockUser,
        mfaVerifications: mfaVerification ? [mfaVerification] : [],
      };
      const { requester, createCredential } = createRequesterWithMocks({
        user,
        mfa: { policy: MfaPolicy.Mandatory, factors: [factor] },
        interactionResult: { verificationRecords: [verificationRecord] },
        persistInteractionResult: true,
        trustedDevicePolicy: { enabled: true, durationDays: 30 },
      });

      const optInResponse = await requester
        .post('/experience/profile/trusted-device')
        .send({ trusted: true });
      const response = await requester
        .post('/experience/submit')
        .set('User-Agent', 'Trusted device test browser')
        .set('x-logto-cf-country', 'us')
        .set('x-logto-cf-city', 'Portland');

      expect(optInResponse.status).toBe(204);
      expect(response.status).toBe(200);
      const payload = createCredential.mock.calls[0]?.[0] as
        | {
            ctx?: unknown;
            deviceId?: string;
            userId?: string;
            userAgent?: string;
            ip?: string;
            country?: string;
            city?: string;
          }
        | undefined;
      expect(payload).toMatchObject({
        userId: user.id,
        userAgent: 'Trusted device test browser',
        country: 'US',
        city: 'Portland',
      });
      expect(typeof payload?.deviceId).toBe('string');
      expect(payload?.ctx).toBeDefined();
      expect(typeof payload?.ip).toBe('string');
    }
  );

  it('should consume the trusted-device opt-in decision after a successful submit', async () => {
    setDevFeaturesEnabled(false);
    const user = {
      ...mockUser,
      mfaVerifications: [mockUserTotpMfaVerification],
    };
    const { requester, provider, createCredential } = createRequesterWithMocks({
      user,
      mfa: { policy: MfaPolicy.Mandatory, factors: [MfaFactor.TOTP] },
      interactionResult: {
        verificationRecords: [
          {
            id: 'totp-verification-id',
            type: VerificationType.TOTP,
            userId: user.id,
            verified: true,
          },
        ],
      },
      persistInteractionResult: true,
      trustedDevicePolicy: { enabled: true, durationDays: 30 },
    });

    const optInResponse = await requester
      .post('/experience/profile/trusted-device')
      .send({ trusted: true });
    const repeatedOptInResponse = await requester
      .post('/experience/profile/trusted-device')
      .send({ trusted: true });
    const firstSubmitResponse = await requester.post('/experience/submit');

    expect(optInResponse.status).toBe(204);
    expect(repeatedOptInResponse.status).toBe(204);
    expect(firstSubmitResponse.status).toBe(200);
    const interactionResultCalls = (provider.interactionResult as jest.Mock).mock.calls;
    const firstOptInResult = interactionResultCalls[0]?.[2] as Record<string, unknown> | undefined;
    const repeatedOptInResult = interactionResultCalls[1]?.[2] as
      | Record<string, unknown>
      | undefined;
    const firstSubmitResult = interactionResultCalls[2]?.[2] as Record<string, unknown> | undefined;
    expect(firstOptInResult?.trustedDeviceOptIn).toEqual(repeatedOptInResult?.trustedDeviceOptIn);
    // Reported as cleared rather than left out, so that the merge in `save()` overwrites the
    // decision already persisted instead of preserving it.
    expect(firstSubmitResult?.trustedDeviceOptIn).toBeUndefined();
    expect(createCredential).toHaveBeenCalledTimes(1);
    expect(createCredential).toHaveBeenCalledWith(expect.objectContaining({ userId: user.id }));
    const creationPayload = createCredential.mock.calls[0]?.[0] as
      | { deviceId?: unknown }
      | undefined;
    expect(typeof creationPayload?.deviceId).toBe('string');
  });

  it('should use one idempotency key for concurrent submits restored from the same interaction', async () => {
    setDevFeaturesEnabled(false);
    const user = {
      ...mockUser,
      mfaVerifications: [mockUserTotpMfaVerification],
    };
    const { requester, createCredential } = createRequesterWithMocks({
      user,
      mfa: { policy: MfaPolicy.Mandatory, factors: [MfaFactor.TOTP] },
      interactionResult: {
        trustedDeviceOptIn: { trusted: true, deviceId: 'trusted-device-id' },
        verificationRecords: [
          {
            id: 'totp-verification-id',
            type: VerificationType.TOTP,
            userId: user.id,
            verified: true,
          },
        ],
      },
      trustedDevicePolicy: { enabled: true, durationDays: 30 },
    });

    const responses = await Promise.all([
      requester.post('/experience/submit'),
      requester.post('/experience/submit'),
    ]);

    expect(responses.map(({ status }) => status)).toEqual([200, 200]);
    expect(createCredential).toHaveBeenCalledTimes(2);
    expect(createCredential.mock.calls.map(([{ deviceId }]) => deviceId)).toEqual([
      'trusted-device-id',
      'trusted-device-id',
    ]);
  });

  it('should suggest a trusted-device opt-in decision before completing an eligible sign-in', async () => {
    setDevFeaturesEnabled(false);
    const user = {
      ...mockUser,
      mfaVerifications: [mockUserTotpMfaVerification],
    };
    const { requester, createCredential } = createRequesterWithMocks({
      user,
      mfa: { policy: MfaPolicy.Mandatory, factors: [MfaFactor.TOTP] },
      interactionResult: {
        verificationRecords: [
          {
            id: 'totp-verification-id',
            type: VerificationType.TOTP,
            userId: user.id,
            verified: true,
          },
        ],
      },
      trustedDevicePolicy: { enabled: true, durationDays: 30 },
    });

    const response = await requester.post('/experience/submit');

    expect(response.status).toBe(422);
    expect(response.body).toMatchObject({
      code: 'session.trusted_device_suggest_opt_in',
      data: { durationDays: 30 },
    });
    expect(createCredential).not.toHaveBeenCalled();
  });

  it('should complete an eligible sign-in without creating a trusted device after opt-in is skipped', async () => {
    setDevFeaturesEnabled(false);
    const user = {
      ...mockUser,
      mfaVerifications: [mockUserTotpMfaVerification],
    };
    const { requester, createCredential, writeOptOut } = createRequesterWithMocks({
      user,
      mfa: { policy: MfaPolicy.Mandatory, factors: [MfaFactor.TOTP] },
      interactionResult: {
        verificationRecords: [
          {
            id: 'totp-verification-id',
            type: VerificationType.TOTP,
            userId: user.id,
            verified: true,
          },
        ],
      },
      persistInteractionResult: true,
      trustedDevicePolicy: { enabled: true, durationDays: 30 },
    });

    const optInResponse = await requester
      .post('/experience/profile/trusted-device')
      .send({ trusted: false });
    const response = await requester.post('/experience/submit');

    expect(optInResponse.status).toBe(204);
    expect(response.status).toBe(200);
    expect(writeOptOut).toHaveBeenCalledWith(expect.anything(), user.id, 30);
    expect(createCredential).not.toHaveBeenCalled();
  });

  it('should persist an opt-out decision before eligible MFA proof is available', async () => {
    setDevFeaturesEnabled(false);
    const user = {
      ...mockUser,
      mfaVerifications: [mockUserTotpMfaVerification],
    };
    const { requester, writeOptOut } = createRequesterWithMocks({
      interactionEvent: InteractionEvent.Register,
      user,
      mfa: { policy: MfaPolicy.NoPrompt, factors: [MfaFactor.TOTP] },
      trustedDevicePolicy: { enabled: true, durationDays: 30 },
    });

    const response = await requester
      .post('/experience/profile/trusted-device')
      .send({ trusted: false });

    expect(response.status).toBe(204);
    expect(writeOptOut).toHaveBeenCalledWith(expect.anything(), user.id, 30);
  });

  it('should skip the opt-in suggestion when the browser has a persisted opt-out marker', async () => {
    setDevFeaturesEnabled(false);
    const user = {
      ...mockUser,
      mfaVerifications: [mockUserTotpMfaVerification],
    };
    const { requester, createCredential, hasOptOut } = createRequesterWithMocks({
      user,
      mfa: { policy: MfaPolicy.Mandatory, factors: [MfaFactor.TOTP] },
      interactionResult: {
        verificationRecords: [
          {
            id: 'totp-verification-id',
            type: VerificationType.TOTP,
            userId: user.id,
            verified: true,
          },
        ],
      },
      trustedDevicePolicy: { enabled: true, durationDays: 30 },
      trustedDeviceOptedOut: true,
    });

    const response = await requester.post('/experience/submit');

    expect(response.status).toBe(200);
    expect(hasOptOut).toHaveBeenCalledWith(expect.anything(), user.id);
    expect(createCredential).not.toHaveBeenCalled();
  });

  it.each([{}, { trusted: 'true' }])(
    'should reject an invalid trusted-device decision payload %#',
    async (payload) => {
      setDevFeaturesEnabled(false);
      const response = await createMfaRequiredRequester()
        .post('/experience/profile/trusted-device')
        .send(payload);

      expect(response.status).toBe(400);
    }
  );

  it('should remove the MFA-nested trusted-device endpoint', async () => {
    setDevFeaturesEnabled(false);
    const response = await createMfaRequiredRequester()
      .post('/experience/profile/mfa/trusted-device')
      .send({ trusted: true });

    expect(response.status).toBe(404);
  });

  it('should not treat trusted-device intent as MFA proof', async () => {
    setDevFeaturesEnabled(false);
    const user = {
      ...mockUser,
      mfaVerifications: [mockUserTotpMfaVerification],
    };
    const { requester, createCredential } = createRequesterWithMocks({
      user,
      mfa: { policy: MfaPolicy.Mandatory, factors: [MfaFactor.TOTP] },
      trustedDevicePolicy: { enabled: true, durationDays: 30 },
    });

    const response = await requester
      .post('/experience/profile/trusted-device')
      .send({ trusted: true });

    expect(response.status).toBe(403);
    expect(response.body).toMatchObject({ code: 'session.mfa.require_mfa_verification' });
    expect(createCredential).not.toHaveBeenCalled();
  });

  it.each([
    {
      name: 'TOTP',
      mfaData: {
        mfaEnabled: true,
        totp: { type: MfaFactor.TOTP, secret: 'totp-secret' },
      },
      factor: MfaFactor.TOTP,
    },
    {
      name: 'WebAuthn',
      mfaData: {
        mfaEnabled: true,
        webAuthn: [
          {
            type: MfaFactor.WebAuthn,
            rpId: 'logto.test',
            credentialId: 'credential-id',
            publicKey: 'public-key',
            counter: 0,
            agent: 'test-agent',
            transports: [],
          },
        ],
      },
      factor: MfaFactor.WebAuthn,
    },
  ])(
    'should create a trusted device after eligible $name binding and explicit opt-in',
    async ({ mfaData, factor }) => {
      setDevFeaturesEnabled(false);
      const { requester, createCredential } = createRequesterWithMocks({
        interactionEvent: InteractionEvent.Register,
        mfa: { policy: MfaPolicy.Mandatory, factors: [factor] },
        interactionResult: { mfa: mfaData },
        persistInteractionResult: true,
        trustedDevicePolicy: { enabled: true, durationDays: 30 },
      });

      const optInResponse = await requester
        .post('/experience/profile/trusted-device')
        .send({ trusted: true });
      const response = await requester.post('/experience/submit');

      expect(optInResponse.status).toBe(204);
      expect(response.status).toBe(200);
      expect(createCredential).toHaveBeenCalledWith(
        expect.objectContaining({ userId: mockUser.id })
      );
    }
  );

  it('should exclude backup-code verification from trusted-device creation', async () => {
    setDevFeaturesEnabled(false);
    const user = {
      ...mockUser,
      mfaVerifications: [mockUserTotpMfaVerification, mockUserBackupCodeMfaVerification],
    };
    const { requester, createCredential } = createRequesterWithMocks({
      user,
      mfa: {
        policy: MfaPolicy.Mandatory,
        factors: [MfaFactor.TOTP, MfaFactor.BackupCode],
      },
      interactionResult: {
        verificationRecords: [
          {
            id: 'backup-code-verification-id',
            type: VerificationType.BackupCode,
            userId: user.id,
            code: 'code',
          },
        ],
      },
      trustedDevicePolicy: { enabled: true, durationDays: 30 },
    });

    const response = await requester
      .post('/experience/profile/trusted-device')
      .send({ trusted: true });

    expect(response.status).toBe(403);
    expect(createCredential).not.toHaveBeenCalled();
  });

  it('should exclude a verified MFA factor that is disabled in the sign-in experience', async () => {
    setDevFeaturesEnabled(false);
    const user = {
      ...mockUser,
      mfaVerifications: [mockUserTotpMfaVerification],
    };
    const { requester, createCredential } = createRequesterWithMocks({
      user,
      mfa: { policy: MfaPolicy.Mandatory, factors: [] },
      interactionResult: {
        verificationRecords: [
          {
            id: 'totp-verification-id',
            type: VerificationType.TOTP,
            userId: user.id,
            verified: true,
          },
        ],
      },
      trustedDevicePolicy: { enabled: true, durationDays: 30 },
    });

    const response = await requester
      .post('/experience/profile/trusted-device')
      .send({ trusted: true });

    expect(response.status).toBe(403);
    expect(createCredential).not.toHaveBeenCalled();
  });

  it('should not treat a BindMfa-templated profile identifier as an MFA binding', async () => {
    setDevFeaturesEnabled(false);
    const primaryEmail = 'profile-only@logto.dev';
    const user = {
      ...mockUser,
      primaryEmail: null,
      mfaVerifications: [],
    };
    const { requester, createCredential } = createRequesterWithMocks({
      user,
      mfa: { policy: MfaPolicy.Mandatory, factors: [] },
      interactionResult: {
        profile: { primaryEmail },
        verificationRecords: [
          {
            id: 'email-verification-id',
            type: VerificationType.EmailVerificationCode,
            identifier: { type: SignInIdentifier.Email, value: primaryEmail },
            templateType: TemplateType.BindMfa,
            verified: true,
          },
        ],
      },
      trustedDevicePolicy: { enabled: true, durationDays: 30 },
    });

    const response = await requester
      .post('/experience/profile/trusted-device')
      .send({ trusted: true });

    expect(response.status).toBe(403);
    expect(createCredential).not.toHaveBeenCalled();
  });

  it('should update a verifying trusted device best effort without creating a duplicate', async () => {
    setDevFeaturesEnabled(false);
    const metadataError = new Error('trusted-device metadata update failed');
    const trackException = jest.spyOn(appInsights, 'trackException').mockResolvedValue();
    const user = {
      ...mockUser,
      mfaVerifications: [mockUserTotpMfaVerification],
    };
    const { requester, createCredential, updateMetadata, validateCredential } =
      createRequesterWithMocks({
        user,
        mfa: { policy: MfaPolicy.Mandatory, factors: [MfaFactor.TOTP] },
        trustedDevicePolicy: { enabled: true, durationDays: 30 },
      });
    validateCredential.mockResolvedValueOnce(buildTrustedDevice(user.id));
    updateMetadata.mockRejectedValueOnce(metadataError);

    const response = await requester.post('/experience/submit').set('x-logto-cf-country', 'US');

    expect(response.status).toBe(200);
    expect(updateMetadata).toHaveBeenCalledWith(
      'trusted-device-id',
      user.id,
      expect.objectContaining({ country: 'US' })
    );
    expect(createCredential).not.toHaveBeenCalled();
    expect(trackException).toHaveBeenCalledWith(metadataError, expect.any(Object));
  });

  it('should revalidate the trusted-device credential on each Experience request', async () => {
    setDevFeaturesEnabled(false);
    const user = {
      ...mockUser,
      mfaVerifications: [mockUserTotpMfaVerification],
    };
    const trustedDevice = buildTrustedDevice(user.id);
    const { requester, getEffectivePolicy, validateCredential, updateMetadata } =
      createRequesterWithMocks({
        user,
        mfa: { policy: MfaPolicy.Mandatory, factors: [MfaFactor.TOTP] },
        persistInteractionResult: true,
        trustedDevicePolicy: { enabled: true, durationDays: 30 },
      });
    validateCredential.mockResolvedValue(trustedDevice);
    updateMetadata.mockResolvedValue(trustedDevice);

    const intermediateResponse = await requester.post(
      '/experience/profile/mfa/mfa-suggestion-skipped'
    );
    const submitResponse = await requester.post('/experience/submit');

    expect(intermediateResponse.status).toBe(204);
    expect(submitResponse.status).toBe(200);
    expect(getEffectivePolicy).toHaveBeenCalledTimes(2);
    expect(validateCredential).toHaveBeenCalledTimes(2);
    expect(updateMetadata).toHaveBeenCalledWith('trusted-device-id', user.id, expect.any(Object));
  });

  it('should require MFA when the trusted device becomes inactive between requests', async () => {
    setDevFeaturesEnabled(false);
    const user = {
      ...mockUser,
      mfaVerifications: [mockUserTotpMfaVerification],
    };
    const { requester, validateCredential, updateMetadata } = createRequesterWithMocks({
      user,
      mfa: { policy: MfaPolicy.Mandatory, factors: [MfaFactor.TOTP] },
      persistInteractionResult: true,
      trustedDevicePolicy: { enabled: true, durationDays: 30 },
    });
    validateCredential
      .mockResolvedValueOnce(buildTrustedDevice(user.id))
      .mockResolvedValueOnce(null);

    const intermediateResponse = await requester.post(
      '/experience/profile/mfa/mfa-suggestion-skipped'
    );
    const submitResponse = await requester.post('/experience/submit');

    expect(intermediateResponse.status).toBe(204);
    expect(submitResponse.status).toBe(403);
    expect(validateCredential).toHaveBeenCalledTimes(2);
    expect(updateMetadata).not.toHaveBeenCalled();
  });

  it('should omit trusted-device location when the current context has none', async () => {
    setDevFeaturesEnabled(false);
    const user = {
      ...mockUser,
      mfaVerifications: [mockUserTotpMfaVerification],
    };
    const { requester, updateMetadata, validateCredential } = createRequesterWithMocks({
      user,
      mfa: { policy: MfaPolicy.Mandatory, factors: [MfaFactor.TOTP] },
      trustedDevicePolicy: { enabled: true, durationDays: 30 },
    });
    validateCredential.mockResolvedValueOnce(buildTrustedDevice(user.id));

    const response = await requester.post('/experience/submit');
    const metadata = updateMetadata.mock.calls[0]?.[2] as Record<string, unknown> | undefined;

    expect(response.status).toBe(200);
    expect(updateMetadata).toHaveBeenCalledWith('trusted-device-id', user.id, expect.any(Object));
    expect(metadata).not.toHaveProperty('country');
    expect(metadata).not.toHaveProperty('city');
  });

  it('should keep submit successful when trusted-device creation fails', async () => {
    setDevFeaturesEnabled(false);
    const creationError = new Error('trusted-device creation failed');
    const trackException = jest.spyOn(appInsights, 'trackException').mockResolvedValue();
    const user = {
      ...mockUser,
      mfaVerifications: [mockUserTotpMfaVerification],
    };
    const { requester, createCredential } = createRequesterWithMocks({
      user,
      mfa: { policy: MfaPolicy.Mandatory, factors: [MfaFactor.TOTP] },
      interactionResult: {
        verificationRecords: [
          {
            id: 'totp-verification-id',
            type: VerificationType.TOTP,
            userId: user.id,
            verified: true,
          },
        ],
      },
      persistInteractionResult: true,
      trustedDevicePolicy: { enabled: true, durationDays: 30 },
    });
    createCredential.mockRejectedValueOnce(creationError);

    const optInResponse = await requester
      .post('/experience/profile/trusted-device')
      .send({ trusted: true });
    const response = await requester.post('/experience/submit');

    expect(optInResponse.status).toBe(204);
    expect(response.status).toBe(200);
    expect(createCredential).toHaveBeenCalledTimes(1);
    expect(trackException).toHaveBeenCalledWith(creationError, expect.any(Object));
  });

  it('should keep submit successful when trusted-device proof eligibility fails', async () => {
    setDevFeaturesEnabled(false);
    const eligibilityError = new Error('trusted-device proof eligibility failed');
    const trackException = jest.spyOn(appInsights, 'trackException').mockResolvedValue();
    const hasEligibleTrustedDeviceVerification = jest
      .spyOn(MfaValidator.prototype, 'hasEligibleTrustedDeviceVerification')
      .mockReturnValueOnce(true)
      .mockImplementationOnce(() => {
        throw eligibilityError;
      });
    const user = {
      ...mockUser,
      mfaVerifications: [mockUserTotpMfaVerification],
    };
    const { requester, createCredential } = createRequesterWithMocks({
      user,
      mfa: { policy: MfaPolicy.Mandatory, factors: [MfaFactor.TOTP] },
      interactionResult: {
        verificationRecords: [
          {
            id: 'totp-verification-id',
            type: VerificationType.TOTP,
            userId: user.id,
            verified: true,
          },
        ],
      },
      persistInteractionResult: true,
      trustedDevicePolicy: { enabled: true, durationDays: 30 },
    });

    const optInResponse = await requester
      .post('/experience/profile/trusted-device')
      .send({ trusted: true });
    const submitResponse = await requester.post('/experience/submit');

    expect(optInResponse.status).toBe(204);
    expect(submitResponse.status).toBe(200);
    expect(hasEligibleTrustedDeviceVerification).toHaveBeenCalledTimes(2);
    expect(createCredential).not.toHaveBeenCalled();
    expect(trackException).toHaveBeenCalledWith(eligibilityError, expect.any(Object));
  });

  it('should not create a trusted device when the complete interaction fails', async () => {
    setDevFeaturesEnabled(false);
    const user = {
      ...mockUser,
      mfaVerifications: [mockUserTotpMfaVerification],
    };
    const { requester, provider, createCredential } = createRequesterWithMocks({
      user,
      mfa: { policy: MfaPolicy.Mandatory, factors: [MfaFactor.TOTP] },
      interactionResult: {
        verificationRecords: [
          {
            id: 'totp-verification-id',
            type: VerificationType.TOTP,
            userId: user.id,
            verified: true,
          },
        ],
      },
      persistInteractionResult: true,
      trustedDevicePolicy: { enabled: true, durationDays: 30 },
    });
    const optInResponse = await requester
      .post('/experience/profile/trusted-device')
      .send({ trusted: true });
    (provider.interactionResult as jest.Mock).mockRejectedValueOnce(
      new Error('interaction submission failed')
    );

    const response = await requester.post('/experience/submit');

    expect(optInResponse.status).toBe(204);
    expect(response.status).toBe(500);
    expect(createCredential).not.toHaveBeenCalled();
  });

  it.each([
    {
      name: 'email',
      factor: MfaFactor.EmailVerificationCode,
      verificationType: VerificationType.EmailVerificationCode,
      identifierType: SignInIdentifier.Email,
      identifierValue: 'bind-mfa@logto.dev',
      updatePatch: { primaryEmail: 'bind-mfa@logto.dev' },
    },
    {
      name: 'phone',
      factor: MfaFactor.PhoneVerificationCode,
      verificationType: VerificationType.PhoneVerificationCode,
      identifierType: SignInIdentifier.Phone,
      identifierValue: '13100000000',
      updatePatch: { primaryPhone: '13100000000' },
    },
  ])(
    'should allow adaptive MFA submit after binding $name via /experience/profile/mfa',
    async ({ factor, verificationType, identifierType, identifierValue, updatePatch }) => {
      setDevFeaturesEnabled(true);
      const verificationId = `mock-${identifierType}-verification-id`;
      const user = {
        ...mockUser,
        primaryEmail: null,
        primaryPhone: null,
        mfaVerifications: [],
      };

      const { requester, users, mockAppend, createCredential } = createRequesterWithMocks({
        adaptiveMfaEnabled: true,
        user,
        mfa: {
          policy: mockSignInExperience.mfa.policy,
          factors: [factor],
        },
        singleSignOnEnabled: false,
        interactionResult: {
          verificationRecords: [
            {
              id: verificationId,
              type: verificationType,
              identifier: {
                type: identifierType,
                value: identifierValue,
              },
              templateType: TemplateType.BindMfa,
              verified: true,
            },
          ],
        },
        persistInteractionResult: true,
        trustedDevicePolicy: { enabled: true, durationDays: 30 },
      });

      const bindResponse = await requester.post('/experience/profile/mfa').send({
        type: factor,
        verificationId,
      });
      expect(bindResponse.status).toBe(204);

      const optInResponse = await requester
        .post('/experience/profile/trusted-device')
        .send({ trusted: true });
      const submitResponse = await requester
        .post('/experience/submit')
        .set('x-logto-cf-bot-score', '10');
      expect(optInResponse.status).toBe(204);
      expect(submitResponse.status).toBe(200);

      expect(users.updateUserById).toHaveBeenCalledWith(
        user.id,
        expect.objectContaining({
          ...updatePatch,
          mfaVerifications: [expect.objectContaining({ type: factor })],
        })
      );
      const adaptiveMfaResult = mockAppend.mock.calls
        .map(
          ([payload]) =>
            (payload as { adaptiveMfaResult?: { requiresMfa: boolean } }).adaptiveMfaResult
        )
        .find(Boolean);
      expect(adaptiveMfaResult?.requiresMfa).toBe(true);
      expect(createCredential).toHaveBeenCalledWith(expect.objectContaining({ userId: user.id }));
    }
  );

  it.each([
    {
      name: 'passkey',
      record: {
        id: 'other-user-passkey-verification-id',
        type: VerificationType.SignInPasskey,
        userId: 'other-user-id',
        verified: true,
      },
    },
    {
      name: 'enterprise SSO',
      record: {
        id: 'other-user-sso-verification-id',
        type: VerificationType.EnterpriseSso,
        connectorId: 'sso-connector-id',
        enterpriseSsoUserInfo: { id: 'other-user-id' },
        issuer: 'issuer',
      },
    },
  ])(
    'should require MFA on submit when a verified $name record belongs to another user',
    async ({ record }) => {
      const user = {
        ...mockUser,
        mfaVerifications: [mockUserTotpMfaVerification],
      };
      const { requester } = createRequesterWithMocks({
        user,
        mfa: {
          policy: MfaPolicy.Mandatory,
          factors: [MfaFactor.TOTP],
        },
        interactionResult: { verificationRecords: [record] },
      });

      const response = await requester.post('/experience/submit');

      expect(response.status).toBe(403);
      expect(response.body).toMatchObject({ code: 'session.mfa.require_mfa_verification' });
    }
  );

  it('should not require backup codes on a sign-in that skipped MFA verification', async () => {
    const user = {
      ...mockUser,
      logtoConfig: { [userMfaDataKey]: { skipMfaOnSignIn: true } },
      mfaVerifications: [mockUserTotpMfaVerification],
    };
    const { requester } = createRequesterWithMocks({
      user,
      mfa: {
        policy: MfaPolicy.PromptAtSignInAndSignUp,
        factors: [MfaFactor.TOTP, MfaFactor.BackupCode],
      },
    });

    const response = await requester.post('/experience/submit');

    expect(response.status).toBe(200);
  });

  it.each([
    {
      name: 'registration verification record without userId',
      recordUserId: undefined,
    },
    {
      name: 'subject-bound sign-in verification record with matching userId',
      recordUserId: mockUser.id,
    },
  ])(
    'enrolls existing primary email without rewriting profile and persists MFA record ($name)',
    async ({ recordUserId }) => {
      const user = {
        ...mockUser,
        primaryEmail: 'existing@logto.dev',
        mfaVerifications: [],
      };
      const { requester, users, createCredential } = createRequesterWithMocks({
        user,
        mfa: {
          policy: MfaPolicy.Mandatory,
          factors: [MfaFactor.EmailVerificationCode],
          verificationCodeEnrollment: MfaVerificationCodeEnrollment.Explicit,
          skipAdditionalBindingSuggestion: true,
        },
        interactionResult: {
          verificationRecords: [
            {
              id: 'existing-email-vid',
              type: VerificationType.EmailVerificationCode,
              identifier: { type: SignInIdentifier.Email, value: 'EXISTING@logto.dev' },
              templateType: TemplateType.Register,
              verified: true,
              ...conditional(recordUserId && { userId: recordUserId }),
            },
          ],
        },
        persistInteractionResult: true,
        trustedDevicePolicy: { enabled: true, durationDays: 30 },
      });

      const missingMfaResponse = await requester.post('/experience/submit');
      expect(missingMfaResponse.status).toBe(422);
      expect(missingMfaResponse.body).toMatchObject({
        code: 'user.missing_mfa',
        data: {
          availableFactors: [MfaFactor.EmailVerificationCode],
          maskedIdentifiers: { [MfaFactor.EmailVerificationCode]: 'exis****@logto.dev' },
        },
      });

      const bindResponse = await requester.post('/experience/profile/mfa').send({
        type: MfaFactor.EmailVerificationCode,
        verificationId: 'existing-email-vid',
      });
      expect(bindResponse.status).toBe(204);

      const interactionResponse = await requester.get('/experience/interaction');
      expect(interactionResponse.status).toBe(200);
      expect(interactionResponse.body.mfa).not.toHaveProperty('emailVerificationCode');
      expect(interactionResponse.body.mfa).not.toHaveProperty('phoneVerificationCode');

      const optInResponse = await requester
        .post('/experience/profile/trusted-device')
        .send({ trusted: true });
      expect(optInResponse.status).toBe(204);

      const submitResponse = await requester.post('/experience/submit');
      expect(submitResponse.status).toBe(200);

      const updatePayload = users.updateUserById.mock.calls[0]?.[1] as Record<string, unknown>;
      expect(updatePayload).not.toHaveProperty('primaryEmail');
      expect(updatePayload.mfaVerifications).toEqual([
        expect.objectContaining({ type: MfaFactor.EmailVerificationCode }),
      ]);
      expect(createCredential).toHaveBeenCalledWith(expect.objectContaining({ userId: user.id }));
    }
  );

  it('allows enrolling an existing primary phone from suggest_additional_mfa after enrolling primary email in explicit mode', async () => {
    const user = {
      ...mockUser,
      primaryEmail: 'existing@logto.dev',
      primaryPhone: '16502530000',
      mfaVerifications: [],
    };
    const { requester, users } = createRequesterWithMocks({
      user,
      mfa: {
        policy: MfaPolicy.Mandatory,
        factors: [MfaFactor.EmailVerificationCode, MfaFactor.PhoneVerificationCode, MfaFactor.TOTP],
        verificationCodeEnrollment: MfaVerificationCodeEnrollment.Explicit,
      },
      interactionResult: {
        verificationRecords: [
          {
            id: 'existing-email-vid',
            type: VerificationType.EmailVerificationCode,
            identifier: { type: SignInIdentifier.Email, value: 'existing@logto.dev' },
            templateType: TemplateType.BindMfa,
            verified: true,
            userId: user.id,
          },
          {
            id: 'existing-phone-vid',
            type: VerificationType.PhoneVerificationCode,
            identifier: { type: SignInIdentifier.Phone, value: '16502530000' },
            templateType: TemplateType.BindMfa,
            verified: true,
            userId: user.id,
          },
        ],
      },
      persistInteractionResult: true,
    });

    const firstBindResponse = await requester.post('/experience/profile/mfa').send({
      type: MfaFactor.EmailVerificationCode,
      verificationId: 'existing-email-vid',
    });
    expect(firstBindResponse.status).toBe(204);

    const suggestResponse = await requester.post('/experience/submit');
    expect(suggestResponse.status).toBe(422);
    expect(suggestResponse.body).toMatchObject({
      code: 'session.mfa.suggest_additional_mfa',
      data: {
        availableFactors: [
          MfaFactor.TOTP,
          MfaFactor.PhoneVerificationCode,
          MfaFactor.EmailVerificationCode,
        ],
        maskedIdentifiers: {
          [MfaFactor.EmailVerificationCode]: 'exis****@logto.dev',
          [MfaFactor.PhoneVerificationCode]: '****0000',
        },
        boundFactors: [MfaFactor.EmailVerificationCode],
        skippable: true,
        suggestion: true,
      },
    });

    const secondBindResponse = await requester.post('/experience/profile/mfa').send({
      type: MfaFactor.PhoneVerificationCode,
      verificationId: 'existing-phone-vid',
    });
    expect(secondBindResponse.status).toBe(204);

    const submitResponse = await requester.post('/experience/submit');
    expect(submitResponse.status).toBe(200);

    const updatePayload = users.updateUserById.mock.calls[0]?.[1] as Record<string, unknown>;
    expect(updatePayload).not.toHaveProperty('primaryEmail');
    expect(updatePayload).not.toHaveProperty('primaryPhone');
    expect(updatePayload.mfaVerifications).toEqual([
      expect.objectContaining({ type: MfaFactor.EmailVerificationCode }),
      expect.objectContaining({ type: MfaFactor.PhoneVerificationCode }),
    ]);
  });
});

describe('POST /experience/abort', () => {
  it('should finish the interaction with access_denied and return the redirect URL', async () => {
    const { requester, provider } = createRequesterWithMocks();

    const response = await requester.post('/experience/abort').send({});

    expect(response.status).toBe(200);
    expect(response.body).toEqual({ redirectTo: 'redirectTo' });
    expect(provider.interactionResult).toHaveBeenCalledWith(
      expect.anything(),
      expect.anything(),
      { error: 'access_denied' },
      { mergeWithLastSubmission: false }
    );
  });

  it('should forward the reason as error_description', async () => {
    const { requester, provider } = createRequesterWithMocks();
    const reason = 'Denied by user: [test] ~!#';

    const response = await requester.post('/experience/abort').send({ reason });

    expect(response.status).toBe(200);
    expect(provider.interactionResult).toHaveBeenCalledWith(
      expect.anything(),
      expect.anything(),
      { error: 'access_denied', error_description: reason },
      { mergeWithLastSubmission: false }
    );
  });

  it('should reject a reason outside the RFC 6749 error_description charset', async () => {
    const { requester, provider } = createRequesterWithMocks();

    for (const reason of ['"', '\\', '\u007F', 'é', '\n']) {
      // eslint-disable-next-line no-await-in-loop
      const response = await requester.post('/experience/abort').send({ reason });

      expect(response.status).toBe(400);
      expect(response.body).toMatchObject({ code: 'guard.invalid_input' });
    }

    expect(provider.interactionResult).not.toHaveBeenCalled();
  });

  it('should accept a 256-character reason and reject a longer one', async () => {
    const { requester } = createRequesterWithMocks();

    const accepted = await requester.post('/experience/abort').send({ reason: 'a'.repeat(256) });
    const rejected = await requester.post('/experience/abort').send({ reason: 'a'.repeat(257) });

    expect(accepted.status).toBe(200);
    expect(rejected.status).toBe(400);
    expect(rejected.body).toMatchObject({ code: 'guard.invalid_input' });
  });

  it('should abort an interaction that is at the consent step', async () => {
    const { requester, provider } = createRequesterWithMocks({
      interactionDetailsOverrides: {
        prompt: { name: 'consent', reasons: ['consent_required'], details: {} },
        // A consent interaction stores the login submission in `lastSubmission`; its own result
        // stays empty until the user decides.
        result: undefined,
        lastSubmission: {
          interactionEvent: InteractionEvent.SignIn,
          userId: mockUser.id,
          login: { accountId: mockUser.id },
        },
      },
    });

    const response = await requester.post('/experience/abort').send({ reason: 'User cancelled' });

    expect(response.status).toBe(200);
    expect(response.body).toEqual({ redirectTo: 'redirectTo' });
    expect(provider.interactionResult).toHaveBeenCalledWith(
      expect.anything(),
      expect.anything(),
      { error: 'access_denied', error_description: 'User cancelled' },
      { mergeWithLastSubmission: false }
    );
  });

  it.each([
    { name: 'empty', result: {} },
    {
      name: 'unreadable step-up context',
      result: { authenticationContext: { requestedAcrValues: ['urn:logto:acr:unknown'] } },
    },
  ])(
    'should abort even when the interaction storage cannot be restored ($name)',
    async ({ result }) => {
      const { requester, provider } = createRequesterWithMocks({
        interactionDetailsOverrides: { result },
      });

      const response = await requester.post('/experience/abort').send({});

      expect(response.status).toBe(200);
      expect(response.body).toEqual({ redirectTo: 'redirectTo' });
      expect(provider.interactionResult).toHaveBeenCalled();
    }
  );
});

describe('GET /experience/interaction/direct-sign-in', () => {
  it('should return the direct sign-in target from the interaction params', async () => {
    const { requester } = createRequesterWithMocks({
      interactionDetailsOverrides: {
        params: { client_id: 'client_id', direct_sign_in: 'social:google' },
      },
    });

    const response = await requester.get('/experience/interaction/direct-sign-in');

    expect(response.status).toBe(200);
    expect(response.headers['cache-control']).toBe('no-store');
    expect(response.body).toEqual({ directSignIn: 'social:google' });
  });

  it('should return an empty object for a hosted sign-in interaction', async () => {
    const { requester } = createRequesterWithMocks();

    const response = await requester.get('/experience/interaction/direct-sign-in');

    expect(response.status).toBe(200);
    expect(response.body).toEqual({});
  });

  it('should work before the experience interaction storage is initialized', async () => {
    const { requester } = createRequesterWithMocks({
      interactionDetailsOverrides: {
        // The regular experience middleware would reject this with `session.interaction_not_found`.
        result: {},
        params: { client_id: 'client_id', direct_sign_in: 'sso:connector-id' },
      },
    });

    const response = await requester.get('/experience/interaction/direct-sign-in');

    expect(response.status).toBe(200);
    expect(response.body).toEqual({ directSignIn: 'sso:connector-id' });
  });

  it('should ignore a malformed direct sign-in parameter', async () => {
    const { requester } = createRequesterWithMocks({
      interactionDetailsOverrides: {
        params: { client_id: 'client_id', direct_sign_in: ['social:google'] },
      },
    });

    const response = await requester.get('/experience/interaction/direct-sign-in');

    expect(response.status).toBe(200);
    expect(response.body).toEqual({});
  });
});

describe('phone country code allowlist', () => {
  const originalAllowlist = EnvSet.values.phoneCountryCodeAllowlist;

  afterEach(() => {
    Reflect.set(EnvSet.values, 'phoneCountryCodeAllowlist', originalAllowlist);
    resetDevFeaturesEnabled();
  });

  it('rejects a raw phone identifier outside the allowlist with 422', async () => {
    Reflect.set(EnvSet.values, 'phoneCountryCodeAllowlist', ['86']);
    const { requester } = createRequesterWithMocks();

    const response = await requester.post('/experience/verification/verification-code').send({
      identifier: { type: SignInIdentifier.Phone, value: '14155550100' },
      interactionEvent: InteractionEvent.SignIn,
    });

    expect(response.status).toBe(422);
    expect(response.body).toMatchObject({ code: 'verification_code.phone_number_not_allowed' });
  });

  it('rejects a subject-bound MFA phone outside the allowlist with 422', async () => {
    Reflect.set(EnvSet.values, 'phoneCountryCodeAllowlist', ['86']);
    const { requester } = createRequesterWithMocks({
      user: {
        ...mockUser,
        primaryPhone: '14155550100',
        mfaVerifications: [
          {
            id: 'phone-mfa',
            type: MfaFactor.PhoneVerificationCode,
            createdAt: new Date().toISOString(),
          },
        ],
      },
      mfa: {
        policy: MfaPolicy.PromptAtSignInAndSignUp,
        factors: [MfaFactor.PhoneVerificationCode],
      },
    });

    const response = await requester
      .post('/experience/verification/mfa-verification-code')
      .send({ identifierType: SignInIdentifier.Phone });

    expect(response.status).toBe(422);
    expect(response.body).toMatchObject({ code: 'verification_code.phone_number_not_allowed' });
  });
});
/* eslint-enable max-lines */

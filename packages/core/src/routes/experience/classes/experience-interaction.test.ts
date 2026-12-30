/* eslint-disable max-lines -- Interaction lifecycle and verification scenarios share the test harness. */
import { TemplateType } from '@logto/connector-kit';
import { PasswordPolicyChecker } from '@logto/core-kit';
import {
  AdditionalIdentifier,
  adminConsoleApplicationId,
  adminTenantId,
  AuthenticationContextMode,
  AuthenticationFactor,
  AuthenticationFactorClass,
  AuthenticationMethodReference,
  AuthenticationProofRole,
  type AuthenticationProof,
  ConnectorType,
  type CreateUser,
  InteractionEvent,
  LogtoAcr,
  LogtoActionKey,
  MissingProfile,
  type JwtCustomizerUserContext,
  MfaFactor,
  MfaPolicy,
  OrganizationRequiredMfaPolicy,
  type OrganizationWithRoles,
  type SignInExperience,
  SignInIdentifier,
  SignInMode,
  type User,
  userMfaDataKey,
  UsersPasswordEncryptionMethod,
  VerificationType,
} from '@logto/schemas';
import { createMockUtils, pickDefault } from '@logto/shared/esm';
import { conditional } from '@silverhand/essentials';

import { mockGithubConnector, mockSocialConnectors } from '#src/__mocks__/connector.js';
import { mockSignInExperience } from '#src/__mocks__/sign-in-experience.js';
import { wellConfiguredSsoConnector } from '#src/__mocks__/sso.js';
import {
  mockUser,
  mockUserTotpMfaVerification,
  mockUserWithMfaVerifications,
} from '#src/__mocks__/user.js';
import RequestError from '#src/errors/RequestError/index.js';
import {
  type ActionResultValidation,
  resolveActionResultValidation,
} from '#src/libraries/action.js';
import { HookContextManager } from '#src/libraries/hook/context-manager.js';
import { type InsertUserResult } from '#src/libraries/user.js';
import { LogEntry } from '#src/middleware/koa-audit-log.js';
import { resetDevFeaturesEnabled, setDevFeaturesEnabled } from '#src/test-utils/dev-features.js';
import { createMockLogContext } from '#src/test-utils/koa-audit-log.js';
import { createMockProvider } from '#src/test-utils/oidc-provider.js';
import { MockTenant } from '#src/test-utils/tenant.js';
import { createContextWithRouteParameters } from '#src/utils/test-utils.js';

import { type Interaction, type WithHooksAndLogsContext } from '../types.js';

import { MfaVerificationReason } from './libraries/mfa-verification-decision.js';
import { BackupCodeVerification } from './verifications/backup-code-verification.js';
import {
  EmailCodeVerification,
  MfaEmailCodeVerification,
  PhoneCodeVerification,
} from './verifications/code-verification.js';
import { PasswordVerification } from './verifications/password-verification.js';
import { SocialVerification } from './verifications/social-verification.js';
import { TotpVerification } from './verifications/totp-verification.js';
import {
  SignInPasskeyVerification,
  WebAuthnVerification,
} from './verifications/web-authn-verification.js';

const { jest } = import.meta;
const { mockEsm } = createMockUtils(jest);

mockEsm('#src/utils/tenant.js', () => ({
  getTenantId: () => [adminTenantId],
}));

const mockEmail = 'foo@bar.com';
/** The proof a password records in the given role. */
const passwordProof = (role: AuthenticationProofRole): AuthenticationProof => ({
  id: 'password',
  factor: AuthenticationFactor.Password,
  class: AuthenticationFactorClass.FirstFactor,
  amr: [AuthenticationMethodReference.Password],
  role,
});
/** The proof a user-verified passkey records: `both`-class, it reaches `mfa` alone. */
const passkeyProof = (role: AuthenticationProofRole): AuthenticationProof => ({
  id: 'passkey',
  factor: AuthenticationFactor.WebAuthn,
  class: AuthenticationFactorClass.Both,
  amr: [
    AuthenticationMethodReference.ProofOfPossession,
    AuthenticationMethodReference.UserPresence,
    AuthenticationMethodReference.Mfa,
  ],
  role,
});
/** The proof a social or enterprise SSO sign-in records: `fed` to AMR, nothing to the ACR. */
const federatedProof = (role: AuthenticationProofRole): AuthenticationProof => ({
  id: 'social',
  factor: AuthenticationFactor.Federated,
  amr: [AuthenticationMethodReference.Federated],
  role,
});
const ssoRecord = {
  id: 'sso-verification-id',
  type: VerificationType.EnterpriseSso,
  connectorId: 'sso-connector-id',
  enterpriseSsoUserInfo: { id: 'sso-user-id' },
  issuer: 'issuer',
};
const userQueries = {
  hasActiveUsers: jest.fn().mockResolvedValue(false),
  hasUserWithEmail: jest.fn().mockResolvedValue(false),
  hasUserWithNormalizedPhone: jest.fn().mockResolvedValue(false),
  hasUserWithIdentity: jest.fn().mockResolvedValue(false),
  findUserById: jest.fn().mockResolvedValue(mockUser),
  updateUserById: jest.fn().mockResolvedValue(mockUser),
};
const userLibraries = {
  checkIdentifierCollision: jest.fn().mockResolvedValue(null),
  generateUserId: jest.fn().mockResolvedValue('uid'),
  insertUser: jest.fn(async (user: CreateUser): Promise<InsertUserResult> => [user as User]),
  provisionOrganizations: jest.fn().mockResolvedValue([]),
  provisionOrganizationsByEmailDomain: jest.fn().mockResolvedValue([]),
};
const ssoConnectors = {
  getAvailableSsoConnectors: jest.fn().mockResolvedValue([]),
};
const signInExperiences = {
  findDefaultSignInExperience: jest.fn().mockResolvedValue({
    ...mockSignInExperience,
    signUp: {
      identifiers: [SignInIdentifier.Email],
      password: false,
      verify: true,
    },
  }),
  updateDefaultSignInExperience: jest.fn(),
};

const mockProviderInteractionDetails = jest
  .fn()
  .mockResolvedValue({ params: { client_id: adminConsoleApplicationId } });
const mockJwtCustomizerUserContext: JwtCustomizerUserContext = {
  id: mockUser.id,
  username: mockUser.username,
  primaryEmail: mockUser.primaryEmail,
  primaryPhone: mockUser.primaryPhone,
  name: mockUser.name,
  avatar: mockUser.avatar,
  customData: mockUser.customData,
  identities: mockUser.identities,
  lastSignInAt: mockUser.lastSignInAt,
  createdAt: mockUser.createdAt,
  updatedAt: mockUser.updatedAt,
  profile: mockUser.profile,
  applicationId: mockUser.applicationId,
  cimdClientId: mockUser.cimdClientId,
  isSuspended: mockUser.isSuspended,
  hasPassword: true,
  ssoIdentities: [],
  mfaVerificationFactors: [],
  roles: [],
  organizations: [],
  organizationRoles: [],
};

const ExperienceInteraction = await pickDefault(import('./experience-interaction.js'));

// `setPasswordDigestWithValidation` runs the password policy, whose pwned check fetches
// `https://api.pwnedpasswords.com`. Keep this unit test offline; `password-policy.test.ts`
// covers the pwned behavior.
jest.spyOn(PasswordPolicyChecker.prototype, 'hasBeenPwned').mockResolvedValue(false);

const createSignInInteraction = ({
  headers,
  interactionEvent = InteractionEvent.SignIn,
  adaptiveMfaEnabled = false,
  user = mockUser,
  interactionResult = {},
  signInExperienceOverrides = {},
  connectors = [],
  withPersistedResult = false,
}: {
  headers?: Record<string, string>;
  interactionEvent?: InteractionEvent;
  adaptiveMfaEnabled?: boolean;
  user?: User;
  interactionResult?: Record<string, unknown>;
  signInExperienceOverrides?: Partial<SignInExperience>;
  connectors?: Array<{ type: ConnectorType }>;
  /**
   * Resolve `provider.interactionDetails()` to the seeded details, so that `save()` merges over a
   * previously persisted result the way a real second request does. Off by default, since the
   * default mock reports no previous result at all.
   */
  withPersistedResult?: boolean;
} = {}) => {
  const userGeoLocations = {
    upsertUserGeoLocation: jest.fn().mockResolvedValue(null),
  };
  const userSignInCountries = {
    upsertUserSignInCountry: jest.fn().mockResolvedValue(null),
    pruneUserSignInCountriesByUserId: jest.fn().mockResolvedValue(null),
  };
  const signInExperiencesWithAdaptiveMfa = {
    findDefaultSignInExperience: jest.fn().mockResolvedValue({
      ...mockSignInExperience,
      adaptiveMfa: { enabled: adaptiveMfaEnabled },
      passwordExpiration: {
        enabled: false,
      },
      ...signInExperienceOverrides,
    }),
  };
  const signInUserQueries = {
    ...userQueries,
    findUserById: jest.fn().mockResolvedValue(user),
    findUserByUsername: jest.fn().mockResolvedValue(user),
    findUserByEmail: jest.fn().mockResolvedValue(user),
    updateUserById: jest.fn().mockResolvedValue(user),
  };
  const runActionHandler = jest.fn(
    async (_input: { event: unknown; key: LogtoActionKey }): Promise<unknown> => undefined
  );
  type RunActionInput<Event, Result> = {
    key: LogtoActionKey;
    auditContext: unknown;
    validateResult: (result: unknown) => ActionResultValidation<Result>;
  } & ({ event: Event } | { getEvent: () => Promise<Event> });
  // Records calls; `jest.fn` would drop the generic signature `ActionLibrary.runAction` needs.
  const runAction = jest.fn<void, [RunActionInput<unknown, unknown>]>();
  const runActionWithValidation = async <Event, Result>(
    input: RunActionInput<Event, Result>
  ): Promise<Result> => {
    runAction(input);
    const event = 'getEvent' in input ? await input.getEvent() : input.event;
    return resolveActionResultValidation(
      input.validateResult(await runActionHandler({ key: input.key, event }))
    );
  };
  const getUserContext = jest.fn().mockResolvedValue(mockJwtCustomizerUserContext);
  const interactionDetailsMock = jest.fn();
  const provider = withPersistedResult
    ? createMockProvider(interactionDetailsMock)
    : createMockProvider();
  const signInTenant = new MockTenant(
    provider,
    {
      users: signInUserQueries,
      signInExperiences: signInExperiencesWithAdaptiveMfa,
      userGeoLocations,
      userSignInCountries,
      userSsoIdentities: {
        findUserSsoIdentityBySsoIdentityId: jest.fn().mockResolvedValue(null),
        findUserSsoIdentitiesByUserId: jest.fn().mockResolvedValue([]),
        insert: jest.fn(),
      },
    },
    { getLogtoConnectors: jest.fn().mockResolvedValue(connectors) },
    {
      users: userLibraries,
      ssoConnectors: {
        ...ssoConnectors,
        getSsoConnectorById: jest.fn().mockResolvedValue(wellConfiguredSsoConnector),
      },
      actions: { runAction: runActionWithValidation },
      jwtCustomizers: { getUserContext },
    }
  );
  const logContext = createMockLogContext();
  const baseContext = createContextWithRouteParameters(
    headers
      ? { headers }
      : {
          headers: {
            'x-logto-cf-country': 'US',
            'x-logto-cf-latitude': '37.7749',
            'x-logto-cf-longitude': '-122.4194',
          },
        }
  );
  const interactionDetails = {
    jti: 'session-id',
    params: {
      client_id: adminConsoleApplicationId,
    },
    result: {
      interactionEvent,
      userId: user.id,
      ...interactionResult,
    },
  } as unknown as Interaction;

  interactionDetailsMock.mockResolvedValue(interactionDetails);

  const signInContext: WithHooksAndLogsContext = {
    assignReleaseOnSuccessInteractionHookResult: jest.fn(),
    assignReleaseAnywayInteractionHookResult: jest.fn(),
    appendDataHookContext: jest.fn(),
    appendExceptionHookContext: jest.fn(),
    ...baseContext,
    ...logContext,
    interactionDetails,
  };

  const experienceInteraction = new ExperienceInteraction(
    signInContext,
    signInTenant,
    interactionDetails
  );

  return {
    experienceInteraction,
    signInTenant,
    signInContext,
    provider,
    runAction,
    runActionHandler,
    getUserContext,
    signInUserQueries,
    userGeoLocations,
    userSignInCountries,
    createLog: logContext.createLog,
    mockAppend: logContext.mockAppend,
  };
};

const createRegisterInteraction = () => {
  const interaction = createSignInInteraction({
    headers: { 'user-agent': 'pre-register-test-agent' },
    interactionEvent: InteractionEvent.Register,
    interactionResult: { userId: undefined },
    signInExperienceOverrides: {
      signUp: { identifiers: [SignInIdentifier.Email], password: false, verify: true },
    },
  });
  const { libraries, queries } = interaction.signInTenant;
  const record = new EmailCodeVerification(libraries, queries, {
    id: 'pre_register_email_verification_id',
    type: VerificationType.EmailVerificationCode,
    identifier: { type: SignInIdentifier.Email, value: mockEmail },
    templateType: TemplateType.Register,
    verified: true,
  });
  interaction.experienceInteraction.setVerificationRecord(record);

  return { ...interaction, record };
};

const createInteractionWithoutSignUpIdentifiers = (interactionResult: Record<string, unknown>) =>
  createSignInInteraction({
    interactionEvent: InteractionEvent.Register,
    interactionResult: { userId: undefined, ...interactionResult },
    signInExperienceOverrides: { signUp: { identifiers: [], password: false, verify: false } },
  }).experienceInteraction;

describe('ExperienceInteraction class', () => {
  const tenant = new MockTenant(
    createMockProvider(mockProviderInteractionDetails),
    {
      users: userQueries,
      signInExperiences,
    },
    undefined,
    { users: userLibraries, ssoConnectors }
  );

  const ctx: WithHooksAndLogsContext = {
    assignReleaseOnSuccessInteractionHookResult: jest.fn(),
    assignReleaseAnywayInteractionHookResult: jest.fn(),
    appendDataHookContext: jest.fn(),
    appendExceptionHookContext: jest.fn(),
    ...createContextWithRouteParameters(),
    ...createMockLogContext(),
    interactionDetails: { params: {} } as unknown as Interaction,
  };
  const { libraries, queries } = tenant;

  const emailVerificationRecord = new EmailCodeVerification(libraries, queries, {
    id: 'mock_email_verification_id',
    type: VerificationType.EmailVerificationCode,
    identifier: {
      type: SignInIdentifier.Email,
      value: mockEmail,
    },
    templateType: TemplateType.Register,
    verified: true,
  });

  beforeAll(() => {
    jest.clearAllMocks();
  });

  afterEach(() => {
    resetDevFeaturesEnabled();
  });

  describe('new user registration', () => {
    it('First admin user provisioning', async () => {
      const experienceInteraction = new ExperienceInteraction(
        ctx,
        tenant,
        InteractionEvent.Register
      );

      experienceInteraction.setVerificationRecord(emailVerificationRecord);
      await experienceInteraction.createUser(emailVerificationRecord.id);

      // Creating the account from the record is the `create` proof of the new account.
      expect(experienceInteraction.toJson().authenticationProofs).toMatchObject([
        {
          id: emailVerificationRecord.id,
          factor: AuthenticationFactor.Email,
          class: AuthenticationFactorClass.FirstFactor,
          amr: ['otp'],
          role: AuthenticationProofRole.Create,
        },
      ]);

      expect(userLibraries.insertUser).toHaveBeenCalledWith(
        {
          id: 'uid',
          primaryEmail: mockEmail,
          logtoConfig: {
            mfa: { enabled: false },
          },
        },
        { isInteractive: true, roleNames: ['user', 'default:admin'] }
      );

      expect(signInExperiences.updateDefaultSignInExperience).toHaveBeenCalledWith({
        signInMode: SignInMode.SignIn,
      });

      expect(userLibraries.provisionOrganizationsByEmailDomain).toHaveBeenCalledWith(
        'uid',
        mockEmail,
        []
      );
    });

    describe('without sign-up identifiers', () => {
      const usernameProfile = {
        username: 'foo',
        passwordEncrypted: 'password',
        passwordEncryptionMethod: UsersPasswordEncryptionMethod.Argon2i,
      };
      const oneTimeToken = {
        id: 'one-time-token',
        type: VerificationType.OneTimeToken,
        identifier: { type: SignInIdentifier.Email, value: 'invited@logto.io' },
        verified: true,
      };

      beforeEach(() => {
        userLibraries.insertUser.mockClear();
      });

      it.each([
        { name: 'an empty profile', interactionResult: {} },
        { name: 'a username and password', interactionResult: { profile: usernameProfile } },
        {
          name: 'an email verification code',
          interactionResult: { verificationRecords: [emailVerificationRecord.toJson()] },
          verificationId: emailVerificationRecord.id,
        },
        {
          name: 'a username and password alongside a one-time token',
          interactionResult: { verificationRecords: [oneTimeToken], profile: usernameProfile },
        },
        {
          name: 'an email other than the one of the one-time token',
          interactionResult: {
            verificationRecords: [oneTimeToken, emailVerificationRecord.toJson()],
          },
          verificationId: emailVerificationRecord.id,
        },
      ])('refuses to create a user from $name', async ({ interactionResult, verificationId }) => {
        const experienceInteraction = createInteractionWithoutSignUpIdentifiers(interactionResult);

        await expect(experienceInteraction.createUser(verificationId)).rejects.toMatchError(
          new RequestError({ code: 'user.sign_in_method_not_enabled', status: 422 })
        );
        expect(userLibraries.insertUser).not.toHaveBeenCalled();
      });

      it.each([
        {
          name: 'a social identity',
          interactionResult: {
            profile: { socialIdentity: { target: 'github', userInfo: { id: 'social-user-id' } } },
          },
        },
        {
          name: 'an enterprise SSO identity',
          interactionResult: {
            profile: {
              enterpriseSsoIdentity: {
                identityId: 'sso-user-id',
                ssoConnectorId: 'sso-connector-id',
                issuer: 'issuer',
                detail: {},
              },
            },
          },
        },
        {
          name: 'a one-time token',
          interactionResult: { verificationRecords: [oneTimeToken] },
          verificationId: oneTimeToken.id,
        },
        {
          name: 'a one-time token on a retry without its id',
          interactionResult: {
            verificationRecords: [oneTimeToken],
            profile: { primaryEmail: oneTimeToken.identifier.value },
          },
        },
      ])('creates a user from $name', async ({ interactionResult, verificationId }) => {
        const experienceInteraction = createInteractionWithoutSignUpIdentifiers(interactionResult);

        await experienceInteraction.createUser(verificationId);

        expect(experienceInteraction.identifiedUserId).toBe('uid');
      });
    });
  });

  describe('sign-in submission', () => {
    it('returns only the original social connector when a second proof was required', async () => {
      const { experienceInteraction, signInContext, signInTenant } = createSignInInteraction({
        signInExperienceOverrides: { showLastSignInMethod: true },
        interactionResult: {
          authenticationProofs: [
            federatedProof(AuthenticationProofRole.Identify),
            passwordProof(AuthenticationProofRole.Identify),
          ],
          verificationRecords: [
            {
              id: 'password',
              type: VerificationType.Password,
              identifier: { type: SignInIdentifier.Email, value: mockEmail },
              verified: true,
            },
            {
              id: 'social',
              type: VerificationType.Social,
              connectorId: 'github',
              socialUserInfo: { id: 'social-user-id' },
            },
          ],
        },
      });
      jest
        .spyOn(signInTenant.libraries.socials, 'getConnector')
        .mockResolvedValue(mockGithubConnector);

      await experienceInteraction.submit();

      expect(signInContext.body).toEqual({
        redirectTo: 'redirectTo',
        signInMethod: { type: 'social', connectorId: 'github' },
      });
    });

    it.each([true, false])(
      'returns the sign-in method only when the setting is on (%s)',
      async (enabled) => {
        const { experienceInteraction, signInContext } = createSignInInteraction({
          signInExperienceOverrides: { showLastSignInMethod: enabled },
          interactionResult: {
            authenticationProofs: [passwordProof(AuthenticationProofRole.Identify)],
            verificationRecords: [
              {
                id: 'password',
                type: VerificationType.Password,
                identifier: { type: SignInIdentifier.Email, value: mockEmail },
                verified: true,
              },
            ],
          },
        });

        await experienceInteraction.submit();

        expect(signInContext.body).toStrictEqual({
          redirectTo: 'redirectTo',
          ...(enabled && {
            signInMethod: { type: 'identifier', identifier: SignInIdentifier.Email },
          }),
        });
      }
    );

    it.each([
      {
        name: 'social registration',
        proof: federatedProof(AuthenticationProofRole.Create),
        record: {
          type: VerificationType.Social,
          connectorId: 'github',
          socialUserInfo: { id: 'user' },
        },
        expected: { type: 'social', connectorId: 'github' },
      },
      {
        name: 'SSO',
        proof: federatedProof(AuthenticationProofRole.Identify),
        record: {
          type: VerificationType.EnterpriseSso,
          connectorId: 'sso',
          issuer: 'issuer',
          enterpriseSsoUserInfo: { id: 'user' },
        },
        expected: { type: 'sso' },
      },
      {
        name: 'passkey',
        proof: passkeyProof(AuthenticationProofRole.Identify),
        record: { type: VerificationType.SignInPasskey, userId: mockUser.id, verified: true },
        expected: { type: 'passkey' },
      },
    ])('returns the hint for $name', async ({ proof, record, expected }) => {
      const { experienceInteraction, signInContext, signInTenant } = createSignInInteraction({
        interactionEvent:
          proof.role === AuthenticationProofRole.Create
            ? InteractionEvent.Register
            : InteractionEvent.SignIn,
        signInExperienceOverrides: { showLastSignInMethod: true },
        interactionResult: {
          authenticationProofs: [proof],
          verificationRecords: [{ ...record, id: proof.id }],
        },
      });
      jest
        .spyOn(signInTenant.libraries.socials, 'getConnector')
        .mockResolvedValue(mockGithubConnector);

      await experienceInteraction.submit();
      expect(signInContext.body).toEqual({ redirectTo: 'redirectTo', signInMethod: expected });
    });

    it.each(['original', 'replacement'])(
      'clears the hint with the %s one-time token record',
      async (id) => {
        const { experienceInteraction, signInContext } = createSignInInteraction({
          signInExperienceOverrides: { showLastSignInMethod: true },
          interactionResult: {
            authenticationProofs: [
              {
                id: 'original',
                factor: AuthenticationFactor.Email,
                role: AuthenticationProofRole.Identify,
                amr: ['otp'],
              },
            ],
            verificationRecords: [
              {
                id,
                type: VerificationType.OneTimeToken,
                verified: true,
                identifier: { type: SignInIdentifier.Email, value: mockEmail },
              },
            ],
          },
        });

        await experienceInteraction.submit();
        expect(signInContext.body).toEqual({ redirectTo: 'redirectTo', signInMethod: null });
      }
    );

    describe.each([
      [SignInIdentifier.Email, AuthenticationFactor.Email, VerificationType.EmailVerificationCode],
      [SignInIdentifier.Phone, AuthenticationFactor.Phone, VerificationType.PhoneVerificationCode],
    ] as const)('%s code sign-in', (identifier, factor, type) => {
      const record = {
        type,
        identifier: {
          type: identifier,
          value: identifier === SignInIdentifier.Email ? mockEmail : '1234567890',
        },
        templateType: TemplateType.SignIn,
        verified: true,
      };
      const proof = {
        id: 'original',
        factor,
        class: AuthenticationFactorClass.FirstFactor,
        amr: ['otp'],
        role: AuthenticationProofRole.Identify,
      };
      it.each(['original', 'replacement'])(
        'keeps the hint with the %s verification record',
        async (id) => {
          const { experienceInteraction, signInContext } = createSignInInteraction({
            signInExperienceOverrides: { showLastSignInMethod: true },
            interactionResult: {
              authenticationProofs: [proof],
              verificationRecords: [{ ...record, id }],
            },
          });

          await experienceInteraction.submit();
          expect(signInContext.body).toEqual({
            redirectTo: 'redirectTo',
            signInMethod: { type: 'identifier', identifier },
          });
        }
      );
    });

    it.each([
      {
        name: 'remembers username when registering via the profile',
        identifier: SignInIdentifier.Username,
        user: { ...mockUser, username: 'new-user' },
        expected: { type: 'identifier', identifier: SignInIdentifier.Username },
      },
      {
        name: 'clears an old hint when the registered user has no password',
        identifier: SignInIdentifier.Username,
        user: {
          ...mockUser,
          username: 'new-user',
          passwordEncrypted: null,
          passwordEncryptionMethod: null,
        },
        expected: null,
      },
      {
        name: 'clears an old hint when the registered user has no username',
        identifier: SignInIdentifier.Email,
        user: { ...mockUser, username: null },
        expected: null,
      },
    ])('$name without an identify or create proof', async ({ identifier, user, expected }) => {
      const { experienceInteraction, signInContext } = createSignInInteraction({
        interactionEvent: InteractionEvent.Register,
        signInExperienceOverrides: {
          showLastSignInMethod: true,
          signUp: { identifiers: [identifier], password: false, verify: false },
        },
        interactionResult: { authenticationProofs: [passwordProof(AuthenticationProofRole.Bind)] },
        user,
      });

      await experienceInteraction.submit();
      expect(signInContext.body).toEqual({ redirectTo: 'redirectTo', signInMethod: expected });
    });

    it('runs PostSignIn action before provider interaction result', async () => {
      const { experienceInteraction, provider, runAction, runActionHandler, getUserContext } =
        createSignInInteraction();

      await experienceInteraction.submit();

      expect(getUserContext).toHaveBeenCalledWith(mockUser.id);
      const [runActionInput] = runAction.mock.calls[0]!;
      expect(runActionInput).toMatchObject({
        key: LogtoActionKey.PostSignIn,
        auditContext: {
          // eslint-disable-next-line @typescript-eslint/no-unsafe-assignment -- Jest asymmetric matcher is typed as `any`.
          createLog: expect.any(Function),
          sessionId: 'session-id',
          applicationId: adminConsoleApplicationId,
          userId: mockUser.id,
        },
      });
      expect('getEvent' in runActionInput && typeof runActionInput.getEvent).toBe('function');
      expect(runActionHandler).toHaveBeenCalledWith({
        key: LogtoActionKey.PostSignIn,
        event: {
          key: LogtoActionKey.PostSignIn,
          interactionEvent: InteractionEvent.SignIn,
          user: mockJwtCustomizerUserContext,
        },
      });
      expect(runActionHandler.mock.invocationCallOrder[0]).toBeLessThan(
        (provider.interactionResult as jest.Mock).mock.invocationCallOrder[0]!
      );
    });

    it('seeds the aggregated authentication context into the login result', async () => {
      const { experienceInteraction, provider } = createSignInInteraction({
        interactionResult: {
          authenticationProofs: [passwordProof(AuthenticationProofRole.Identify)],
          verificationRecords: [
            {
              id: 'password',
              type: VerificationType.Password,
              identifier: { type: SignInIdentifier.Username, value: mockUser.username },
              verified: true,
            },
            // A verified record that no touchpoint consumed is not a proof and must not reach
            // the login result.
            {
              id: 'new-password-identity',
              type: VerificationType.NewPasswordIdentity,
              identifier: { type: SignInIdentifier.Username, value: 'unused' },
              passwordEncrypted: 'encrypted',
              passwordEncryptionMethod: UsersPasswordEncryptionMethod.Argon2i,
            },
          ],
        },
      });

      await experienceInteraction.submit();

      expect(provider.interactionResult).toHaveBeenCalledWith(
        expect.anything(),
        expect.anything(),
        expect.objectContaining({
          login: {
            accountId: mockUser.id,
            acr: 'urn:logto:acr:1fa',
            amr: ['pwd'],
          },
        })
      );
    });

    it('seeds the context a registration established into the login result', async () => {
      // An email + password registration: `createUser()` consumed the email code and the profile
      // established the password.
      const { experienceInteraction, provider, signInContext } = createSignInInteraction({
        interactionEvent: InteractionEvent.Register,
        signInExperienceOverrides: { showLastSignInMethod: true },
        interactionResult: {
          authenticationProofs: [
            {
              id: 'email',
              factor: AuthenticationFactor.Email,
              class: AuthenticationFactorClass.FirstFactor,
              amr: ['otp'],
              role: AuthenticationProofRole.Create,
            },
            passwordProof(AuthenticationProofRole.Bind),
          ],
        },
      });

      await experienceInteraction.submit();

      expect(signInContext.body).toHaveProperty('signInMethod', {
        type: 'identifier',
        identifier: SignInIdentifier.Email,
      });
      expect(provider.interactionResult).toHaveBeenCalledWith(
        expect.anything(),
        expect.anything(),
        expect.objectContaining({
          login: {
            accountId: mockUser.id,
            acr: 'urn:logto:acr:1fa',
            amr: ['otp', 'pwd'],
          },
        })
      );
    });

    it('records an identify proof for every verification record that identified the user', async () => {
      const { experienceInteraction } = createSignInInteraction({
        interactionResult: {
          userId: undefined,
          verificationRecords: [
            {
              id: 'password',
              type: VerificationType.Password,
              identifier: { type: SignInIdentifier.Username, value: mockUser.username },
              verified: true,
            },
            {
              id: 'email',
              type: VerificationType.EmailVerificationCode,
              identifier: { type: SignInIdentifier.Email, value: mockEmail },
              templateType: TemplateType.SignIn,
              verified: true,
            },
          ],
        },
      });

      await experienceInteraction.identifyUser('password');
      expect(experienceInteraction.toJson()).toMatchObject({
        userId: mockUser.id,
        authenticationProofs: [passwordProof(AuthenticationProofRole.Identify)],
      });

      // A second record that identifies the same user is recorded as well.
      await experienceInteraction.identifyUser('email');
      expect(experienceInteraction.toJson().authenticationProofs).toMatchObject([
        { id: 'password', role: AuthenticationProofRole.Identify },
        { id: 'email', role: AuthenticationProofRole.Identify, factor: AuthenticationFactor.Email },
      ]);
    });

    it('records the proof for a password established through the profile once', () => {
      const { experienceInteraction } = createSignInInteraction();
      const digest = {
        passwordEncrypted: 'encrypted',
        passwordEncryptionMethod: UsersPasswordEncryptionMethod.Argon2i,
      };

      experienceInteraction.profile.unsafeSet(digest);
      experienceInteraction.profile.unsafeSet(digest);

      expect(experienceInteraction.toJson().authenticationProofs).toMatchObject([
        {
          id: 'password',
          factor: AuthenticationFactor.Password,
          class: AuthenticationFactorClass.FirstFactor,
          amr: ['pwd'],
          role: AuthenticationProofRole.Bind,
        },
      ]);
    });

    it('clears the proofs when the interaction event changes, like the profile', async () => {
      const { experienceInteraction } = createSignInInteraction({
        interactionResult: {
          authenticationProofs: [passwordProof(AuthenticationProofRole.Identify)],
        },
      });

      await experienceInteraction.setInteractionEvent(InteractionEvent.SignIn);
      expect(experienceInteraction.toJson().authenticationProofs).toHaveLength(1);

      await experienceInteraction.setInteractionEvent(InteractionEvent.Register);
      expect(experienceInteraction.toJson().authenticationProofs).toEqual([]);
    });

    it('clears the identified user when the interaction event changes, like the profile', async () => {
      const { experienceInteraction } = createSignInInteraction({
        interactionResult: { userId: mockUser.id },
      });

      await experienceInteraction.setInteractionEvent(InteractionEvent.SignIn);
      expect(experienceInteraction.toJson().userId).toBe(mockUser.id);

      await experienceInteraction.setInteractionEvent(InteractionEvent.Register);
      expect(experienceInteraction.toJson().userId).toBeUndefined();
    });

    it('clears the state staged against the identified user when the event changes', async () => {
      const { experienceInteraction } = createSignInInteraction({
        interactionResult: {
          userId: mockUser.id,
          mfa: { totp: { type: MfaFactor.TOTP, secret: 'totp-secret' } },
          trustedDeviceOptIn: { trusted: true, deviceId: 'device-id' },
        },
      });

      await experienceInteraction.setInteractionEvent(InteractionEvent.SignIn);
      expect(experienceInteraction.toJson()).toMatchObject({
        mfa: { totp: { type: MfaFactor.TOTP, secret: 'totp-secret' } },
        trustedDeviceOptIn: { trusted: true, deviceId: 'device-id' },
      });

      // A factor bound, or a device trusted, while one user was identified would otherwise carry
      // to whichever user the interaction ends with.
      await experienceInteraction.setInteractionEvent(InteractionEvent.Register);
      expect(experienceInteraction.toJson().mfa).toEqual({});
      expect(experienceInteraction.toJson().trustedDeviceOptIn).toBeUndefined();
    });

    it('drops the trusted-device decision from the result it persists', async () => {
      const { experienceInteraction, provider } = createSignInInteraction({
        withPersistedResult: true,
        interactionResult: {
          userId: mockUser.id,
          trustedDeviceOptIn: { trusted: true, deviceId: 'device-id' },
        },
      });

      await experienceInteraction.setInteractionEvent(InteractionEvent.Register);
      await experienceInteraction.save();

      // `save()` merges over the result already persisted, so a decision the interaction leaves
      // out of its own JSON would survive the merge and come back on the next request. Asserting
      // on `toJson()` alone cannot see that, since an absent key reads as `undefined` either way.
      expect(provider.interactionResult).toHaveBeenCalledWith(
        expect.anything(),
        expect.anything(),
        expect.not.objectContaining({
          trustedDeviceOptIn: { trusted: true, deviceId: 'device-id' },
        }),
        expect.anything()
      );
    });

    it('does not let the proofs outlive the interaction', async () => {
      const { experienceInteraction, provider } = createSignInInteraction({
        interactionEvent: InteractionEvent.ForgotPassword,
        interactionResult: {
          profile: {
            passwordEncrypted: 'encrypted',
            passwordEncryptionMethod: UsersPasswordEncryptionMethod.Argon2i,
          },
          authenticationProofs: [passwordProof(AuthenticationProofRole.Bind)],
        },
      });

      await experienceInteraction.submit();

      expect(provider.interactionResult).toHaveBeenCalledWith(
        expect.anything(),
        expect.anything(),
        {},
        { mergeWithLastSubmission: false }
      );
      expect(experienceInteraction.toJson().authenticationProofs).toEqual([]);
    });

    it('keeps the proofs out of the sanitized interaction data', async () => {
      const { experienceInteraction } = createSignInInteraction({
        interactionResult: {
          authenticationProofs: [passwordProof(AuthenticationProofRole.Identify)],
        },
      });

      expect(experienceInteraction.toJson().authenticationProofs).toHaveLength(1);
      await expect(experienceInteraction.toSanitizedJson()).resolves.not.toHaveProperty(
        'authenticationProofs'
      );
    });

    it('finishes with the account id only when no proof was recorded', async () => {
      const { experienceInteraction, provider } = createSignInInteraction({
        interactionResult: {
          verificationRecords: [
            {
              id: 'password',
              type: VerificationType.Password,
              identifier: { type: SignInIdentifier.Username, value: mockUser.username },
              verified: true,
            },
          ],
        },
      });

      await experienceInteraction.submit();

      expect(provider.interactionResult).toHaveBeenCalledWith(
        expect.anything(),
        expect.anything(),
        expect.objectContaining({ login: { accountId: mockUser.id } })
      );
    });

    it('does not include password in the PostSignIn action event', async () => {
      const { experienceInteraction, runActionHandler } = createSignInInteraction();

      await experienceInteraction.submit();

      const [{ event }] = runActionHandler.mock.calls[0]!;

      expect(event).not.toHaveProperty('password');
      expect(JSON.stringify(event)).not.toContain(mockUser.passwordEncrypted);
    });

    it('does not run PostSignIn action for register interactions', async () => {
      const { experienceInteraction, runAction, getUserContext } = createSignInInteraction({
        interactionEvent: InteractionEvent.Register,
      });

      await experienceInteraction.submit();

      expect(getUserContext).not.toHaveBeenCalled();
      expect(runAction).not.toHaveBeenCalled();
    });

    describe('PreRegister action', () => {
      it('runs before the user is created with the final profile and request context', async () => {
        const { experienceInteraction, record, runActionHandler } = createRegisterInteraction();
        const createUser = jest.spyOn(experienceInteraction.provisionLibrary, 'createUser');

        await experienceInteraction.createUser(record.id);

        expect(runActionHandler).toHaveBeenCalledWith({
          key: LogtoActionKey.PreRegister,
          event: {
            key: LogtoActionKey.PreRegister,
            interactionEvent: InteractionEvent.Register,
            verificationTypes: [VerificationType.EmailVerificationCode],
            user: { primaryEmail: mockEmail },
            applicationId: adminConsoleApplicationId,
            // The mock request has no IP, so only the user agent is present.
            request: { userAgent: 'pre-register-test-agent' },
          },
        });
        expect(runActionHandler.mock.invocationCallOrder[0]).toBeLessThan(
          createUser.mock.invocationCallOrder[0]!
        );
      });

      it('does not create the user when the action denies the registration', async () => {
        const { experienceInteraction, record, runActionHandler } = createRegisterInteraction();
        const createUser = jest.spyOn(experienceInteraction.provisionLibrary, 'createUser');
        runActionHandler.mockResolvedValueOnce({ action: 'deny', message: 'Use a work email.' });

        await expect(experienceInteraction.createUser(record.id)).rejects.toMatchError(
          new RequestError(
            { code: 'action.registration_denied', status: 422 },
            { message: 'Use a work email.' }
          )
        );
        expect(createUser).not.toHaveBeenCalled();
      });

      it('creates the user on a retry after the action denied the first attempt', async () => {
        const { experienceInteraction, record, runActionHandler } = createRegisterInteraction();
        runActionHandler.mockResolvedValueOnce({ action: 'deny' });

        await expect(experienceInteraction.createUser(record.id)).rejects.toMatchObject({
          code: 'action.registration_denied',
        });
        await experienceInteraction.createUser(record.id);

        expect(experienceInteraction.identifiedUserId).toBe('uid');
      });
    });

    it.each([
      { source: 'another verification record', verificationId: 'second_verification_id' },
      { source: 'the staged profile', verificationId: undefined },
    ])('refuses to create a second account from $source', async ({ verificationId }) => {
      const { experienceInteraction, record, runActionHandler, signInTenant } =
        createRegisterInteraction();
      const createUser = jest.spyOn(experienceInteraction.provisionLibrary, 'createUser');
      await experienceInteraction.createUser(record.id);

      experienceInteraction.setVerificationRecord(
        new PhoneCodeVerification(signInTenant.libraries, signInTenant.queries, {
          id: 'second_verification_id',
          type: VerificationType.PhoneVerificationCode,
          identifier: { type: SignInIdentifier.Phone, value: '12025550123' },
          templateType: TemplateType.Register,
          verified: true,
        })
      );
      await experienceInteraction.profile.setProfileWithValidation({ name: 'foo' });
      const interactionData = experienceInteraction.toJson();

      await expect(experienceInteraction.createUser(verificationId)).rejects.toMatchError(
        new RequestError({ code: 'session.identity_conflict', status: 409 })
      );

      expect(runActionHandler).toHaveBeenCalledTimes(1);
      expect(createUser).toHaveBeenCalledTimes(1);
      expect(experienceInteraction.toJson()).toEqual(interactionData);
    });

    it('updates user when PostSignIn action returns updateUser', async () => {
      const { experienceInteraction, runActionHandler } = createSignInInteraction();
      const updateUser = jest.spyOn(experienceInteraction.provisionLibrary, 'updateUser');

      runActionHandler.mockResolvedValueOnce({
        action: 'updateUser',
        user: {
          name: 'Jane Doe',
        },
      });

      await experienceInteraction.submit();

      expect(updateUser).toHaveBeenCalledWith(
        mockUser.id,
        { name: 'Jane Doe' },
        { mergeCustomData: true }
      );
    });

    it('preserves existing customData when PostSignIn action writes customData', async () => {
      const user = {
        ...mockUser,
        customData: {
          p1Synced: true,
          source: 'p1',
        },
      };
      const { experienceInteraction, runActionHandler, signInUserQueries } =
        createSignInInteraction({
          user,
        });

      runActionHandler.mockResolvedValueOnce({
        action: 'updateUser',
        user: {
          customData: {
            p2Synced: true,
          },
        },
      });

      await experienceInteraction.submit();

      expect(signInUserQueries.updateUserById).toHaveBeenCalledWith(
        mockUser.id,
        expect.objectContaining({
          customData: {
            p1Synced: true,
            p2Synced: true,
            source: 'p1',
          },
        }),
        'replace'
      );
    });

    it.each([undefined, null, {}, { action: 'updateUser' }])(
      'does not update user and proceeds when PostSignIn action returns no-op result %#',
      async (result) => {
        const { experienceInteraction, provider, runActionHandler } = createSignInInteraction();
        const updateUser = jest.spyOn(experienceInteraction.provisionLibrary, 'updateUser');

        runActionHandler.mockResolvedValueOnce(result);

        await experienceInteraction.submit();

        expect(updateUser).not.toHaveBeenCalled();
        expect(provider.interactionResult).toHaveBeenCalledWith(
          expect.anything(),
          expect.anything(),
          expect.objectContaining({
            login: { accountId: mockUser.id },
          })
        );
      }
    );

    it.each([
      { action: 'createUser', user: { name: 'Jane Doe' } },
      { action: 'rejectInvalidCredentials' },
      { action: 'denyAccess', user: { name: 'Jane Doe' } },
      { action: 'continue' },
      { ignored: true },
      { user: { name: 'Jane Doe' } },
    ])('blocks sign-in when PostSignIn action returns invalid result %#', async (result) => {
      const { experienceInteraction, provider, runActionHandler } = createSignInInteraction();

      runActionHandler.mockResolvedValueOnce(result);

      await expect(experienceInteraction.submit()).rejects.toMatchError(
        new RequestError({ code: 'session.verification_failed', status: 400 })
      );

      expect(provider.interactionResult).not.toHaveBeenCalled();
    });

    it('blocks sign-in when PostSignIn action execution fails in block mode', async () => {
      const { experienceInteraction, provider, runActionHandler } = createSignInInteraction();

      runActionHandler.mockRejectedValueOnce(
        new RequestError({ code: 'session.verification_failed', status: 400 })
      );

      await expect(experienceInteraction.submit()).rejects.toMatchError(
        new RequestError({ code: 'session.verification_failed', status: 400 })
      );

      expect(provider.interactionResult).not.toHaveBeenCalled();
    });

    it('should record geo context when dev features are disabled', async () => {
      setDevFeaturesEnabled(false);
      const { experienceInteraction, userGeoLocations, userSignInCountries } =
        createSignInInteraction();

      await experienceInteraction.submit();

      expect(userGeoLocations.upsertUserGeoLocation).toHaveBeenCalledWith(
        mockUser.id,
        37.7749,
        -122.4194
      );
      expect(userSignInCountries.upsertUserSignInCountry).toHaveBeenCalledWith(mockUser.id, 'US');
    });

    it('should record geo location and sign-in country when dev features are enabled', async () => {
      setDevFeaturesEnabled(true);
      const { experienceInteraction, userGeoLocations, userSignInCountries } =
        createSignInInteraction();

      await experienceInteraction.submit();

      expect(userGeoLocations.upsertUserGeoLocation).toHaveBeenCalledWith(
        mockUser.id,
        37.7749,
        -122.4194
      );
      expect(userSignInCountries.upsertUserSignInCountry).toHaveBeenCalledWith(mockUser.id, 'US');
    });

    it('should allow zero coordinates and record them', async () => {
      setDevFeaturesEnabled(true);
      const { experienceInteraction, userGeoLocations } = createSignInInteraction({
        headers: {
          'x-logto-cf-country': 'US',
          'x-logto-cf-latitude': '0',
          'x-logto-cf-longitude': '0',
        },
      });

      await experienceInteraction.submit();

      expect(userGeoLocations.upsertUserGeoLocation).toHaveBeenCalledWith(mockUser.id, 0, 0);
    });

    it('should skip invalid coordinates but still record valid country', async () => {
      setDevFeaturesEnabled(true);
      const { experienceInteraction, userGeoLocations, userSignInCountries } =
        createSignInInteraction({
          headers: {
            'x-logto-cf-country': 'US',
            'x-logto-cf-latitude': 'abc',
            'x-logto-cf-longitude': '181',
          },
        });

      await experienceInteraction.submit();

      expect(userGeoLocations.upsertUserGeoLocation).not.toHaveBeenCalled();
      expect(userSignInCountries.upsertUserSignInCountry).toHaveBeenCalledWith(mockUser.id, 'US');
    });

    it('should skip out-of-range latitude but still record valid country', async () => {
      setDevFeaturesEnabled(true);
      const { experienceInteraction, userGeoLocations, userSignInCountries } =
        createSignInInteraction({
          headers: {
            'x-logto-cf-country': 'US',
            'x-logto-cf-latitude': '-91',
            'x-logto-cf-longitude': '10',
          },
        });

      await experienceInteraction.submit();

      expect(userGeoLocations.upsertUserGeoLocation).not.toHaveBeenCalled();
      expect(userSignInCountries.upsertUserSignInCountry).toHaveBeenCalledWith(mockUser.id, 'US');
    });

    it('should skip invalid country codes but record coordinates', async () => {
      setDevFeaturesEnabled(true);
      const invalidCountries = ['USA', 'jpn'];

      for (const country of invalidCountries) {
        const { experienceInteraction, userGeoLocations, userSignInCountries } =
          createSignInInteraction({
            headers: {
              'x-logto-cf-country': country,
              'x-logto-cf-latitude': '37.7749',
              'x-logto-cf-longitude': '-122.4194',
            },
          });

        // eslint-disable-next-line no-await-in-loop
        await experienceInteraction.submit();

        expect(userGeoLocations.upsertUserGeoLocation).toHaveBeenCalledWith(
          mockUser.id,
          37.7749,
          -122.4194
        );
        expect(userSignInCountries.upsertUserSignInCountry).toHaveBeenCalledWith(
          mockUser.id,
          undefined
        );
      }
    });

    it('should normalize lowercase country codes', async () => {
      setDevFeaturesEnabled(true);
      const { experienceInteraction, userSignInCountries } = createSignInInteraction({
        headers: {
          'x-logto-cf-country': 'jp',
          'x-logto-cf-latitude': '35.6762',
          'x-logto-cf-longitude': '139.6503',
        },
      });

      await experienceInteraction.submit();

      expect(userSignInCountries.upsertUserSignInCountry).toHaveBeenCalledWith(mockUser.id, 'JP');
    });

    it('should record country when coordinates are missing', async () => {
      setDevFeaturesEnabled(true);
      const { experienceInteraction, userGeoLocations, userSignInCountries } =
        createSignInInteraction({
          headers: {
            'x-logto-cf-country': 'US',
          },
        });

      await experienceInteraction.submit();

      expect(userGeoLocations.upsertUserGeoLocation).not.toHaveBeenCalled();
      expect(userSignInCountries.upsertUserSignInCountry).toHaveBeenCalledWith(mockUser.id, 'US');
    });

    it('should skip recording coordinates when only latitude is provided', async () => {
      setDevFeaturesEnabled(true);
      const { experienceInteraction, userGeoLocations, userSignInCountries } =
        createSignInInteraction({
          headers: {
            'x-logto-cf-latitude': '51.5074',
          },
        });

      await experienceInteraction.submit();

      expect(userGeoLocations.upsertUserGeoLocation).not.toHaveBeenCalled();
      expect(userSignInCountries.upsertUserSignInCountry).toHaveBeenCalledWith(
        mockUser.id,
        undefined
      );
    });

    it('should record geo context when adaptive MFA is disabled', async () => {
      setDevFeaturesEnabled(true);
      const { experienceInteraction, userGeoLocations, userSignInCountries } =
        createSignInInteraction({ adaptiveMfaEnabled: false });

      await experienceInteraction.submit();

      expect(userGeoLocations.upsertUserGeoLocation).toHaveBeenCalledWith(
        mockUser.id,
        37.7749,
        -122.4194
      );
      expect(userSignInCountries.upsertUserSignInCountry).toHaveBeenCalledWith(mockUser.id, 'US');
    });

    it('should record geo context for register interactions', async () => {
      setDevFeaturesEnabled(true);
      const { experienceInteraction, userGeoLocations, userSignInCountries } =
        createSignInInteraction({ interactionEvent: InteractionEvent.Register });

      await experienceInteraction.submit();

      expect(userGeoLocations.upsertUserGeoLocation).toHaveBeenCalledWith(
        mockUser.id,
        37.7749,
        -122.4194
      );
      expect(userSignInCountries.upsertUserSignInCountry).toHaveBeenCalledWith(mockUser.id, 'US');
    });
  });

  const stepUpContext = {
    requestedAcrValues: [LogtoAcr.Mfa],
    mode: AuthenticationContextMode.StepUp,
    reauthenticationRequired: false,
  };
  const requestedOnlyContext = { requestedAcrValues: [LogtoAcr.Mfa, LogtoAcr.FirstFactor] };

  const createInteraction = ({
    interactionEvent = InteractionEvent.SignIn,
    details,
    withoutSession = false,
    user = mockUserWithMfaVerifications,
    connectors = [],
    mfaFactors = [MfaFactor.TOTP],
    signInExperienceOverrides = {},
  }: {
    interactionEvent?: InteractionEvent;
    details?: Record<string, unknown>;
    /** Create the interaction without an authenticated session. */
    withoutSession?: boolean;
    user?: User;
    connectors?: Array<{ type: ConnectorType }>;
    mfaFactors?: MfaFactor[];
    signInExperienceOverrides?: Partial<SignInExperience>;
  } = {}) => {
    const interactionDetails = {
      jti: 'session-id',
      params: { client_id: adminConsoleApplicationId },
      prompt: { name: 'login', reasons: ['acr_unmet'], details },
      ...conditional(
        !withoutSession && {
          session: { accountId: user.id, acr: LogtoAcr.FirstFactor, amr: ['pwd'] },
        }
      ),
    } as unknown as Interaction;
    const provider = createMockProvider(jest.fn().mockResolvedValue(interactionDetails));
    const stepUpTenant = new MockTenant(
      provider,
      {
        users: {
          ...userQueries,
          findUserById: jest.fn().mockResolvedValue(user),
          findUserByUsername: jest.fn().mockResolvedValue(user),
        },
        signInExperiences: {
          findDefaultSignInExperience: jest.fn().mockResolvedValue({
            ...mockSignInExperience,
            mfa: { policy: MfaPolicy.PromptAtSignInAndSignUp, factors: mfaFactors },
            ...signInExperienceOverrides,
          }),
        },
        userSsoIdentities: { findUserSsoIdentitiesByUserId: jest.fn().mockResolvedValue([]) },
      },
      { getLogtoConnectors: jest.fn().mockResolvedValue(connectors) },
      { users: userLibraries, ssoConnectors }
    );
    const dataHookContext = new HookContextManager({ ip: ctx.ip });
    const stepUpCtx: WithHooksAndLogsContext = {
      ...ctx,
      interactionDetails,
      appendDataHookContext: dataHookContext.appendDataHookContext.bind(dataHookContext),
    };

    return {
      provider,
      stepUpTenant,
      stepUpCtx,
      dataHookContext,
      experienceInteraction: new ExperienceInteraction(stepUpCtx, stepUpTenant, interactionEvent),
    };
  };

  describe('step-up creation', () => {
    it('pins the subject and sets the mode from a step-up prompt', async () => {
      const { experienceInteraction } = createInteraction({
        details: { authenticationContext: stepUpContext },
      });

      expect(experienceInteraction.isStepUp).toBe(true);
      // The subject is readable, but nothing has verified it: `userId` stays unset.
      expect(experienceInteraction.subjectUserId).toBe(mockUserWithMfaVerifications.id);
      expect(experienceInteraction.identifiedUserId).toBeUndefined();
      expect(experienceInteraction.carriedContributions).toEqual([
        { factor: AuthenticationFactor.Password, class: AuthenticationFactorClass.FirstFactor },
      ]);
      expect(experienceInteraction.toJson()).toMatchObject({
        interactionEvent: InteractionEvent.SignIn,
        authenticationContext: stepUpContext,
      });
      expect(experienceInteraction.toJson().userId).toBeUndefined();
    });

    it.each([true, false])(
      'guards captcha unless the interaction is pure step-up (%s)',
      async (isStepUp) => {
        const { experienceInteraction, stepUpTenant } = createInteraction({
          details: { authenticationContext: isStepUp ? stepUpContext : requestedOnlyContext },
        });
        jest
          .spyOn(stepUpTenant.queries.signInExperiences, 'findDefaultSignInExperience')
          .mockResolvedValue({
            ...mockSignInExperience,
            captchaPolicy: { enabled: true },
          });

        await (isStepUp
          ? expect(experienceInteraction.guardCaptcha()).resolves.toBeUndefined()
          : expect(experienceInteraction.guardCaptcha()).rejects.toMatchError(
              new RequestError({ code: 'session.captcha_required', status: 422 })
            ));
      }
    );

    it('promotes the subject once an MFA challenge is answered for it', async () => {
      const { experienceInteraction, stepUpTenant } = createInteraction({
        details: { authenticationContext: stepUpContext },
      });
      const { libraries, queries } = stepUpTenant;

      experienceInteraction.setVerificationRecord(
        new TotpVerification(libraries, queries, {
          id: 'totp-verification-id',
          type: VerificationType.TOTP,
          userId: mockUserWithMfaVerifications.id,
          verified: true,
        })
      );
      experienceInteraction.consumeForMfa(VerificationType.TOTP, 'totp-verification-id');

      expect(experienceInteraction.identifiedUserId).toBe(mockUserWithMfaVerifications.id);
      expect(experienceInteraction.toJson().authenticationProofs).toHaveLength(1);
    });

    it('promotes the subject once an MFA challenge with an unassigned userId is answered for it', async () => {
      const { experienceInteraction, stepUpTenant } = createInteraction({
        details: { authenticationContext: stepUpContext },
      });
      const { libraries, queries } = stepUpTenant;

      experienceInteraction.setVerificationRecord(
        new MfaEmailCodeVerification(libraries, queries, {
          id: 'mfa-email-verification-id',
          type: VerificationType.MfaEmailVerificationCode,
          identifier: { type: SignInIdentifier.Email, value: 'foo@example.com' },
          templateType: TemplateType.MfaVerification,
          verified: true,
        })
      );
      experienceInteraction.consumeForMfa(
        VerificationType.MfaEmailVerificationCode,
        'mfa-email-verification-id'
      );

      expect(experienceInteraction.identifiedUserId).toBe(mockUserWithMfaVerifications.id);
      expect(experienceInteraction.toJson().authenticationProofs).toHaveLength(1);
    });

    it('refuses an MFA challenge that names a user other than the subject', () => {
      const { experienceInteraction, stepUpTenant } = createInteraction({
        details: { authenticationContext: stepUpContext },
      });
      const { libraries, queries } = stepUpTenant;

      experienceInteraction.setVerificationRecord(
        new MfaEmailCodeVerification(libraries, queries, {
          id: 'mfa-email-verification-id',
          type: VerificationType.MfaEmailVerificationCode,
          identifier: { type: SignInIdentifier.Email, value: 'foo@example.com' },
          templateType: TemplateType.MfaVerification,
          verified: true,
          userId: 'someone-else',
        })
      );

      expect(() =>
        experienceInteraction.consumeForMfa(
          VerificationType.MfaEmailVerificationCode,
          'mfa-email-verification-id'
        )
      ).toThrow(new RequestError({ code: 'session.verification_failed', status: 400 }));
      expect(experienceInteraction.toJson().authenticationProofs).toHaveLength(0);
    });

    it('forbids identifying another user than the subject', async () => {
      const { experienceInteraction, stepUpTenant } = createInteraction({
        details: { authenticationContext: stepUpContext },
      });
      const { libraries, queries } = stepUpTenant;
      const someoneElse = { ...mockUser, id: 'someone-else', username: 'someone-else' };

      jest.mocked(queries.users.findUserByUsername).mockResolvedValueOnce(someoneElse);
      experienceInteraction.setVerificationRecord(
        new PasswordVerification(libraries, queries, {
          id: 'password-verification-id',
          type: VerificationType.Password,
          identifier: { type: SignInIdentifier.Username, value: someoneElse.username },
          verified: true,
        })
      );

      await expect(
        experienceInteraction.identifyUser('password-verification-id')
      ).rejects.toMatchError(new RequestError({ code: 'session.identity_conflict', status: 403 }));
      expect(experienceInteraction.identifiedUserId).toBeUndefined();
    });

    it('identifies the subject through a subject-bound password record without a sign-in method', async () => {
      const { experienceInteraction, stepUpTenant } = createInteraction({
        details: { authenticationContext: stepUpContext },
      });
      const { libraries, queries } = stepUpTenant;

      experienceInteraction.setVerificationRecord(
        new PasswordVerification(libraries, queries, {
          id: 'password-verification-id',
          type: VerificationType.Password,
          identifier: { type: AdditionalIdentifier.UserId, value: mockUserWithMfaVerifications.id },
          verified: true,
        })
      );

      await expect(
        experienceInteraction.identifyUser('password-verification-id')
      ).resolves.toBeUndefined();
      expect(experienceInteraction.identifiedUserId).toBe(mockUserWithMfaVerifications.id);
      expect(experienceInteraction.toJson().authenticationProofs).toEqual([
        expect.objectContaining({ factor: AuthenticationFactor.Password }),
      ]);
    });

    it('rejects switching a pure step-up away from sign-in', async () => {
      const { experienceInteraction } = createInteraction({
        details: { authenticationContext: stepUpContext },
      });

      await expect(
        experienceInteraction.setInteractionEvent(InteractionEvent.Register)
      ).rejects.toThrow(
        new RequestError({ code: 'session.step_up.invalid_interaction_event', status: 400 })
      );
      await expect(
        experienceInteraction.setInteractionEvent(InteractionEvent.SignIn)
      ).resolves.toBeUndefined();
    });

    it('stores a requested-only context without pinning', () => {
      const { experienceInteraction } = createInteraction({
        details: { authenticationContext: requestedOnlyContext },
        withoutSession: true,
      });

      expect(experienceInteraction.isStepUp).toBe(false);
      expect(experienceInteraction.identifiedUserId).toBeUndefined();
      expect(experienceInteraction.toJson().authenticationContext).toEqual(requestedOnlyContext);
    });

    it.each([
      { name: 'no context', details: {} },
      { name: 'unparsable context', details: { authenticationContext: { mode: 'stepUp' } } },
      { name: 'no details', details: undefined },
    ])('creates a plain sign-in with $name', ({ details }) => {
      const { experienceInteraction } = createInteraction({ details });
      const plain = new ExperienceInteraction(ctx, tenant, InteractionEvent.SignIn);

      expect(experienceInteraction.isStepUp).toBe(false);
      expect(experienceInteraction.identifiedUserId).toBeUndefined();
      expect(experienceInteraction.toJson()).toEqual(plain.toJson());
      expect(experienceInteraction.toJson()).not.toHaveProperty('authenticationContext');
    });

    it('rejects a pure step-up with a non-sign-in event', () => {
      expect(() =>
        createInteraction({
          interactionEvent: InteractionEvent.Register,
          details: { authenticationContext: stepUpContext },
        })
      ).toThrow(
        new RequestError({ code: 'session.step_up.invalid_interaction_event', status: 400 })
      );
    });

    it('rejects a pure step-up without a session subject', () => {
      expect(() =>
        createInteraction({
          details: { authenticationContext: stepUpContext },
          withoutSession: true,
        })
      ).toThrow(new RequestError({ code: 'session.step_up.subject_not_found', status: 400 }));
    });

    it('keeps the mode and the pinned subject across the storage round-trip', () => {
      const { experienceInteraction, stepUpCtx, stepUpTenant } = createInteraction({
        details: { authenticationContext: stepUpContext },
      });
      const restored = new ExperienceInteraction(stepUpCtx, stepUpTenant, {
        ...stepUpCtx.interactionDetails,
        result: experienceInteraction.toJson(),
      } as unknown as Interaction);

      expect(restored.isStepUp).toBe(true);
      expect(restored.subjectUserId).toBe(mockUserWithMfaVerifications.id);
      expect(restored.identifiedUserId).toBeUndefined();
      expect(restored.toJson().authenticationContext).toEqual(stepUpContext);
    });

    it('exposes the computed context through the sanitized data', async () => {
      const { experienceInteraction } = createInteraction({
        details: { authenticationContext: stepUpContext },
        connectors: [{ type: ConnectorType.Email }],
      });

      await expect(experienceInteraction.toSanitizedJson()).resolves.toMatchObject({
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

    it('exposes the requested-only context with nothing computed before identification', async () => {
      const { experienceInteraction } = createInteraction({
        details: { authenticationContext: requestedOnlyContext },
        withoutSession: true,
      });

      await expect(experienceInteraction.toSanitizedJson()).resolves.toMatchObject({
        authenticationContext: {
          ...requestedOnlyContext,
          availableMethods: [],
          maskedIdentifiers: {},
        },
      });
    });

    it('leaves the sanitized data of a plain interaction unchanged', async () => {
      const plain = new ExperienceInteraction(ctx, tenant, InteractionEvent.SignIn);

      await expect(plain.toSanitizedJson()).resolves.not.toHaveProperty('authenticationContext');
    });

    it('finishes an unreachable step-up as unmet and leaves a reachable one alone', async () => {
      // A password user without a factor can reach `mfa` only by enrolling one, which the tenant
      // does not enable here.
      const unreachable = createInteraction({
        details: { authenticationContext: stepUpContext },
        user: mockUser,
        mfaFactors: [],
      });

      await expect(unreachable.experienceInteraction.finishStepUpAtCreation()).resolves.toEqual({
        redirectTo: 'redirectTo',
        unmet: true,
      });
      expect(unreachable.provider.interactionResult).toHaveBeenCalledWith(
        expect.anything(),
        expect.anything(),
        expect.objectContaining({ error: 'unmet_authentication_requirements' })
      );

      const reachable = createInteraction({ details: { authenticationContext: stepUpContext } });

      await expect(
        reachable.experienceInteraction.finishStepUpAtCreation()
      ).resolves.toBeUndefined();
      expect(reachable.provider.interactionResult).not.toHaveBeenCalled();

      const plain = createInteraction({ details: { authenticationContext: requestedOnlyContext } });

      await expect(plain.experienceInteraction.finishStepUpAtCreation()).resolves.toBeUndefined();
      expect(plain.provider.interactionResult).not.toHaveBeenCalled();
    });

    it('finishes a step-up the session already satisfies without submitting a login', async () => {
      const { experienceInteraction, provider } = createInteraction({
        // `mfa` is listed first but unreachable on a tenant with no MFA factor, so the step-up
        // pursues the listed `1fa` the password session already carries.
        details: {
          authenticationContext: {
            requestedAcrValues: [LogtoAcr.Mfa, LogtoAcr.FirstFactor],
            mode: AuthenticationContextMode.StepUp,
            reauthenticationRequired: false,
          },
        },
        user: mockUser,
        mfaFactors: [],
      });

      await expect(experienceInteraction.finishStepUpAtCreation()).resolves.toEqual({
        redirectTo: 'redirectTo',
      });
      // No `login` result: the session keeps its `1fa`, `amr`, and `auth_time` untouched, since
      // nothing was verified here. The marker is what tells the policy's resume check that the
      // step-up finished instead of being revisited.
      const submitted = jest.mocked(provider.interactionResult).mock.calls[0]?.[2];
      expect(submitted).toBeDefined();
      expect(submitted).not.toHaveProperty('login');
      expect(submitted).toMatchObject({ stepUpSatisfiedBySession: true });
      expect(experienceInteraction.identifiedUserId).toBeUndefined();
    });

    it('keeps asking when the request forces a fresh authentication of the satisfied class', async () => {
      const { experienceInteraction, provider } = createInteraction({
        details: {
          authenticationContext: {
            requestedAcrValues: [LogtoAcr.Mfa, LogtoAcr.FirstFactor],
            mode: AuthenticationContextMode.StepUp,
            reauthenticationRequired: true,
          },
        },
        user: mockUser,
        mfaFactors: [],
      });

      // `prompt=login` or a stale `max_age` cannot be answered by the context the session carries,
      // so the unreachable `mfa` falls back to a fresh `1fa` verification instead of finishing.
      await expect(experienceInteraction.finishStepUpAtCreation()).resolves.toBeUndefined();
      expect(provider.interactionResult).not.toHaveBeenCalled();
      await expect(experienceInteraction.getStepUpEligibility()).resolves.toMatchObject({
        availableMethods: [VerificationType.Password],
      });
    });
  });

  describe('step-up submission', () => {
    const firstFactorContext = {
      requestedAcrValues: [LogtoAcr.FirstFactor],
      mode: AuthenticationContextMode.StepUp,
      reauthenticationRequired: false,
    };

    /** The account shape a step-up establishes methods for: no password, no primary identifier. */
    const userWithoutMethods: User = {
      ...mockUserWithMfaVerifications,
      passwordEncrypted: null,
      primaryEmail: null,
      primaryPhone: null,
    };

    /** A pure step-up whose pinned subject already answered a subject-bound password challenge. */
    const createIdentifiedStepUp = async ({
      details = { authenticationContext: firstFactorContext },
      user = mockUserWithMfaVerifications,
    }: {
      details?: Record<string, unknown>;
      user?: User;
    } = {}) => {
      const result = createInteraction({ details, user });
      const { libraries, queries } = result.stepUpTenant;

      result.experienceInteraction.setVerificationRecord(
        new PasswordVerification(libraries, queries, {
          id: 'password-verification-id',
          type: VerificationType.Password,
          identifier: { type: AdditionalIdentifier.UserId, value: user.id },
          verified: true,
        })
      );
      await result.experienceInteraction.identifyUser('password-verification-id');

      return result;
    };

    it('finishes the interaction with the context it achieved', async () => {
      const { experienceInteraction, provider } = await createIdentifiedStepUp();

      await expect(experienceInteraction.submitStepUp()).resolves.toBeUndefined();

      expect(provider.interactionResult).toHaveBeenCalledWith(
        expect.anything(),
        expect.anything(),
        expect.objectContaining({
          login: {
            accountId: mockUserWithMfaVerifications.id,
            acr: LogtoAcr.FirstFactor,
            // `amr` describes only this interaction, never the session that carried the context in.
            amr: [AuthenticationMethodReference.Password],
          },
        })
      );
    });

    it('combines the carried context with an MFA challenge and applies no tenant MFA policy', async () => {
      const { experienceInteraction, provider, stepUpTenant } = createInteraction({
        details: { authenticationContext: stepUpContext },
      });
      const { libraries, queries } = stepUpTenant;

      experienceInteraction.setVerificationRecord(
        new TotpVerification(libraries, queries, {
          id: 'totp-verification-id',
          type: VerificationType.TOTP,
          userId: mockUserWithMfaVerifications.id,
          verified: true,
        })
      );
      experienceInteraction.consumeForMfa(VerificationType.TOTP, 'totp-verification-id');

      await experienceInteraction.submitStepUp();

      expect(provider.interactionResult).toHaveBeenCalledWith(
        expect.anything(),
        expect.anything(),
        expect.objectContaining({
          login: {
            accountId: mockUserWithMfaVerifications.id,
            acr: LogtoAcr.Mfa,
            amr: [AuthenticationMethodReference.Otp, AuthenticationMethodReference.Mfa],
          },
        })
      );
      // The sign-in experience settings were read only to decide what the pinned user can reach;
      // no tenant MFA or profile policy ran, and the factor alone completed the interaction.
      expect(provider.interactionResult).toHaveBeenCalledTimes(1);
    });

    it('keeps pursuing the first reachable mfa when the request also lists the reached 1fa', async () => {
      const { experienceInteraction } = await createIdentifiedStepUp({
        details: {
          authenticationContext: {
            requestedAcrValues: [LogtoAcr.Mfa, LogtoAcr.FirstFactor],
            mode: AuthenticationContextMode.StepUp,
            reauthenticationRequired: false,
          },
        },
      });

      // The password proof reached `1fa`, which the request also lists, but the session's `1fa`
      // plus the enrolled TOTP still reaches `mfa`, so the step-up keeps asking for the factor.
      await expect(experienceInteraction.getStepUpEligibility()).resolves.toMatchObject({
        availableMethods: [VerificationType.TOTP],
      });
      await expect(experienceInteraction.submitStepUp()).rejects.toMatchError(
        new RequestError({ code: 'session.step_up.acr_not_satisfied', status: 403 })
      );
    });

    it('falls back to a fresh 1fa verification when mfa is unreachable and reauthentication is forced', async () => {
      const { experienceInteraction, provider, stepUpTenant } = createInteraction({
        details: {
          authenticationContext: {
            requestedAcrValues: [LogtoAcr.Mfa, LogtoAcr.FirstFactor],
            mode: AuthenticationContextMode.StepUp,
            reauthenticationRequired: true,
          },
        },
        user: mockUser,
        mfaFactors: [],
      });
      const { libraries, queries } = stepUpTenant;

      // `prompt=login` or a stale `max_age` cannot be answered by the context the session carries,
      // so creation does not finish even though the session's `1fa` satisfies the fallback class.
      await expect(experienceInteraction.finishStepUpAtCreation()).resolves.toBeUndefined();
      expect(provider.interactionResult).not.toHaveBeenCalled();

      experienceInteraction.setVerificationRecord(
        new PasswordVerification(libraries, queries, {
          id: 'password-verification-id',
          type: VerificationType.Password,
          identifier: { type: AdditionalIdentifier.UserId, value: mockUser.id },
          verified: true,
        })
      );
      await experienceInteraction.identifyUser('password-verification-id');
      await experienceInteraction.submitStepUp();

      // A fresh `1fa` verification, not `unmet_authentication_requirements`.
      expect(provider.interactionResult).toHaveBeenCalledWith(
        expect.anything(),
        expect.anything(),
        expect.objectContaining({
          login: {
            accountId: mockUser.id,
            acr: LogtoAcr.FirstFactor,
            amr: [AuthenticationMethodReference.Password],
          },
        })
      );
    });

    it('rejects a submission that did not reach the selected class without writing a result', async () => {
      const { experienceInteraction, provider } = await createIdentifiedStepUp({
        details: { authenticationContext: stepUpContext },
      });

      await expect(experienceInteraction.submitStepUp()).rejects.toMatchError(
        new RequestError({ code: 'session.step_up.acr_not_satisfied', status: 403 })
      );
      expect(provider.interactionResult).not.toHaveBeenCalled();
    });

    it('rejects a submission that verified nothing at all', async () => {
      const { experienceInteraction, provider } = createInteraction({
        details: { authenticationContext: firstFactorContext },
      });

      await expect(experienceInteraction.submitStepUp()).rejects.toMatchError(
        new RequestError({ code: 'session.step_up.acr_not_satisfied', status: 403 })
      );
      expect(provider.interactionResult).not.toHaveBeenCalled();
    });

    it('rejects an interaction that carries only a requested context', async () => {
      const { experienceInteraction, provider } = createInteraction({
        details: { authenticationContext: requestedOnlyContext },
        withoutSession: true,
      });

      await expect(experienceInteraction.submitStepUp()).rejects.toMatchError(
        new RequestError({ code: 'session.step_up.invalid_interaction_event', status: 400 })
      );
      expect(provider.interactionResult).not.toHaveBeenCalled();
    });

    it.each([
      { name: 'a successful', rejected: false },
      { name: 'a rejected', rejected: true },
    ])('records the step-up payload of $name submission in the audit log', async ({ rejected }) => {
      const { experienceInteraction } = rejected
        ? await createIdentifiedStepUp({ details: { authenticationContext: stepUpContext } })
        : await createIdentifiedStepUp();
      const log = new LogEntry('Interaction.SignIn.StepUp.Submit');
      const submission = experienceInteraction.submitStepUp(log);

      await (rejected
        ? expect(submission).rejects.toMatchError(
            new RequestError({ code: 'session.step_up.acr_not_satisfied', status: 403 })
          )
        : expect(submission).resolves.toBeUndefined());

      // The requested and achieved classes and the proved factor families are recorded; the
      // outcome itself is stamped on the entry by the audit-log middleware.
      expect(log.payload).toMatchObject({
        requestedAcrValues: rejected ? [LogtoAcr.Mfa] : [LogtoAcr.FirstFactor],
        selectedAcr: rejected ? LogtoAcr.Mfa : LogtoAcr.FirstFactor,
        achievedAcr: LogtoAcr.FirstFactor,
        factors: [AuthenticationFactor.Password],
      });
      expect(JSON.stringify(log.payload)).not.toContain('password-verification-id');
    });

    it('rejects a submission whose counted proof never identified the subject', async () => {
      const { experienceInteraction, provider, stepUpTenant } = createInteraction({
        details: { authenticationContext: firstFactorContext },
      });

      // Establishing a method records its proof without identifying anyone. The allow-list keeps
      // the establishment route closed, so this is the shape the 404 guard is here for.
      experienceInteraction.profile.unsafeSet({
        passwordEncrypted: 'new-encrypted-password',
        passwordEncryptionMethod: UsersPasswordEncryptionMethod.Argon2i,
      });

      await expect(experienceInteraction.submitStepUp()).rejects.toMatchError(
        new RequestError({ code: 'session.identifier_not_found', status: 404 })
      );
      expect(provider.interactionResult).not.toHaveBeenCalled();
      expect(stepUpTenant.queries.users.updateUserById).not.toHaveBeenCalled();
    });

    it('revalidates the identifier it is about to write', async () => {
      const { experienceInteraction, stepUpTenant, dataHookContext } = await createIdentifiedStepUp(
        { user: userWithoutMethods }
      );

      jest.mocked(stepUpTenant.queries.users.hasUserWithEmail).mockResolvedValueOnce(true);
      experienceInteraction.profile.unsafeSet({ primaryEmail: 'taken@example.com' });

      await expect(experienceInteraction.submitStepUp()).rejects.toMatchError(
        new RequestError({ code: 'user.email_already_in_use', status: 422 })
      );
      expect(stepUpTenant.queries.users.updateUserById).not.toHaveBeenCalled();
      expect(dataHookContext.dataHookContextArray).toEqual([]);
    });

    it('writes only what the interaction established and never `lastSignInAt`', async () => {
      jest.clearAllMocks();
      const { experienceInteraction, stepUpTenant, stepUpCtx, dataHookContext } =
        await createIdentifiedStepUp({ user: userWithoutMethods });
      const updateUserById = jest.mocked(stepUpTenant.queries.users.updateUserById);

      await experienceInteraction.submitStepUp();

      // Verifying an existing method writes nothing: no user row, no hook context.
      expect(updateUserById).not.toHaveBeenCalled();
      expect(stepUpCtx.assignReleaseOnSuccessInteractionHookResult).not.toHaveBeenCalled();
      expect(dataHookContext.dataHookContextArray).toEqual([]);

      const establishedPassword = {
        passwordEncrypted: 'new-encrypted-password',
        passwordEncryptionMethod: UsersPasswordEncryptionMethod.Argon2i,
      };
      experienceInteraction.profile.unsafeSet(establishedPassword);
      updateUserById.mockResolvedValueOnce({
        ...userWithoutMethods,
        ...establishedPassword,
        updatedAt: userWithoutMethods.updatedAt + 1000,
      });
      await experienceInteraction.submitStepUp();

      expect(updateUserById).toHaveBeenCalledWith(
        mockUserWithMfaVerifications.id,
        expect.objectContaining({
          passwordEncrypted: 'new-encrypted-password',
          passwordEncryptionMethod: UsersPasswordEncryptionMethod.Argon2i,
          isPasswordExpired: false,
        })
      );
      expect(updateUserById).toHaveBeenCalledTimes(1);
      // `lastSignInAt` is the sign-in's to write; a step-up leaves it where the sign-in left it.
      expect(updateUserById.mock.calls[0]?.[1]).not.toHaveProperty('lastSignInAt');
      expect(dataHookContext.dataHookContextArray).toHaveLength(1);
      expect(dataHookContext.dataHookContextArray).toMatchObject([
        {
          event: 'User.Data.Updated',
          data: {
            id: userWithoutMethods.id,
            updatedAt: userWithoutMethods.updatedAt + 1000,
            lastSignInAt: userWithoutMethods.lastSignInAt,
          },
        },
      ]);
      expect(stepUpCtx.assignReleaseOnSuccessInteractionHookResult).not.toHaveBeenCalled();
    });

    it('does not queue a data hook when persisting an established method fails', async () => {
      const { experienceInteraction, stepUpTenant, provider, dataHookContext } =
        await createIdentifiedStepUp({ user: userWithoutMethods });
      const error = new Error('User update failed');
      jest.mocked(stepUpTenant.queries.users.updateUserById).mockRejectedValueOnce(error);
      experienceInteraction.profile.unsafeSet({ primaryEmail: 'new@example.com' });

      await expect(experienceInteraction.submitStepUp()).rejects.toThrow(error);

      expect(dataHookContext.dataHookContextArray).toEqual([]);
      expect(provider.interactionResult).not.toHaveBeenCalled();
    });
  });

  describe('establishing and enrolling inside pure step-up', () => {
    const socialOnlyUser: User = {
      ...mockUser,
      passwordEncrypted: null,
      passwordEncryptionMethod: null,
      primaryEmail: null,
      primaryPhone: null,
      identities: { github: { userId: 'github-user', details: {} } },
      mfaVerifications: [],
    };
    const firstFactorContext = {
      requestedAcrValues: [LogtoAcr.FirstFactor],
      mode: AuthenticationContextMode.StepUp,
      reauthenticationRequired: false,
    };
    const githubConnector = {
      type: ConnectorType.Social,
      metadata: { target: 'github' },
      dbEntry: { id: 'github-connector' },
    };
    const socialSession = { accountId: socialOnlyUser.id, amr: ['fed'] };

    /** Record a verified social record resolving to the given user as the subject proof. */
    const proveSubjectWithSocial = async (
      experienceInteraction: InstanceType<typeof ExperienceInteraction>,
      stepUpTenant: MockTenant,
      resolvedUser?: User | RequestError
    ) => {
      const { libraries, queries } = stepUpTenant;
      const record = new SocialVerification(libraries, queries, {
        id: 'social-verification-id',
        type: VerificationType.Social,
        connectorId: 'github-connector',
        socialUserInfo: { id: 'github-user' },
      });
      jest.spyOn(record, 'identifyUser').mockImplementation(async () => {
        if (resolvedUser instanceof RequestError) {
          throw resolvedUser;
        }

        if (!resolvedUser) {
          throw new RequestError({ code: 'user.identity_not_exist', status: 404 });
        }

        return resolvedUser;
      });
      experienceInteraction.setVerificationRecord(record);

      return experienceInteraction.identifyUser('social-verification-id');
    };

    const createSocialOnlyStepUp = ({
      user = socialOnlyUser,
      authenticationContext = firstFactorContext,
      signInExperienceOverrides,
    }: {
      user?: User;
      authenticationContext?: Record<string, unknown>;
      signInExperienceOverrides?: Partial<SignInExperience>;
    } = {}) => {
      const result = createInteraction({
        details: { authenticationContext },
        user,

        connectors: [githubConnector as unknown as { type: ConnectorType }],
        signInExperienceOverrides,
      });
      // The session a social sign-in left behind.
      // eslint-disable-next-line @silverhand/fp/no-mutation
      (result.stepUpCtx.interactionDetails as { session: unknown }).session = socialSession;

      return result;
    };

    it('holds neither predicate on the session cookie alone', async () => {
      const { experienceInteraction } = createInteraction({
        details: { authenticationContext: stepUpContext },
        user: mockUser,
      });

      // The session carries `pwd`, but only the proofs of this interaction count.
      expect(experienceInteraction.hasFreshFirstFactor).toBe(false);
      await expect(experienceInteraction.getStepUpEligibility()).resolves.toMatchObject({
        establishableMethods: [],
        enrollableFactors: [],
        availableMethods: [VerificationType.Password],
      });
    });

    it('holds neither predicate on a trusted device', async () => {
      const { experienceInteraction } = createInteraction({
        details: { authenticationContext: stepUpContext },
        user: mockUser,
      });
      jest.spyOn(experienceInteraction.trustedDevice, 'tryVerifyMfa').mockResolvedValue(true);

      // A trusted device is not an authentication event of this request and records no proof.
      await expect(experienceInteraction.trustedDevice.tryVerifyMfa(mockUser.id)).resolves.toBe(
        true
      );
      expect(experienceInteraction.hasFreshFirstFactor).toBe(false);
      await expect(experienceInteraction.getStepUpEligibility()).resolves.toMatchObject({
        enrollableFactors: [],
      });
    });

    it('does not let an enrolled factor supply the fresh first factor', async () => {
      const { experienceInteraction } = createInteraction({
        details: { authenticationContext: stepUpContext },
        user: mockUser,
      });

      experienceInteraction.profile.unsafeSet({});
      // A passkey enrolled here is `both`-class but a `bind`: it never licenses itself.
      experienceInteraction.setVerificationRecord(
        new TotpVerification(libraries, queries, {
          id: 'totp-enroll-id',
          type: VerificationType.TOTP,
          userId: mockUser.id,
          secret: 'secret',
          verified: true,
        })
      );
      experienceInteraction.consumeForBindByType(VerificationType.TOTP, 'totp-enroll-id');

      expect(experienceInteraction.hasFreshFirstFactor).toBe(false);
    });

    it('offers subject-proof connectors, then the establishable methods after a subject proof', async () => {
      const { experienceInteraction, stepUpTenant } = createSocialOnlyStepUp();

      await expect(experienceInteraction.finishStepUpAtCreation()).resolves.toBeUndefined();
      await expect(experienceInteraction.getStepUpEligibility()).resolves.toMatchObject({
        availableMethods: [],
        establishableMethods: [],
        subjectProofConnectors: [{ type: 'social', connectorId: 'github-connector' }],
      });

      await proveSubjectWithSocial(experienceInteraction, stepUpTenant, socialOnlyUser);

      expect(experienceInteraction.identifiedUserId).toBe(socialOnlyUser.id);
      await expect(experienceInteraction.getStepUpEligibility()).resolves.toMatchObject({
        establishableMethods: [MissingProfile.password],
        subjectProofConnectors: [],
      });
    });

    it('finishes as unmet when the tenant enables nothing establishable', async () => {
      const { experienceInteraction, provider } = createSocialOnlyStepUp({
        signInExperienceOverrides: {
          signIn: {
            methods: [
              {
                identifier: SignInIdentifier.Username,
                password: false,
                verificationCode: false,
                isPasswordPrimary: false,
              },
            ],
          },
        },
      });

      await expect(experienceInteraction.finishStepUpAtCreation()).resolves.toEqual({
        redirectTo: 'redirectTo',
        unmet: true,
      });
      expect(provider.interactionResult).toHaveBeenCalledWith(
        expect.anything(),
        expect.anything(),
        expect.objectContaining({ error: 'unmet_authentication_requirements' })
      );
    });

    it('finishes as unmet when the linked connector is no longer on the sign-in experience', async () => {
      const { experienceInteraction, provider } = createSocialOnlyStepUp({
        signInExperienceOverrides: { socialSignInConnectorTargets: ['facebook'] },
      });

      // The sign-in page cannot render the connector, so it is no subject proof the user can give.
      await expect(experienceInteraction.finishStepUpAtCreation()).resolves.toEqual({
        redirectTo: 'redirectTo',
        unmet: true,
      });
      expect(provider.interactionResult).toHaveBeenCalledWith(
        expect.anything(),
        expect.anything(),
        expect.objectContaining({ error: 'unmet_authentication_requirements' })
      );
    });

    it.each([
      { name: 'another account', resolvedUser: { ...mockUser, id: 'someone-else' } },
      { name: 'no account', resolvedUser: undefined },
      {
        name: 'an email match with the provider linked',
        resolvedUser: new RequestError({
          code: 'user.social_provider_already_linked',
          status: 422,
        }),
      },
    ])(
      'rejects a subject proof that resolves to $name with a recoverable mismatch',
      async ({ resolvedUser }) => {
        const { experienceInteraction, stepUpTenant, provider } = createSocialOnlyStepUp();

        // Never a registration or an account link: the request fails before anything is saved,
        // so the staged proof evaporates with it. The code is distinct from the generic
        // `session.identity_conflict` so the SPA can offer another account instead of ending the
        // interaction as an invalid session.
        await expect(
          proveSubjectWithSocial(experienceInteraction, stepUpTenant, resolvedUser)
        ).rejects.toMatchError(
          new RequestError({ code: 'session.step_up.subject_mismatch', status: 403 })
        );
        expect(experienceInteraction.identifiedUserId).toBeUndefined();
        expect(provider.interactionResult).not.toHaveBeenCalled();
        expect(userLibraries.insertUser).not.toHaveBeenCalled();
      }
    );

    it('keeps an unexpected error of a subject proof instead of reporting a conflict', async () => {
      const { experienceInteraction, stepUpTenant } = createSocialOnlyStepUp();
      const { libraries, queries } = stepUpTenant;
      const record = new SocialVerification(libraries, queries, {
        id: 'social-verification-id',
        type: VerificationType.Social,
        connectorId: 'github-connector',
        socialUserInfo: { id: 'github-user' },
      });
      const databaseError = new Error('connection terminated');
      jest.spyOn(record, 'identifyUser').mockRejectedValue(databaseError);
      experienceInteraction.setVerificationRecord(record);

      await expect(experienceInteraction.identifyUser('social-verification-id')).rejects.toBe(
        databaseError
      );
    });

    it('never links a social identity as subject proof', async () => {
      const { experienceInteraction, stepUpTenant } = createSocialOnlyStepUp();
      const { libraries, queries } = stepUpTenant;

      experienceInteraction.setVerificationRecord(
        new SocialVerification(libraries, queries, {
          id: 'social-verification-id',
          type: VerificationType.Social,
          connectorId: 'github-connector',
          socialUserInfo: { id: 'github-user' },
        })
      );

      await expect(
        experienceInteraction.identifyUser('social-verification-id', true)
      ).rejects.toMatchError(new RequestError({ code: 'session.identity_conflict', status: 403 }));
    });

    it('achieves 1fa with `fed` and `pwd` for a social-only user who established a password', async () => {
      jest.clearAllMocks();
      const { experienceInteraction, stepUpTenant, provider } = createSocialOnlyStepUp();

      await proveSubjectWithSocial(experienceInteraction, stepUpTenant, socialOnlyUser);
      experienceInteraction.profile.unsafeSet({
        passwordEncrypted: 'new-encrypted-password',
        passwordEncryptionMethod: UsersPasswordEncryptionMethod.Argon2i,
      });

      await experienceInteraction.submitStepUp();

      expect(provider.interactionResult).toHaveBeenCalledWith(
        expect.anything(),
        expect.anything(),
        expect.objectContaining({
          login: {
            accountId: socialOnlyUser.id,
            acr: LogtoAcr.FirstFactor,
            amr: [AuthenticationMethodReference.Federated, AuthenticationMethodReference.Password],
          },
        })
      );
      // The established password is the only user write; the social profile is not synced.
      expect(stepUpTenant.queries.users.updateUserById).toHaveBeenCalledTimes(1);
      expect(
        Object.keys(
          jest.mocked(stepUpTenant.queries.users.updateUserById).mock.calls[0]?.[1] ?? {}
        ).toSorted()
      ).toEqual([
        'isPasswordExpired',
        'passwordEncrypted',
        'passwordEncryptionMethod',
        'passwordUpdatedAt',
      ]);
    });

    it('lets a social-only user with an enrolled TOTP establish a password and achieve mfa', async () => {
      jest.clearAllMocks();
      const user: User = { ...socialOnlyUser, mfaVerifications: [mockUserTotpMfaVerification] };
      const { experienceInteraction, stepUpTenant, provider } = createSocialOnlyStepUp({
        user,
        authenticationContext: stepUpContext,
      });
      const { libraries, queries } = stepUpTenant;

      // The TOTP reaches `1fa` only and nothing pairs with it, so establishing a first factor is
      // what makes the class reachable.
      await expect(experienceInteraction.finishStepUpAtCreation()).resolves.toBeUndefined();
      await expect(experienceInteraction.getStepUpEligibility()).resolves.toMatchObject({
        availableMethods: [],
        establishableMethods: [],
        subjectProofConnectors: [{ type: 'social', connectorId: 'github-connector' }],
      });

      await proveSubjectWithSocial(experienceInteraction, stepUpTenant, user);
      await expect(experienceInteraction.getStepUpEligibility()).resolves.toMatchObject({
        establishableMethods: [MissingProfile.password],
        subjectProofConnectors: [],
      });

      experienceInteraction.profile.unsafeSet({
        passwordEncrypted: 'new-encrypted-password',
        passwordEncryptionMethod: UsersPasswordEncryptionMethod.Argon2i,
      });
      await expect(experienceInteraction.getStepUpEligibility()).resolves.toMatchObject({
        availableMethods: [VerificationType.TOTP],
        establishableMethods: [],
      });

      experienceInteraction.setVerificationRecord(
        new TotpVerification(libraries, queries, {
          id: 'totp-verification-id',
          type: VerificationType.TOTP,
          userId: user.id,
          verified: true,
        })
      );
      experienceInteraction.consumeForMfa(VerificationType.TOTP, 'totp-verification-id');
      await experienceInteraction.submitStepUp();

      expect(provider.interactionResult).toHaveBeenCalledWith(
        expect.anything(),
        expect.anything(),
        expect.objectContaining({
          login: {
            accountId: user.id,
            acr: LogtoAcr.Mfa,
            amr: [
              AuthenticationMethodReference.Federated,
              AuthenticationMethodReference.Password,
              AuthenticationMethodReference.Otp,
              AuthenticationMethodReference.Mfa,
            ],
          },
        })
      );
      // The established password is the only user write; the enrolled TOTP is left as it was.
      expect(stepUpTenant.queries.users.updateUserById).toHaveBeenCalledTimes(1);
      expect(
        Object.keys(
          jest.mocked(stepUpTenant.queries.users.updateUserById).mock.calls[0]?.[1] ?? {}
        ).toSorted()
      ).toEqual([
        'isPasswordExpired',
        'passwordEncrypted',
        'passwordEncryptionMethod',
        'passwordUpdatedAt',
      ]);
    });

    it('never offers establishing to a social-only user whose TOTP reaches 1fa', async () => {
      const user: User = { ...socialOnlyUser, mfaVerifications: [mockUserTotpMfaVerification] };
      const { experienceInteraction, stepUpTenant } = createSocialOnlyStepUp({ user });

      await expect(experienceInteraction.getStepUpEligibility()).resolves.toMatchObject({
        availableMethods: [VerificationType.TOTP],
        subjectProofConnectors: [],
      });

      await proveSubjectWithSocial(experienceInteraction, stepUpTenant, user);
      await expect(experienceInteraction.getStepUpEligibility()).resolves.toMatchObject({
        establishableMethods: [],
      });
    });

    /** A verified TOTP enrollment, bound to the step-up subject. */
    const bindNewTotp = async (
      experienceInteraction: InstanceType<typeof ExperienceInteraction>,
      stepUpTenant: MockTenant
    ) => {
      const { libraries, queries } = stepUpTenant;

      experienceInteraction.setVerificationRecord(
        new TotpVerification(libraries, queries, {
          id: 'totp-enroll-id',
          type: VerificationType.TOTP,
          userId: mockUser.id,
          secret: 'new-secret',
          verified: true,
        })
      );
      await experienceInteraction.mfa.addTotpByVerificationId('totp-enroll-id');
    };

    it('achieves mfa with a password and a newly enrolled TOTP, and persists only the factor', async () => {
      jest.clearAllMocks();
      const { experienceInteraction, stepUpTenant, provider } = createInteraction({
        details: { authenticationContext: stepUpContext },
        user: mockUser,
      });
      const { libraries, queries } = stepUpTenant;

      experienceInteraction.setVerificationRecord(
        new PasswordVerification(libraries, queries, {
          id: 'password-verification-id',
          type: VerificationType.Password,
          identifier: { type: AdditionalIdentifier.UserId, value: mockUser.id },
          verified: true,
        })
      );
      await experienceInteraction.identifyUser('password-verification-id');

      expect(experienceInteraction.hasFreshFirstFactor).toBe(true);
      await expect(experienceInteraction.getStepUpEligibility()).resolves.toMatchObject({
        enrollableFactors: [MfaFactor.TOTP],
      });

      await bindNewTotp(experienceInteraction, stepUpTenant);
      await experienceInteraction.submitStepUp();

      expect(provider.interactionResult).toHaveBeenCalledWith(
        expect.anything(),
        expect.anything(),
        expect.objectContaining({
          login: {
            accountId: mockUser.id,
            acr: LogtoAcr.Mfa,
            amr: [
              AuthenticationMethodReference.Password,
              AuthenticationMethodReference.Otp,
              AuthenticationMethodReference.Mfa,
            ],
          },
        })
      );

      const updateUserById = jest.mocked(stepUpTenant.queries.users.updateUserById);
      expect(updateUserById).toHaveBeenCalledTimes(1);
      const written = updateUserById.mock.calls[0]?.[1];
      expect(Object.keys(written ?? {}).toSorted()).toEqual(['logtoConfig', 'mfaVerifications']);
      expect(written?.mfaVerifications).toEqual([
        expect.objectContaining({ type: MfaFactor.TOTP, key: 'new-secret' }),
      ]);
    });

    it('does not count a factor enrolled without a fresh first factor', async () => {
      const created = createInteraction({
        details: { authenticationContext: firstFactorContext },
        user: mockUser,
      });
      const { stepUpTenant, stepUpCtx, provider } = created;
      // An interaction that carries the subject but proved nothing in it. Enrolling here is only
      // reachable by bypassing the route guard; the derivation still refuses to count it.
      const experienceInteraction = new ExperienceInteraction(stepUpCtx, stepUpTenant, {
        ...stepUpCtx.interactionDetails,
        result: { ...created.experienceInteraction.toJson(), userId: mockUser.id },
      } as unknown as Interaction);

      expect(experienceInteraction.hasFreshFirstFactor).toBe(false);
      await bindNewTotp(experienceInteraction, stepUpTenant);

      await expect(experienceInteraction.submitStepUp()).rejects.toMatchError(
        new RequestError({ code: 'session.step_up.acr_not_satisfied', status: 403 })
      );
      expect(provider.interactionResult).not.toHaveBeenCalled();
    });
  });

  describe('requested ACR as a sign-in completion requirement', () => {
    const passwordRecord = {
      id: 'password',
      type: VerificationType.Password,
      identifier: { type: SignInIdentifier.Username, value: mockUser.username },
      verified: true,
    };

    it('requires a fresh MFA verification for a requested mfa even with a trusted device or skipMfaOnSignIn', async () => {
      setDevFeaturesEnabled(true);
      const { experienceInteraction } = createSignInInteraction({
        user: {
          ...mockUserWithMfaVerifications,
          logtoConfig: { [userMfaDataKey]: { skipMfaOnSignIn: true } },
        },
        signInExperienceOverrides: {
          mfa: { policy: MfaPolicy.PromptAtSignInAndSignUp, factors: [MfaFactor.TOTP] },
        },
        interactionResult: {
          authenticationContext: { requestedAcrValues: [LogtoAcr.Mfa] },
          authenticationProofs: [passwordProof(AuthenticationProofRole.Identify)],
          verificationRecords: [passwordRecord],
        },
      });
      const tryVerifyMfa = jest
        .spyOn(experienceInteraction.trustedDevice, 'tryVerifyMfa')
        .mockResolvedValue(true);

      await expect(experienceInteraction.submit()).rejects.toMatchObject({
        code: 'session.mfa.require_mfa_verification',
        status: 403,
        data: { availableFactors: [MfaFactor.TOTP] },
      });
      // Both are fulfillment of the tenant's policy: a requested `mfa` ignores them and a
      // trusted device is never even consulted.
      expect(tryVerifyMfa).not.toHaveBeenCalled();
    });

    it('completes a requested mfa immediately on a user-verified passkey sign-in', async () => {
      setDevFeaturesEnabled(true);
      const { experienceInteraction, provider, signInUserQueries } = createSignInInteraction({
        user: mockUserWithMfaVerifications,
        signInExperienceOverrides: {
          mfa: { policy: MfaPolicy.NoPrompt, factors: [MfaFactor.TOTP] },
        },
        interactionResult: {
          authenticationContext: { requestedAcrValues: [LogtoAcr.Mfa] },
          authenticationProofs: [passkeyProof(AuthenticationProofRole.Identify)],
          verificationRecords: [
            {
              id: 'passkey',
              type: VerificationType.SignInPasskey,
              userId: mockUserWithMfaVerifications.id,
              verified: true,
            },
          ],
        },
      });

      await experienceInteraction.submit();

      // The passkey reached `mfa` on its own, so no second challenge is asked for.
      expect(provider.interactionResult).toHaveBeenCalledWith(
        expect.anything(),
        expect.anything(),
        expect.objectContaining({
          login: {
            accountId: mockUser.id,
            acr: LogtoAcr.Mfa,
            amr: [
              AuthenticationMethodReference.ProofOfPossession,
              AuthenticationMethodReference.UserPresence,
              AuthenticationMethodReference.Mfa,
            ],
          },
        })
      );
      expect(signInUserQueries.updateUserById).toHaveBeenCalledTimes(1);
    });

    const requestedMfaPursuitCases: Array<{
      name: string;
      user: User;
      logtoConfig: User['logtoConfig'];
      error: { code: string; status: number };
    }> = [
      {
        name: 'an enrolled factor the tenant would skip',
        user: mockUserWithMfaVerifications,
        logtoConfig: { [userMfaDataKey]: { skipMfaOnSignIn: true } },
        error: { code: 'session.mfa.require_mfa_verification', status: 403 },
      },
      {
        name: 'no enrolled factor but one the tenant lets the user enroll',
        user: mockUser,
        logtoConfig: {},
        error: { code: 'user.missing_mfa', status: 422 },
      },
    ];
    it.each(requestedMfaPursuitCases)(
      'keeps pursuing the first reachable mfa when the request also lists the class the password reached ($name)',
      async ({ user, logtoConfig, error }) => {
        setDevFeaturesEnabled(true);
        const { experienceInteraction, provider, signInUserQueries } = createSignInInteraction({
          user: { ...user, logtoConfig },
          signInExperienceOverrides: {
            mfa: { policy: MfaPolicy.NoPrompt, factors: [MfaFactor.TOTP] },
          },
          interactionResult: {
            authenticationContext: {
              requestedAcrValues: [LogtoAcr.Mfa, LogtoAcr.FirstFactor],
            },
            authenticationProofs: [passwordProof(AuthenticationProofRole.Identify)],
            verificationRecords: [passwordRecord],
          },
        });

        // `mfa` is listed first and is reachable — through an enrolled factor to verify, or a
        // factor the tenant lets the user enroll — so the password that reached `1fa` never ends
        // the pursuit at the weaker listed class.
        await expect(experienceInteraction.submit()).rejects.toMatchObject(error);
        expect(signInUserQueries.updateUserById).not.toHaveBeenCalled();
        expect(provider.interactionResult).not.toHaveBeenCalled();
      }
    );

    it('falls back to 1fa when the earlier requested mfa is unreachable', async () => {
      setDevFeaturesEnabled(true);
      const { experienceInteraction, provider, signInUserQueries } = createSignInInteraction({
        // The tenant configures no MFA factor: `mfa` cannot be reached even through enrollment,
        // so the request falls back to the next listed class the password already reached.
        signInExperienceOverrides: {
          mfa: { policy: MfaPolicy.NoPrompt, factors: [] },
        },
        interactionResult: {
          authenticationContext: {
            requestedAcrValues: [LogtoAcr.Mfa, LogtoAcr.FirstFactor],
          },
          authenticationProofs: [passwordProof(AuthenticationProofRole.Identify)],
          verificationRecords: [passwordRecord],
        },
      });

      await experienceInteraction.submit();

      expect(provider.interactionResult).toHaveBeenCalledWith(
        expect.anything(),
        expect.anything(),
        expect.objectContaining({
          login: {
            accountId: mockUser.id,
            acr: LogtoAcr.FirstFactor,
            amr: [AuthenticationMethodReference.Password],
          },
        })
      );
      // The sign-in side effects run exactly once, on the submission that passes.
      expect(signInUserQueries.updateUserById).toHaveBeenCalledTimes(1);
    });

    it('asks for a verifiable first factor on a social sign-in under a requested 1fa', async () => {
      setDevFeaturesEnabled(true);
      const { experienceInteraction, provider, signInUserQueries } = createSignInInteraction({
        // No password and no phone: the primary email code is the only method to verify.
        user: {
          ...mockUser,
          passwordEncrypted: null,
          passwordEncryptionMethod: null,
          primaryPhone: null,
          mfaVerifications: [],
        },
        signInExperienceOverrides: {
          mfa: { policy: MfaPolicy.NoPrompt, factors: [] },
        },
        connectors: [{ type: ConnectorType.Email }],
        interactionResult: {
          authenticationContext: { requestedAcrValues: [LogtoAcr.FirstFactor] },
          authenticationProofs: [federatedProof(AuthenticationProofRole.Identify)],
        },
      });

      await expect(experienceInteraction.submit()).rejects.toMatchObject({
        code: 'session.step_up.require_verification',
        status: 403,
        data: {
          selectedAcr: LogtoAcr.FirstFactor,
          availableMethods: [VerificationType.EmailVerificationCode],
          maskedIdentifiers: { email: '****@logto.io' },
        },
      });
      expect(signInUserQueries.updateUserById).not.toHaveBeenCalled();
      expect(provider.interactionResult).not.toHaveBeenCalled();
    });

    it('shares one MFA verification between the tenant policy and the request', async () => {
      setDevFeaturesEnabled(true);
      const { experienceInteraction, provider } = createSignInInteraction({
        user: mockUserWithMfaVerifications,
        signInExperienceOverrides: {
          mfa: { policy: MfaPolicy.Mandatory, factors: [MfaFactor.TOTP] },
        },
        interactionResult: {
          authenticationContext: { requestedAcrValues: [LogtoAcr.Mfa] },
          authenticationProofs: [
            passwordProof(AuthenticationProofRole.Identify),
            {
              id: 'totp',
              factor: AuthenticationFactor.Totp,
              class: AuthenticationFactorClass.Mfa,
              amr: [AuthenticationMethodReference.Otp],
              role: AuthenticationProofRole.Mfa,
            },
          ],
          verificationRecords: [
            passwordRecord,
            {
              id: 'totp',
              type: VerificationType.TOTP,
              userId: mockUserWithMfaVerifications.id,
              verified: true,
            },
          ],
        },
      });

      await experienceInteraction.submit();

      // The one TOTP verification satisfies the tenant's mandatory policy and the requested `mfa`
      // together: no second challenge, and the password + TOTP pair reaches `mfa`.
      expect(provider.interactionResult).toHaveBeenCalledWith(
        expect.anything(),
        expect.anything(),
        expect.objectContaining({
          login: {
            accountId: mockUser.id,
            acr: LogtoAcr.Mfa,
            amr: [
              AuthenticationMethodReference.Password,
              AuthenticationMethodReference.Otp,
              AuthenticationMethodReference.Mfa,
            ],
          },
        })
      );
    });

    it.each([
      { name: 'password sign-in with no MFA configured', social: false, acr: LogtoAcr.Mfa },
      {
        name: 'password sign-in with only a skippable passkey suggestion',
        social: false,
        acr: LogtoAcr.Mfa,
        passkeyEnabled: true,
      },
      {
        name: 'social sign-in with nothing establishable',
        social: true,
        acr: LogtoAcr.FirstFactor,
      },
    ])(
      'finishes an unreachable $name with an OIDC error and no user write',
      async ({ social, acr, passkeyEnabled = false }) => {
        setDevFeaturesEnabled(true);
        const { experienceInteraction, provider, signInUserQueries, signInContext, runAction } =
          createSignInInteraction({
            user: social
              ? { ...mockUser, passwordEncrypted: null, passwordEncryptionMethod: null }
              : mockUser,
            signInExperienceOverrides: {
              signIn: { methods: [] },
              mfa: { policy: MfaPolicy.NoPrompt, factors: [] },
              passkeySignIn: { enabled: passkeyEnabled },
            },
            interactionResult: {
              authenticationContext: { requestedAcrValues: [acr] },
              mfa: { passkeySkipped: true },
              authenticationProofs: [
                social
                  ? federatedProof(AuthenticationProofRole.Identify)
                  : passwordProof(AuthenticationProofRole.Identify),
              ],
              verificationRecords: social ? [] : [passwordRecord],
            },
          });

        await experienceInteraction.submit();

        expect(signInContext.body).toEqual({ redirectTo: 'redirectTo' });
        expect(provider.interactionResult).toHaveBeenCalledWith(
          expect.anything(),
          expect.anything(),
          expect.objectContaining({ error: 'unmet_authentication_requirements' })
        );
        expect(signInUserQueries.updateUserById).not.toHaveBeenCalled();
        expect(runAction).not.toHaveBeenCalled();
        expect(signInContext.appendDataHookContext).not.toHaveBeenCalled();
      }
    );

    it('treats a requested mfa as a no-skip mandatory policy', async () => {
      setDevFeaturesEnabled(true);
      const { experienceInteraction } = createSignInInteraction({
        signInExperienceOverrides: {
          mfa: { policy: MfaPolicy.PromptAtSignInAndSignUp, factors: [MfaFactor.TOTP] },
        },
        interactionResult: {
          authenticationContext: { requestedAcrValues: [LogtoAcr.Mfa] },
          authenticationProofs: [passwordProof(AuthenticationProofRole.Identify)],
          verificationRecords: [passwordRecord],
        },
      });
      const submission = experienceInteraction.submit();

      // No optional suggestion, and the requirement is never skippable.
      await expect(submission).rejects.toMatchObject({
        code: 'user.missing_mfa',
        status: 422,
        data: { availableFactors: [MfaFactor.TOTP] },
      });
      await expect(submission).rejects.not.toHaveProperty('data.skippable');
    });

    it.each([
      { name: 'social sign-in to 1fa', social: true, acr: LogtoAcr.FirstFactor },
      { name: 'social sign-in to mfa', social: true, acr: LogtoAcr.Mfa },
      { name: 'password sign-in to mfa', social: false, acr: LogtoAcr.Mfa },
    ])(
      'establishes and enrolls through the existing SignIn path: $name',
      async ({ social, acr }) => {
        setDevFeaturesEnabled(true);
        const { experienceInteraction, provider, signInTenant, signInUserQueries, runAction } =
          createSignInInteraction({
            user: social
              ? { ...mockUser, passwordEncrypted: null, passwordEncryptionMethod: null }
              : mockUser,
            signInExperienceOverrides: {
              mfa: {
                policy: MfaPolicy.Mandatory,
                factors: acr === LogtoAcr.Mfa ? [MfaFactor.TOTP, MfaFactor.BackupCode] : [],
              },
            },
            interactionResult: {
              authenticationContext: { requestedAcrValues: [acr] },
              authenticationProofs: [
                social
                  ? federatedProof(AuthenticationProofRole.Identify)
                  : passwordProof(AuthenticationProofRole.Identify),
              ],
              verificationRecords: social ? [] : [passwordRecord],
            },
          });

        if (social) {
          await expect(experienceInteraction.submit()).rejects.toMatchObject({
            code: 'user.missing_profile',
            status: 422,
            data: { missingProfile: [MissingProfile.password], isEstablishment: true },
          });
          await expect(experienceInteraction.toSanitizedJson()).resolves.toMatchObject({
            authenticationContext: { establishableMethods: [MissingProfile.password] },
          });
          expect(signInUserQueries.updateUserById).not.toHaveBeenCalled();
          expect(provider.interactionResult).not.toHaveBeenCalled();

          await experienceInteraction.profile.setPasswordDigestWithValidation(
            'New-password-for-sign-in!'
          );
        }

        if (acr === LogtoAcr.Mfa) {
          const submission = experienceInteraction.submit();
          await expect(submission).rejects.toMatchObject({
            code: 'user.missing_mfa',
            status: 422,
            data: { availableFactors: [MfaFactor.TOTP] },
          });
          await expect(submission).rejects.not.toHaveProperty('data.skippable');
          await expect(experienceInteraction.toSanitizedJson()).resolves.toMatchObject({
            authenticationContext: {
              establishableMethods: [],
              enrollableFactors: [MfaFactor.TOTP],
            },
          });

          experienceInteraction.setVerificationRecord(
            new TotpVerification(signInTenant.libraries, signInTenant.queries, {
              id: 'new-totp',
              type: VerificationType.TOTP,
              userId: mockUser.id,
              secret: 'new-totp-secret',
              verified: true,
            })
          );
          await experienceInteraction.mfa.addTotpByVerificationId('new-totp');

          // The new factor is enough for the ACR, but the tenant's backup-code rule still applies.
          await expect(experienceInteraction.submit()).rejects.toMatchObject({
            code: 'session.mfa.backup_code_required',
            status: 422,
          });
          experienceInteraction.setVerificationRecord(
            new BackupCodeVerification(signInTenant.libraries, signInTenant.queries, {
              id: 'new-backup-codes',
              type: VerificationType.BackupCode,
              userId: mockUser.id,
              backupCodes: ['backup-code'],
            })
          );
          await experienceInteraction.mfa.addBackupCodeByVerificationId('new-backup-codes');
        }

        expect(signInUserQueries.updateUserById).not.toHaveBeenCalled();
        expect(runAction).not.toHaveBeenCalled();
        expect(provider.interactionResult).not.toHaveBeenCalled();

        await experienceInteraction.submit();

        expect(provider.interactionResult).toHaveBeenCalledWith(
          expect.anything(),
          expect.anything(),
          expect.objectContaining({
            login: {
              accountId: mockUser.id,
              acr,
              amr: [
                ...(social ? [AuthenticationMethodReference.Federated] : []),
                AuthenticationMethodReference.Password,
                ...(acr === LogtoAcr.Mfa
                  ? [AuthenticationMethodReference.Otp, AuthenticationMethodReference.Mfa]
                  : []),
              ],
            },
          })
        );
        expect(signInUserQueries.updateUserById).toHaveBeenCalledTimes(1);
        expect(runAction).toHaveBeenCalledTimes(1);
        const written = jest.mocked(signInTenant.queries.users.updateUserById).mock.calls[0]?.[1];
        if (social) {
          expect(written?.passwordEncrypted).toEqual(expect.any(String));
          expect(written?.passwordEncryptionMethod).toBe(UsersPasswordEncryptionMethod.Argon2i);
        }
        if (acr === LogtoAcr.Mfa) {
          expect(written?.mfaVerifications).toEqual([
            expect.objectContaining({ type: MfaFactor.TOTP, key: 'new-totp-secret' }),
            expect.objectContaining({
              type: MfaFactor.BackupCode,
              codes: [{ code: 'backup-code' }],
            }),
          ]);
        }
      }
    );

    it('does not count an enrolled passkey as its own fresh first factor', async () => {
      setDevFeaturesEnabled(true);
      const { experienceInteraction, provider, signInUserQueries } = createSignInInteraction({
        interactionResult: {
          authenticationContext: { requestedAcrValues: [LogtoAcr.Mfa] },
          authenticationProofs: [
            federatedProof(AuthenticationProofRole.Identify),
            passkeyProof(AuthenticationProofRole.Bind),
          ],
        },
        signInExperienceOverrides: {
          mfa: { policy: MfaPolicy.Mandatory, factors: [MfaFactor.WebAuthn] },
        },
      });

      await expect(experienceInteraction.submit()).rejects.toMatchObject({
        code: 'session.step_up.require_verification',
        data: { availableMethods: [VerificationType.Password] },
      });
      expect(signInUserQueries.updateUserById).not.toHaveBeenCalled();
      expect(provider.interactionResult).not.toHaveBeenCalled();
    });

    it('keeps asking for a pairable factor after an MFA code of the same kind as the first factor', async () => {
      setDevFeaturesEnabled(true);
      const { experienceInteraction, provider } = createSignInInteraction({
        user: mockUserWithMfaVerifications,
        signInExperienceOverrides: {
          mfa: {
            policy: MfaPolicy.PromptAtSignInAndSignUp,
            factors: [MfaFactor.TOTP, MfaFactor.EmailVerificationCode],
          },
        },
        interactionResult: {
          authenticationContext: { requestedAcrValues: [LogtoAcr.Mfa] },
          // A one-time-token sign-in followed by an MFA email code: one factor, only `1fa`.
          authenticationProofs: [
            {
              id: 'one-time-token',
              factor: AuthenticationFactor.Email,
              class: AuthenticationFactorClass.FirstFactor,
              amr: [AuthenticationMethodReference.Otp],
              role: AuthenticationProofRole.Identify,
            },
            {
              id: 'mfa-email',
              factor: AuthenticationFactor.Email,
              class: AuthenticationFactorClass.Mfa,
              amr: [AuthenticationMethodReference.Otp],
              role: AuthenticationProofRole.Mfa,
            },
          ],
          verificationRecords: [
            {
              id: 'mfa-email',
              type: VerificationType.MfaEmailVerificationCode,
              identifier: { type: SignInIdentifier.Email, value: mockUser.primaryEmail },
              templateType: TemplateType.MfaVerification,
              verified: true,
            },
          ],
        },
      });

      await expect(experienceInteraction.submit()).rejects.toMatchObject({
        code: 'session.mfa.require_mfa_verification',
        status: 403,
        data: { availableFactors: [MfaFactor.TOTP] },
      });
      await expect(experienceInteraction.guardMfaBinding()).rejects.toMatchObject({
        code: 'session.mfa.require_mfa_verification',
        status: 403,
        data: { availableFactors: [MfaFactor.TOTP] },
      });
      expect(provider.interactionResult).not.toHaveBeenCalled();
    });

    it('asks to enroll a pairable factor when only the implicit email factor is linked', async () => {
      setDevFeaturesEnabled(true);
      const { experienceInteraction } = createSignInInteraction({
        signInExperienceOverrides: {
          mfa: {
            policy: MfaPolicy.PromptAtSignInAndSignUp,
            factors: [MfaFactor.TOTP, MfaFactor.EmailVerificationCode],
          },
        },
        interactionResult: {
          authenticationContext: { requestedAcrValues: [LogtoAcr.Mfa] },
          authenticationProofs: [
            {
              id: 'one-time-token',
              factor: AuthenticationFactor.Email,
              class: AuthenticationFactorClass.FirstFactor,
              amr: [AuthenticationMethodReference.Otp],
              role: AuthenticationProofRole.Identify,
            },
          ],
        },
      });
      const submission = experienceInteraction.submit();

      await expect(submission).rejects.toMatchObject({
        code: 'user.missing_mfa',
        status: 422,
        data: { availableFactors: [MfaFactor.TOTP] },
      });
      await expect(submission).rejects.not.toHaveProperty('data.skippable');
      // The email factor cannot pair with the email first factor, so there is nothing to verify:
      // enrolling the pairable TOTP is the way forward.
      await expect(experienceInteraction.guardMfaBinding()).resolves.toBeUndefined();
    });

    it('pursues the first reachable requested class', async () => {
      setDevFeaturesEnabled(true);
      const { experienceInteraction, provider } = createSignInInteraction({
        // A password but no configured MFA factor: `mfa` is out of reach even through enrollment.
        signInExperienceOverrides: {
          mfa: { policy: MfaPolicy.PromptAtSignInAndSignUp, factors: [] },
        },
        interactionResult: {
          authenticationContext: { requestedAcrValues: [LogtoAcr.Mfa, LogtoAcr.FirstFactor] },
          authenticationProofs: [federatedProof(AuthenticationProofRole.Identify)],
        },
      });

      // The listed `1fa` is pursued instead: the password is asked for, not a TOTP enrollment.
      await expect(experienceInteraction.submit()).rejects.toMatchObject({
        code: 'session.step_up.require_verification',
        status: 403,
        data: {
          selectedAcr: LogtoAcr.FirstFactor,
          availableMethods: [VerificationType.Password],
        },
      });
      // The server-driven UI state describes the same pursued class, so the landing page offers
      // the password instead of the methods of the unreachable first-listed `mfa`.
      await expect(experienceInteraction.toSanitizedJson()).resolves.toMatchObject({
        authenticationContext: {
          availableMethods: [VerificationType.Password],
        },
      });
      expect(provider.interactionResult).not.toHaveBeenCalled();
    });

    it('pairs the email MFA factor with a distinct first factor instead of dead-ending', async () => {
      setDevFeaturesEnabled(true);
      const emailCodeProof: AuthenticationProof = {
        id: 'email-code',
        factor: AuthenticationFactor.Email,
        class: AuthenticationFactorClass.FirstFactor,
        amr: [AuthenticationMethodReference.Otp],
        role: AuthenticationProofRole.Identify,
      };
      const mfaEmailCodeProof: AuthenticationProof = {
        id: 'mfa-email',
        factor: AuthenticationFactor.Email,
        class: AuthenticationFactorClass.Mfa,
        amr: [AuthenticationMethodReference.Otp],
        role: AuthenticationProofRole.Mfa,
      };
      const createEmailMfaInteraction = (
        authenticationProofs: AuthenticationProof[],
        verificationRecords: Array<Record<string, unknown>> = []
      ) =>
        createSignInInteraction({
          // The email code is a first factor and the email MFA factor is the same kind, so only the
          // password can complete the pair on this tenant.
          connectors: [{ type: ConnectorType.Email }],
          signInExperienceOverrides: {
            mfa: {
              policy: MfaPolicy.PromptAtSignInAndSignUp,
              factors: [MfaFactor.EmailVerificationCode],
            },
          },
          interactionResult: {
            authenticationContext: { requestedAcrValues: [LogtoAcr.Mfa, LogtoAcr.FirstFactor] },
            authenticationProofs,
            verificationRecords,
          },
        });

      // The proven first factor pairs with no MFA factor: the interaction asks for the password
      // instead of failing the submission with no prompt.
      await expect(
        createEmailMfaInteraction([emailCodeProof]).experienceInteraction.submit()
      ).rejects.toMatchObject({
        code: 'session.step_up.require_verification',
        status: 403,
        data: { selectedAcr: LogtoAcr.Mfa, availableMethods: [VerificationType.Password] },
      });

      // The password is a different kind from the email MFA factor, so the MFA gate asks for it.
      await expect(
        createEmailMfaInteraction([
          emailCodeProof,
          passwordProof(AuthenticationProofRole.Identify),
        ]).experienceInteraction.submit()
      ).rejects.toMatchObject({
        code: 'session.mfa.require_mfa_verification',
        status: 403,
        data: { availableFactors: [MfaFactor.EmailVerificationCode] },
      });

      // Answering it completes the pair and reaches `mfa`.
      const { experienceInteraction, provider } = createEmailMfaInteraction(
        [emailCodeProof, passwordProof(AuthenticationProofRole.Identify), mfaEmailCodeProof],
        [
          {
            id: 'mfa-email',
            type: VerificationType.MfaEmailVerificationCode,
            identifier: { type: SignInIdentifier.Email, value: mockUser.primaryEmail },
            templateType: TemplateType.MfaVerification,
            verified: true,
            userId: mockUser.id,
          },
        ]
      );

      await experienceInteraction.submit();

      expect(provider.interactionResult).toHaveBeenCalledWith(
        expect.anything(),
        expect.anything(),
        expect.objectContaining({
          login: {
            accountId: mockUser.id,
            acr: LogtoAcr.Mfa,
            amr: [
              AuthenticationMethodReference.Otp,
              AuthenticationMethodReference.Password,
              AuthenticationMethodReference.Mfa,
            ],
          },
        })
      );
    });

    it('ignores an MFA factor whose connector is unavailable when pairing', async () => {
      setDevFeaturesEnabled(true);
      const { experienceInteraction } = createSignInInteraction({
        // The phone MFA factor is enabled and the user has a phone, but no SMS connector is
        // configured: the only usable pair is the password plus the email MFA factor.
        connectors: [{ type: ConnectorType.Email }],
        signInExperienceOverrides: {
          mfa: {
            policy: MfaPolicy.PromptAtSignInAndSignUp,
            factors: [MfaFactor.EmailVerificationCode, MfaFactor.PhoneVerificationCode],
          },
        },
        interactionResult: {
          authenticationContext: { requestedAcrValues: [LogtoAcr.Mfa, LogtoAcr.FirstFactor] },
          authenticationProofs: [
            {
              id: 'email-code',
              factor: AuthenticationFactor.Email,
              class: AuthenticationFactorClass.FirstFactor,
              amr: [AuthenticationMethodReference.Otp],
              role: AuthenticationProofRole.Identify,
            },
          ],
        },
      });

      await expect(experienceInteraction.submit()).rejects.toMatchObject({
        code: 'session.step_up.require_verification',
        status: 403,
        data: { selectedAcr: LogtoAcr.Mfa, availableMethods: [VerificationType.Password] },
      });
    });

    it('offers TOTP enrollment instead of an undeliverable code and completes once bound', async () => {
      setDevFeaturesEnabled(true);
      const { experienceInteraction, signInTenant, provider } = createSignInInteraction({
        // The tenant enables the phone MFA factor and the user has a phone, but no SMS connector can
        // deliver its code. TOTP is not enrolled yet, so binding it is what reaches `mfa`.
        connectors: [],
        signInExperienceOverrides: {
          mfa: {
            policy: MfaPolicy.NoPrompt,
            factors: [MfaFactor.TOTP, MfaFactor.PhoneVerificationCode],
          },
        },
        interactionResult: {
          authenticationContext: { requestedAcrValues: [LogtoAcr.Mfa, LogtoAcr.FirstFactor] },
          authenticationProofs: [passwordProof(AuthenticationProofRole.Identify)],
        },
      });

      // The projection offers only the TOTP binding, so the gate must not ask for the undeliverable
      // phone code and leave the user with no way to complete the sign-in.
      await expect(experienceInteraction.toSanitizedJson()).resolves.toMatchObject({
        authenticationContext: { availableMethods: [], enrollableFactors: [MfaFactor.TOTP] },
      });
      await expect(experienceInteraction.submit()).rejects.toMatchObject({
        code: 'user.missing_mfa',
        status: 422,
        data: { availableFactors: [MfaFactor.TOTP] },
      });

      const { libraries, queries } = signInTenant;
      experienceInteraction.setVerificationRecord(
        new TotpVerification(libraries, queries, {
          id: 'totp-enroll-id',
          type: VerificationType.TOTP,
          userId: mockUser.id,
          secret: 'new-secret',
          verified: true,
        })
      );
      await experienceInteraction.mfa.addTotpByVerificationId('totp-enroll-id');

      // Binding the factor completes the requested class, and the tenant policy must not ask for the
      // phone code again: a factor bound in this interaction never counts as its verification, so
      // the gate would otherwise re-offer the one challenge the enrollment just replaced.
      await experienceInteraction.submit();

      expect(provider.interactionResult).toHaveBeenCalledWith(
        expect.anything(),
        expect.anything(),
        expect.objectContaining({
          login: {
            accountId: mockUser.id,
            acr: LogtoAcr.Mfa,
            amr: [
              AuthenticationMethodReference.Password,
              AuthenticationMethodReference.Otp,
              AuthenticationMethodReference.Mfa,
            ],
          },
        })
      );
    });

    it('enforces a requested ACR on registration only through what the flow can drive', async () => {
      setDevFeaturesEnabled(true);
      const createRegistration = (acrValues: LogtoAcr[], factors: MfaFactor[]) =>
        createSignInInteraction({
          interactionEvent: InteractionEvent.Register,
          connectors: [{ type: ConnectorType.Email }],
          signInExperienceOverrides: {
            mfa: { policy: MfaPolicy.PromptAtSignInAndSignUp, factors },
          },
          interactionResult: {
            authenticationContext: { requestedAcrValues: acrValues },
            authenticationProofs: [passwordProof(AuthenticationProofRole.Bind)],
          },
        });

      // A registration cannot challenge the implicit email factor as its own second factor, so
      // `mfa` is unreachable and the request falls back to the listed `1fa`.
      const fallback = createRegistration(
        [LogtoAcr.Mfa, LogtoAcr.FirstFactor],
        [MfaFactor.EmailVerificationCode]
      );
      await fallback.experienceInteraction.submit();
      expect(fallback.provider.interactionResult).toHaveBeenCalledWith(
        expect.anything(),
        expect.anything(),
        expect.objectContaining({
          login: {
            accountId: mockUser.id,
            acr: LogtoAcr.FirstFactor,
            amr: [AuthenticationMethodReference.Password],
          },
        })
      );

      // With no weaker class to fall back to, the interaction is finished with the OIDC error
      // before any side effect instead of failing the submission with 403.
      const unmet = createRegistration([LogtoAcr.Mfa], [MfaFactor.EmailVerificationCode]);
      await unmet.experienceInteraction.submit();
      expect(unmet.signInContext.body).toEqual({ redirectTo: 'redirectTo' });
      expect(unmet.provider.interactionResult).toHaveBeenCalledWith(
        expect.anything(),
        expect.anything(),
        expect.objectContaining({ error: 'unmet_authentication_requirements' })
      );
      expect(unmet.signInUserQueries.updateUserById).not.toHaveBeenCalled();
      expect(unmet.runAction).not.toHaveBeenCalled();
      expect(unmet.signInContext.appendDataHookContext).not.toHaveBeenCalled();
      expect(userLibraries.insertUser).not.toHaveBeenCalled();

      // TOTP is bound by the registration flow itself, so `mfa` stays reachable and is enforced.
      const enroll = createRegistration([LogtoAcr.Mfa], [MfaFactor.TOTP]);
      await expect(enroll.experienceInteraction.submit()).rejects.toMatchObject({
        code: 'user.missing_mfa',
        status: 422,
        data: { availableFactors: [MfaFactor.TOTP] },
      });
    });

    it('counts only the MFA binding a social registration drives', async () => {
      setDevFeaturesEnabled(true);
      const socialUser: User = {
        ...mockUser,
        username: null,
        usernameLower: null,
        primaryEmail: null,
        primaryEmailLower: null,
        primaryPhone: null,
        passwordEncrypted: null,
        passwordEncryptionMethod: null,
      };
      const createSocialRegistration = (acrValues: LogtoAcr[], factors: MfaFactor[]) =>
        createSignInInteraction({
          interactionEvent: InteractionEvent.Register,
          user: socialUser,
          signInExperienceOverrides: {
            signUp: { identifiers: [], password: false, verify: false },
            mfa: { policy: MfaPolicy.PromptAtSignInAndSignUp, factors },
          },
          interactionResult: {
            authenticationContext: { requestedAcrValues: acrValues },
            authenticationProofs: [federatedProof(AuthenticationProofRole.Identify)],
          },
        });

      // A first factor the registration never prompts for (an establishable password) does not
      // make `mfa` reachable: the listed `1fa` is pursued, and binding TOTP completes it.
      const totp = createSocialRegistration([LogtoAcr.Mfa, LogtoAcr.FirstFactor], [MfaFactor.TOTP]);
      await expect(totp.experienceInteraction.toSanitizedJson()).resolves.toMatchObject({
        authenticationContext: {
          establishableMethods: [],
          enrollableFactors: [MfaFactor.TOTP],
        },
      });
      totp.experienceInteraction.setVerificationRecord(
        new TotpVerification(totp.signInTenant.libraries, totp.signInTenant.queries, {
          id: 'new-totp',
          type: VerificationType.TOTP,
          userId: socialUser.id,
          secret: 'new-totp-secret',
          verified: true,
        })
      );
      await totp.experienceInteraction.mfa.addTotpByVerificationId('new-totp');
      await totp.experienceInteraction.submit();
      expect(totp.provider.interactionResult).toHaveBeenCalledWith(
        expect.anything(),
        expect.anything(),
        expect.objectContaining({
          login: {
            accountId: socialUser.id,
            acr: LogtoAcr.FirstFactor,
            amr: [AuthenticationMethodReference.Federated, AuthenticationMethodReference.Otp],
          },
        })
      );

      // WebAuthn is a `both`-class factor the registration binds directly, so it keeps `mfa`
      // reachable without a first factor: the flow asks for the binding instead of finishing unmet.
      const webAuthn = createSocialRegistration([LogtoAcr.Mfa], [MfaFactor.WebAuthn]);
      await expect(webAuthn.experienceInteraction.toSanitizedJson()).resolves.toMatchObject({
        authenticationContext: { enrollableFactors: [MfaFactor.WebAuthn] },
      });
      await expect(webAuthn.experienceInteraction.submit()).rejects.toMatchObject({
        code: 'user.missing_mfa',
        status: 422,
        data: { availableFactors: [MfaFactor.WebAuthn] },
      });
    });

    it('requires the binding a social registration needs to reach the class it pursues', async () => {
      setDevFeaturesEnabled(true);
      const socialUser: User = {
        ...mockUser,
        username: null,
        usernameLower: null,
        primaryEmail: null,
        primaryEmailLower: null,
        primaryPhone: null,
        passwordEncrypted: null,
        passwordEncryptionMethod: null,
      };
      const createSocialRegistration = (factors: MfaFactor[]) =>
        createSignInInteraction({
          interactionEvent: InteractionEvent.Register,
          user: socialUser,
          signInExperienceOverrides: {
            signUp: { identifiers: [], password: false, verify: false },
            mfa: { policy: MfaPolicy.NoPrompt, factors },
          },
          interactionResult: {
            authenticationContext: { requestedAcrValues: [LogtoAcr.Mfa, LogtoAcr.FirstFactor] },
            authenticationProofs: [federatedProof(AuthenticationProofRole.Identify)],
          },
        });
      const bindTotp = async (
        interaction: ReturnType<typeof createSocialRegistration>,
        id: string
      ) => {
        interaction.experienceInteraction.setVerificationRecord(
          new TotpVerification(
            interaction.signInTenant.libraries,
            interaction.signInTenant.queries,
            {
              id,
              type: VerificationType.TOTP,
              userId: socialUser.id,
              secret: `${id}-secret`,
              verified: true,
            }
          )
        );
        await interaction.experienceInteraction.mfa.addTotpByVerificationId(id);
      };

      // Only TOTP: `mfa` is unreachable, so the listed `1fa` is pursued, and the TOTP binding is
      // the only way to reach it. The binding is required non-skippably instead of the submission
      // falling through to the final assert.
      const totpOnly = createSocialRegistration([MfaFactor.TOTP]);
      const totpOnlySubmission = totpOnly.experienceInteraction.submit();
      await expect(totpOnlySubmission).rejects.toMatchObject({
        code: 'user.missing_mfa',
        status: 422,
        data: { availableFactors: [MfaFactor.TOTP] },
      });
      await expect(totpOnlySubmission).rejects.not.toHaveProperty('data.skippable');

      await bindTotp(totpOnly, 'totp-only');
      await totpOnly.experienceInteraction.submit();
      expect(totpOnly.provider.interactionResult).toHaveBeenCalledWith(
        expect.anything(),
        expect.anything(),
        expect.objectContaining({
          login: {
            accountId: socialUser.id,
            acr: LogtoAcr.FirstFactor,
            amr: [AuthenticationMethodReference.Federated, AuthenticationMethodReference.Otp],
          },
        })
      );

      // TOTP + WebAuthn: `mfa` is reachable through WebAuthn alone, so only WebAuthn is offered.
      const mixed = createSocialRegistration([MfaFactor.TOTP, MfaFactor.WebAuthn]);
      await expect(mixed.experienceInteraction.submit()).rejects.toMatchObject({
        code: 'user.missing_mfa',
        status: 422,
        data: { availableFactors: [MfaFactor.WebAuthn] },
      });

      // A client that binds TOTP anyway is asked for WebAuthn again, not rejected by the assert.
      await bindTotp(mixed, 'mixed-totp');
      await expect(mixed.experienceInteraction.submit()).rejects.toMatchObject({
        code: 'user.missing_mfa',
        status: 422,
        data: { availableFactors: [MfaFactor.WebAuthn] },
      });

      // Binding WebAuthn reaches `mfa` on its own and completes the registration.
      mixed.experienceInteraction.setVerificationRecord(
        new WebAuthnVerification(mixed.signInTenant.libraries, mixed.signInTenant.queries, {
          id: 'new-webauthn',
          type: VerificationType.WebAuthn,
          userId: socialUser.id,
          verified: true,
          registrationInfo: {
            type: MfaFactor.WebAuthn,
            rpId: 'logto.dev',
            credentialId: 'credential-id',
            publicKey: 'public-key',
            transports: [],
            counter: 0,
            agent: 'test',
          },
        })
      );
      await mixed.experienceInteraction.mfa.addWebAuthnByVerificationId('new-webauthn');
      await mixed.experienceInteraction.submit();
      expect(mixed.provider.interactionResult).toHaveBeenCalledWith(
        expect.anything(),
        expect.anything(),
        expect.objectContaining({
          login: {
            accountId: socialUser.id,
            acr: LogtoAcr.Mfa,
            amr: [
              AuthenticationMethodReference.Federated,
              AuthenticationMethodReference.Otp,
              AuthenticationMethodReference.ProofOfPossession,
              AuthenticationMethodReference.UserPresence,
              AuthenticationMethodReference.Mfa,
            ],
          },
        })
      );
    });

    it('asks for the first factor before the MFA factor on a social sign-in', async () => {
      setDevFeaturesEnabled(true);
      const { experienceInteraction } = createSignInInteraction({
        user: mockUserWithMfaVerifications,
        signInExperienceOverrides: {
          mfa: { policy: MfaPolicy.Mandatory, factors: [MfaFactor.TOTP] },
        },
        interactionResult: {
          authenticationContext: { requestedAcrValues: [LogtoAcr.Mfa] },
          authenticationProofs: [federatedProof(AuthenticationProofRole.Identify)],
        },
      });

      await expect(experienceInteraction.submit()).rejects.toMatchObject({
        code: 'session.step_up.require_verification',
        status: 403,
        data: { selectedAcr: LogtoAcr.Mfa, availableMethods: [VerificationType.Password] },
      });
    });

    it('requires an existing factor before enrolling with a requested mfa and no first factor', async () => {
      setDevFeaturesEnabled(true);
      const { experienceInteraction } = createSignInInteraction({
        user: mockUserWithMfaVerifications,
        signInExperienceOverrides: {
          mfa: { policy: MfaPolicy.PromptAtSignInAndSignUp, factors: [MfaFactor.TOTP] },
        },
        interactionResult: {
          authenticationContext: { requestedAcrValues: [LogtoAcr.Mfa] },
          // A social sign-in proves no first factor, so no factor can pair with `mfa` yet; the
          // existing TOTP must still be verified before another factor may be enrolled.
          authenticationProofs: [federatedProof(AuthenticationProofRole.Identify)],
        },
      });

      await expect(experienceInteraction.guardMfaBinding()).rejects.toMatchObject({
        code: 'session.mfa.require_mfa_verification',
        status: 403,
        data: { availableFactors: [MfaFactor.TOTP] },
      });
    });

    it('keeps enrollment open for backup codes after the requested mfa enrollment', async () => {
      setDevFeaturesEnabled(true);
      const user = {
        ...mockUser,
        logtoConfig: { [userMfaDataKey]: { skipMfaOnSignIn: true } },
        mfaVerifications: [],
      };
      const { experienceInteraction } = createSignInInteraction({
        user,
        signInExperienceOverrides: {
          mfa: {
            policy: MfaPolicy.PromptAtSignInAndSignUp,
            factors: [MfaFactor.EmailVerificationCode, MfaFactor.TOTP, MfaFactor.BackupCode],
          },
        },
        interactionResult: {
          authenticationContext: { requestedAcrValues: [LogtoAcr.Mfa] },
          // An email first factor and the TOTP enrolled as the way forward for the requested `mfa`.
          authenticationProofs: [
            {
              id: 'one-time-token',
              factor: AuthenticationFactor.Email,
              class: AuthenticationFactorClass.FirstFactor,
              amr: [AuthenticationMethodReference.Otp],
              role: AuthenticationProofRole.Identify,
            },
            {
              id: 'new-totp',
              factor: AuthenticationFactor.Totp,
              class: AuthenticationFactorClass.Mfa,
              amr: [AuthenticationMethodReference.Otp],
              role: AuthenticationProofRole.Bind,
            },
          ],
          verificationRecords: [
            {
              id: 'new-totp',
              type: VerificationType.TOTP,
              userId: user.id,
              secret: 'new-totp-secret',
              verified: true,
            },
          ],
        },
      });

      // The enrollment keeps the rest of the onboarding open, and the configured backup-code
      // requirement is not silently skipped.
      await expect(experienceInteraction.guardMfaBinding()).resolves.toBeUndefined();
      await expect(experienceInteraction.submit()).rejects.toMatchObject({
        code: 'session.mfa.backup_code_required',
        status: 422,
      });
    });

    it('offers to establish the missing first factor of an mfa pair', async () => {
      setDevFeaturesEnabled(true);
      const { experienceInteraction, provider } = createSignInInteraction({
        // An enrolled TOTP but no password: the TOTP fills the `mfa` role only, so a first factor is
        // the missing half of the pair and establishing it is what reaches the class.
        user: {
          ...mockUserWithMfaVerifications,
          passwordEncrypted: null,
          passwordEncryptionMethod: null,
        },
        signInExperienceOverrides: {
          mfa: { policy: MfaPolicy.PromptAtSignInAndSignUp, factors: [MfaFactor.TOTP] },
        },
        interactionResult: {
          authenticationContext: { requestedAcrValues: [LogtoAcr.Mfa] },
          // A social sign-in followed by a verified TOTP: only `1fa`.
          authenticationProofs: [
            federatedProof(AuthenticationProofRole.Identify),
            {
              id: 'totp',
              factor: AuthenticationFactor.Totp,
              class: AuthenticationFactorClass.Mfa,
              amr: [AuthenticationMethodReference.Otp],
              role: AuthenticationProofRole.Mfa,
            },
          ],
        },
      });

      // Another TOTP challenge cannot help, and verifying an existing method is not an alternative
      // to establishing the first factor the pair is missing.
      await expect(experienceInteraction.submit()).rejects.toMatchObject({
        code: 'user.missing_profile',
        status: 422,
        data: { missingProfile: [MissingProfile.password], isEstablishment: true },
      });
      expect(provider.interactionResult).not.toHaveBeenCalled();
    });

    it('keeps the tenant MFA requirement skippable when nothing requested mfa', async () => {
      setDevFeaturesEnabled(true);
      const { experienceInteraction } = createSignInInteraction({
        user: { ...mockUser, logtoConfig: { [userMfaDataKey]: { enabled: true } } },
        signInExperienceOverrides: {
          mfa: { policy: MfaPolicy.PromptAtSignInAndSignUp, factors: [MfaFactor.TOTP] },
        },
        interactionResult: {
          authenticationContext: { requestedAcrValues: [LogtoAcr.FirstFactor] },
          authenticationProofs: [passwordProof(AuthenticationProofRole.Identify)],
          verificationRecords: [passwordRecord],
        },
      });

      await expect(experienceInteraction.submit()).rejects.toMatchObject({
        code: 'user.missing_mfa',
        status: 422,
        data: { availableFactors: [MfaFactor.TOTP], skippable: true },
      });
    });
  });

  describe('social connector MFA exemption', () => {
    const createSocialInteraction = ({
      interactionEvent = InteractionEvent.SignIn,
      user = mockUserWithMfaVerifications,
      skipMfa = true,
      social = true,
      linked = true,
      organizationRequiresMfa = false,
      organizationRequiredMfaPolicy,
    }: {
      interactionEvent?: InteractionEvent;
      user?: User;
      skipMfa?: boolean;
      social?: boolean;
      linked?: boolean;
      organizationRequiresMfa?: boolean;
      organizationRequiredMfaPolicy?: OrganizationRequiredMfaPolicy;
    } = {}) => {
      const connector = mockSocialConnectors[0]!;
      const role =
        interactionEvent === InteractionEvent.Register
          ? AuthenticationProofRole.Create
          : AuthenticationProofRole.Identify;
      const interaction = createSignInInteraction({
        interactionEvent,
        user: {
          ...user,
          identities: linked
            ? { [connector.metadata.target]: { userId: 'social-user', details: {} } }
            : {},
        },
        signInExperienceOverrides: {
          mfa: {
            policy: MfaPolicy.Mandatory,
            factors: [MfaFactor.TOTP],
            ...conditional(organizationRequiredMfaPolicy && { organizationRequiredMfaPolicy }),
          },
        },
        interactionResult: {
          authenticationProofs: [social ? federatedProof(role) : passwordProof(role)],
          verificationRecords: [
            {
              id: 'social',
              type: VerificationType.Social,
              connectorId: connector.dbEntry.id,
              socialUserInfo: { id: 'social-user' },
            },
          ],
        },
      });
      jest.spyOn(interaction.signInTenant.libraries.socials, 'getConnector').mockResolvedValue({
        ...connector,
        dbEntry: { ...connector.dbEntry, skipMfa },
      });
      if (organizationRequiresMfa) {
        jest
          .spyOn(
            interaction.signInTenant.queries.organizations.relations.users,
            'getOrganizationsByUserId'
          )
          .mockResolvedValue([{ isMfaRequired: true }] as OrganizationWithRoles[]);
      }
      return interaction;
    };

    it.each([
      { event: InteractionEvent.SignIn, user: mockUserWithMfaVerifications },
      { event: InteractionEvent.SignIn, user: mockUser },
      { event: InteractionEvent.Register, user: mockUser },
    ])('skips tenant MFA without raising the $event assurance level', async ({ event, user }) => {
      const { experienceInteraction, provider } = createSocialInteraction({
        interactionEvent: event,
        user,
      });

      if (user.mfaVerifications.length > 0) {
        await expect(experienceInteraction.canBindMfa()).resolves.toBe(false);
      }
      await experienceInteraction.submit();
      expect(provider.interactionResult).toHaveBeenCalledWith(
        expect.anything(),
        expect.anything(),
        expect.objectContaining({ login: { accountId: user.id, amr: ['fed'] } })
      );
    });

    it.each([
      { name: 'connector opted out', skipMfa: false },
      { name: 'password sign-in with an unused social record', social: false },
      { name: 'pending account linking', linked: false },
    ])('requires MFA with $name', async (options) => {
      const { experienceInteraction } = createSocialInteraction(options);
      await expect(experienceInteraction.submit()).rejects.toMatchObject({
        code: 'session.mfa.require_mfa_verification',
      });
    });

    it('keeps mandatory enrollment on registration when the connector does not opt in', async () => {
      const { experienceInteraction } = createSocialInteraction({
        interactionEvent: InteractionEvent.Register,
        user: mockUser,
        skipMfa: false,
      });
      await expect(experienceInteraction.submit()).rejects.toMatchObject({
        code: 'user.missing_mfa',
      });
    });

    it.each([
      {
        name: 'sign-in verification when user has MFA',
        interactionEvent: InteractionEvent.SignIn,
        user: mockUserWithMfaVerifications,
        expectedCode: 'session.mfa.require_mfa_verification',
      },
      {
        name: 'sign-in enrollment when user lacks MFA',
        interactionEvent: InteractionEvent.SignIn,
        user: mockUser,
        expectedCode: 'user.missing_mfa',
      },
      {
        name: 'registration enrollment when user lacks MFA',
        interactionEvent: InteractionEvent.Register,
        user: mockUser,
        expectedCode: 'user.missing_mfa',
      },
    ])(
      'keeps organization MFA requirement under mandatory tenant policy for $name',
      async ({ interactionEvent, user, expectedCode }) => {
        const { experienceInteraction } = createSocialInteraction({
          interactionEvent,
          user,
          organizationRequiresMfa: true,
        });
        await expect(experienceInteraction.submit()).rejects.toMatchObject({
          code: expectedCode,
        });
      }
    );
  });

  describe('enterprise SSO connector MFA bypass', () => {
    const { SignIn, Register } = InteractionEvent;
    const usedConnectorId = ssoRecord.connectorId;
    const otherConnectorId = 'other-connector';

    const stagedIdentity = {
      identityId: ssoRecord.enterpriseSsoUserInfo.id,
      issuer: ssoRecord.issuer,
      ssoConnectorId: otherConnectorId,
      detail: {},
    };

    const createSsoInteraction = ({
      interactionEvent = SignIn,
      user = mockUserWithMfaVerifications,
      policy = MfaPolicy.Mandatory,
      factors = [MfaFactor.TOTP],
      bypassMfaByConnectorId = { [usedConnectorId]: true },
      linkedConnectorId = usedConnectorId,
      organizationRequiresMfa = false,
      signInExperienceOverrides,
      interactionResult,
    }: {
      interactionEvent?: InteractionEvent;
      user?: User;
      policy?: MfaPolicy;
      factors?: MfaFactor[];
      bypassMfaByConnectorId?: Record<string, boolean>;
      /** The connector the SSO identity of the user is linked through, empty when not linked. */
      linkedConnectorId?: string;
      organizationRequiresMfa?: boolean;
      signInExperienceOverrides?: Partial<SignInExperience>;
      interactionResult?: Record<string, unknown>;
    } = {}) => {
      const interaction = createSignInInteraction({
        interactionEvent,
        user,
        signInExperienceOverrides: {
          mfa: {
            policy,
            factors,
            organizationRequiredMfaPolicy: OrganizationRequiredMfaPolicy.Mandatory,
          },
          ...signInExperienceOverrides,
        },
        interactionResult: {
          authenticationProofs: [
            {
              ...federatedProof(
                interactionEvent === Register
                  ? AuthenticationProofRole.Create
                  : AuthenticationProofRole.Identify
              ),
              id: ssoRecord.id,
            },
          ],
          verificationRecords: [ssoRecord],
          ...interactionResult,
        },
      });
      const { libraries, queries } = interaction.signInTenant;
      jest.spyOn(libraries.ssoConnectors, 'getSsoConnectorById').mockImplementation(async (id) => {
        const bypassMfa = bypassMfaByConnectorId[id];

        if (bypassMfa === undefined) {
          throw new RequestError({ code: 'connector.not_found', status: 404 });
        }

        return { ...wellConfiguredSsoConnector, id, bypassMfa };
      });
      jest.spyOn(queries.userSsoIdentities, 'findUserSsoIdentityBySsoIdentityId').mockResolvedValue(
        linkedConnectorId
          ? {
              ...stagedIdentity,
              id: 'user-sso-identity-id',
              tenantId: 'default',
              userId: user.id,
              ssoConnectorId: linkedConnectorId,
              createdAt: 0,
              updatedAt: 0,
            }
          : null
      );
      jest
        .spyOn(queries.organizations.relations.users, 'getOrganizationsByUserId')
        .mockResolvedValue([{ isMfaRequired: organizationRequiresMfa }] as OrganizationWithRoles[]);

      return interaction;
    };

    describe.each(Object.values(MfaPolicy))('bypass on, %s policy', (policy) => {
      it.each([
        { event: SignIn, name: 'with', user: mockUserWithMfaVerifications },
        { event: SignIn, name: 'without', user: mockUser },
        { event: Register, name: 'without', user: mockUser },
      ])('completes $event $name a factor and without an MFA step', async ({ event, user }) => {
        const { experienceInteraction, provider } = createSsoInteraction({
          interactionEvent: event,
          user,
          policy,
          organizationRequiresMfa: true,
        });

        await expect(experienceInteraction.canBindMfa()).resolves.toBe(true);
        await experienceInteraction.submit();
        expect(provider.interactionResult).toHaveBeenCalledWith(
          expect.anything(),
          expect.anything(),
          expect.objectContaining({ login: { accountId: user.id, amr: ['fed'] } })
        );
      });
    });

    it.each([
      {
        event: SignIn,
        acr: LogtoAcr.FirstFactor,
        user: mockUserWithMfaVerifications,
        code: 'session.step_up.require_verification',
      },
      {
        event: SignIn,
        acr: LogtoAcr.Mfa,
        user: mockUserWithMfaVerifications,
        code: 'session.step_up.require_verification',
      },
      { event: Register, acr: LogtoAcr.FirstFactor, user: mockUser, code: 'user.missing_mfa' },
    ])(
      'bypass on: answers a requested $acr on $event with $code',
      async ({ event, acr, user, code }) => {
        const { experienceInteraction } = createSsoInteraction({
          interactionEvent: event,
          user,
          interactionResult: { authenticationContext: { requestedAcrValues: [acr] } },
        });

        await expect(experienceInteraction.submit()).rejects.toMatchObject({ code });
      }
    );

    it('bypass on: challenges for a requested mfa after a password proved the first factor', async () => {
      const { experienceInteraction } = createSsoInteraction({
        interactionResult: {
          authenticationContext: { requestedAcrValues: [LogtoAcr.Mfa] },
          authenticationProofs: [
            { ...federatedProof(AuthenticationProofRole.Identify), id: ssoRecord.id },
            passwordProof(AuthenticationProofRole.Identify),
          ],
        },
      });

      await expect(experienceInteraction.submit()).rejects.toMatchObject({
        code: 'session.mfa.require_mfa_verification',
      });
    });

    describe.each([SignIn, Register])('bypass off, %s', (interactionEvent) => {
      const bypassMfaByConnectorId = { [usedConnectorId]: false };

      it.each([
        { name: 'a mandatory policy', policy: MfaPolicy.Mandatory, code: 'user.missing_mfa' },
        {
          name: 'an organization requirement',
          policy: MfaPolicy.NoPrompt,
          organizationRequiresMfa: true,
          code: 'user.missing_mfa',
        },
        {
          name: 'an optional policy',
          policy: MfaPolicy.PromptAtSignInAndSignUp,
          code: 'user.suggest_mfa',
        },
      ])('answers $name with $code', async ({ policy, organizationRequiresMfa = false, code }) => {
        const { experienceInteraction, provider, signInUserQueries } = createSsoInteraction({
          interactionEvent,
          user: mockUser,
          policy,
          organizationRequiresMfa,
          bypassMfaByConnectorId,
        });

        await expect(experienceInteraction.submit()).rejects.toMatchObject({ code });
        expect(signInUserQueries.updateUserById).not.toHaveBeenCalled();
        expect(provider.interactionResult).not.toHaveBeenCalled();
      });

      it('completes without MFA factors, a mandatory profile or a passkey prompt', async () => {
        const { experienceInteraction, provider } = createSsoInteraction({
          interactionEvent,
          user: { ...mockUser, username: null },
          factors: [],
          bypassMfaByConnectorId,
          signInExperienceOverrides: {
            signUp: { identifiers: [SignInIdentifier.Username], password: false, verify: false },
            passkeySignIn: { enabled: true, showPasskeyButton: true, allowAutofill: true },
          },
        });

        await experienceInteraction.submit();
        expect(provider.interactionResult).toHaveBeenCalled();
      });
    });

    it.each([
      { name: 'linked', linkedConnectorId: otherConnectorId },
      {
        name: 'being linked',
        linkedConnectorId: '',
        interactionResult: { profile: { enterpriseSsoIdentity: stagedIdentity } },
      },
    ])(
      'applies the bypass of the connector the identity is $name through',
      async ({ name: _, ...options }) => {
        const createInteraction = (user: User, bypassMfa: boolean) =>
          createSsoInteraction({
            ...options,
            user,
            bypassMfaByConnectorId: { [usedConnectorId]: true, [otherConnectorId]: bypassMfa },
          }).experienceInteraction;

        const enrolled = createInteraction(mockUserWithMfaVerifications, false);
        await expect(enrolled.submit()).rejects.toMatchObject({
          code: 'session.mfa.require_mfa_verification',
        });
        await expect(enrolled.canBindMfa()).resolves.toBe(false);

        await expect(createInteraction(mockUser, false).submit()).rejects.toMatchObject({
          code: 'user.missing_mfa',
        });

        const exempt = createInteraction(mockUserWithMfaVerifications, true);
        await expect(exempt.guardMfaVerificationStatus()).resolves.toBe(
          MfaVerificationReason.SsoExempt
        );
      }
    );

    it.each([SignIn, Register])(
      'writes nothing on %s when a connector cannot be loaded',
      async (interactionEvent) => {
        const { experienceInteraction, provider, signInUserQueries } = createSsoInteraction({
          interactionEvent,
          bypassMfaByConnectorId: {},
        });

        await expect(experienceInteraction.submit()).rejects.toMatchObject({
          code: 'connector.not_found',
        });
        expect(signInUserQueries.updateUserById).not.toHaveBeenCalled();
        expect(provider.interactionResult).not.toHaveBeenCalled();
      }
    );
  });

  describe('completion guards with unconsumed verification records', () => {
    it('does not let an unconsumed verified social record skip the mandatory profile', async () => {
      const { experienceInteraction, signInTenant, provider } = createSignInInteraction({
        user: { ...mockUser, username: null },
        signInExperienceOverrides: {
          signUp: { identifiers: [SignInIdentifier.Username], password: false, verify: false },
          socialSignIn: { skipRequiredIdentifiers: true },
        },
        interactionResult: { userId: undefined },
      });
      const victimPassword = new PasswordVerification(
        signInTenant.libraries,
        signInTenant.queries,
        {
          id: 'victim-password',
          type: VerificationType.Password,
          identifier: {
            type: AdditionalIdentifier.UserId,
            value: mockUser.id,
          },
          verified: true,
        }
      );

      // The attacker's own social record is verified and left unconsumed, then the victim is
      // identified by password.
      experienceInteraction.setVerificationRecord(
        new SocialVerification(libraries, queries, {
          id: 'social-verification-id',
          type: VerificationType.Social,
          connectorId: 'github-connector',
          socialUserInfo: { id: 'social-user-id' },
        })
      );
      experienceInteraction.setVerificationRecord(victimPassword);
      await experienceInteraction.identifyUser(victimPassword.id);

      await expect(experienceInteraction.submit()).rejects.toMatchObject({
        code: 'user.missing_profile',
        status: 422,
      });
      expect(provider.interactionResult).not.toHaveBeenCalled();
    });

    it('does not let an unconsumed verified SSO record skip the passkey suggestion', async () => {
      const { experienceInteraction, provider } = createSignInInteraction({
        signInExperienceOverrides: {
          passkeySignIn: { enabled: true, showPasskeyButton: true, allowAutofill: true },
          mfa: { policy: MfaPolicy.NoPrompt, factors: [] },
        },
        interactionResult: {
          authenticationProofs: [passwordProof(AuthenticationProofRole.Identify)],
          verificationRecords: [ssoRecord],
        },
      });

      await expect(experienceInteraction.submit()).rejects.toMatchObject({
        code: 'user.passkey_preferred',
        status: 422,
      });
      expect(provider.interactionResult).not.toHaveBeenCalled();
    });

    it('does not let an unconsumed verified SSO record skip the mandatory MFA enrollment', async () => {
      jest.mocked(userLibraries.insertUser).mockResolvedValueOnce([
        {
          ...mockUser,
          id: 'uid',
          primaryEmail: mockEmail,
          mfaVerifications: [],
          logtoConfig: { mfa: { enabled: false } },
        },
      ]);
      const { experienceInteraction, signInUserQueries } = createSignInInteraction({
        interactionEvent: InteractionEvent.Register,
        signInExperienceOverrides: {
          signUp: { identifiers: [SignInIdentifier.Email], password: false, verify: true },
          mfa: { policy: MfaPolicy.Mandatory, factors: [MfaFactor.TOTP] },
        },
        interactionResult: { userId: undefined, verificationRecords: [ssoRecord] },
      });
      experienceInteraction.setVerificationRecord(emailVerificationRecord);
      await experienceInteraction.createUser(emailVerificationRecord.id);

      await expect(experienceInteraction.submit()).rejects.toMatchObject({
        code: 'user.missing_mfa',
        status: 422,
        data: { availableFactors: [MfaFactor.TOTP] },
      });
      expect(signInUserQueries.updateUserById).not.toHaveBeenCalled();
    });
  });

  describe('enterprise SSO email outside the connector domains', () => {
    it('neither links nor registers an account with the email', async () => {
      jest.clearAllMocks();
      const { experienceInteraction, signInTenant, signInUserQueries } = createSignInInteraction({
        interactionResult: {
          userId: undefined,
          verificationRecords: [
            {
              id: 'sso-verification-id',
              type: VerificationType.EnterpriseSso,
              connectorId: wellConfiguredSsoConnector.id,
              enterpriseSsoUserInfo: { id: 'sso-user-id', email: mockUser.primaryEmail },
              issuer: 'issuer',
            },
          ],
        },
      });
      jest
        .spyOn(signInTenant.libraries.ssoConnectors, 'getSsoConnectorById')
        .mockResolvedValue({ ...wellConfiguredSsoConnector, domains: ['other.com'] });

      await expect(experienceInteraction.identifyUser('sso-verification-id')).rejects.toMatchError(
        new RequestError({ code: 'user.sso_identity_not_exist', status: 404 })
      );
      expect(signInUserQueries.findUserByEmail).not.toHaveBeenCalled();

      jest.mocked(signInUserQueries.hasUserWithEmail).mockResolvedValueOnce(true);
      await experienceInteraction.setInteractionEvent(InteractionEvent.Register);

      await expect(experienceInteraction.createUser('sso-verification-id')).rejects.toMatchError(
        new RequestError({ code: 'user.email_already_in_use', status: 422 })
      );
      expect(signInUserQueries.hasUserWithEmail).toHaveBeenCalledWith(mockUser.primaryEmail);
      expect(userLibraries.insertUser).not.toHaveBeenCalled();
    });
  });

  describe('guardMfaVerificationStatus', () => {
    it.each([
      { organizationRequiresMfa: true, skipMfaOnSignIn: false, required: false, expected: true },
      { organizationRequiresMfa: true, skipMfaOnSignIn: true, required: false, expected: true },
      { organizationRequiresMfa: false, skipMfaOnSignIn: false, required: false, expected: false },
      { organizationRequiresMfa: false, skipMfaOnSignIn: true, required: true, expected: true },
    ])(
      'email MFA: organization=$organizationRequiresMfa, skip=$skipMfaOnSignIn, user requirement=$required',
      async ({ organizationRequiresMfa, skipMfaOnSignIn, required, expected }) => {
        const { experienceInteraction, signInTenant, signInUserQueries } = createSignInInteraction({
          user: {
            ...mockUserWithMfaVerifications,
            primaryEmail: 'user@example.com',
            mfaVerifications: [],
            logtoConfig: { mfa: { enabled: false, skipMfaOnSignIn, required } },
          },
          signInExperienceOverrides: {
            mfa: {
              policy: MfaPolicy.NoPrompt,
              factors: [MfaFactor.EmailVerificationCode],
              organizationRequiredMfaPolicy: OrganizationRequiredMfaPolicy.Mandatory,
            },
          },
        });
        jest
          .spyOn(signInTenant.queries.organizations.relations.users, 'getOrganizationsByUserId')
          .mockResolvedValue([
            { isMfaRequired: organizationRequiresMfa },
          ] as OrganizationWithRoles[]);

        // The existing email fulfills enrollment, but has not verified this sign-in.
        await expect(experienceInteraction.mfa.assertMfaFulfilled()).resolves.toBeUndefined();
        await (expected
          ? expect(experienceInteraction.guardMfaVerificationStatus()).rejects.toMatchObject({
              code: 'session.mfa.require_mfa_verification',
              status: 403,
              data: { availableFactors: [MfaFactor.EmailVerificationCode] },
            })
          : expect(experienceInteraction.guardMfaVerificationStatus()).resolves.not.toThrow());
        expect(signInUserQueries.updateUserById).not.toHaveBeenCalled();
      }
    );

    it('skips MFA verification check when sign-in passkey is already verified', async () => {
      const { libraries, queries } = tenant;
      const interactionDetails = {
        result: {
          interactionEvent: InteractionEvent.SignIn,
          userId: mockUserWithMfaVerifications.id,
          authenticationProofs: [
            {
              ...passkeyProof(AuthenticationProofRole.Identify),
              id: 'mock-sign-in-passkey-verification-id',
            },
          ],
        },
      } as unknown as Interaction;
      const experienceInteraction = new ExperienceInteraction(ctx, tenant, interactionDetails);

      experienceInteraction.setVerificationRecord(
        new SignInPasskeyVerification(libraries, queries, {
          id: 'mock-sign-in-passkey-verification-id',
          type: VerificationType.SignInPasskey,
          verified: true,
          userId: mockUserWithMfaVerifications.id,
        })
      );

      await expect(experienceInteraction.guardMfaVerificationStatus()).resolves.not.toThrow();
    });

    it('skips MFA verification when an SSO identity identified the user', async () => {
      const { experienceInteraction } = createSignInInteraction({
        user: mockUserWithMfaVerifications,
        signInExperienceOverrides: {
          mfa: { policy: MfaPolicy.Mandatory, factors: [MfaFactor.TOTP] },
        },
        interactionResult: {
          authenticationProofs: [
            { ...federatedProof(AuthenticationProofRole.Identify), id: 'sso-verification-id' },
          ],
          verificationRecords: [
            {
              id: 'sso-verification-id',
              type: VerificationType.EnterpriseSso,
              connectorId: 'sso-connector-id',
              enterpriseSsoUserInfo: { id: 'sso-user-id' },
              issuer: 'issuer',
            },
          ],
        },
      });

      await expect(experienceInteraction.guardMfaVerificationStatus()).resolves.not.toThrow();
    });

    it('rejects an interaction that identified nobody even when a passkey is verified', async () => {
      const interactionDetails = {
        result: {
          interactionEvent: InteractionEvent.SignIn,
          authenticationProofs: [
            {
              ...passkeyProof(AuthenticationProofRole.Identify),
              id: 'ownerless-passkey-verification-id',
            },
          ],
        },
      } as unknown as Interaction;
      const experienceInteraction = new ExperienceInteraction(ctx, tenant, interactionDetails);
      experienceInteraction.setVerificationRecord(
        new SignInPasskeyVerification(libraries, queries, {
          id: 'ownerless-passkey-verification-id',
          type: VerificationType.SignInPasskey,
          verified: true,
        })
      );

      // A gate that is fulfilled without an identified user must still fail the identified check.
      await expect(experienceInteraction.guardMfaVerificationStatus()).rejects.toMatchObject({
        code: 'session.identifier_not_found',
        status: 404,
      });
      await expect(experienceInteraction.guardMfaBinding()).rejects.toMatchObject({
        code: 'session.identifier_not_found',
        status: 404,
      });
    });
  });
});

/* eslint-enable max-lines */

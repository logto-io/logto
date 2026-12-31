/* eslint-disable max-lines */
import { defaultUsernamePolicy } from '@logto/core-kit';
import {
  CrossOriginOpenerPolicy,
  ForgotPasswordMethod,
  MfaFactor,
  MfaPolicy,
  MfaVerificationCodeEnrollment,
  resolveLicenseQuota,
  type AccountCenter,
  type LicenseQuota,
  type SignInExperience,
  type CreateSignInExperience,
} from '@logto/schemas';
import { pickDefault, createMockUtils } from '@logto/shared/esm';
import Router from 'koa-router';

import {
  mockFacebookConnector,
  mockGithubConnector,
  mockGoogleConnector,
  mockBranding,
  mockSignInExperience,
  mockWechatConnector,
  mockColor,
  mockSignUp,
  mockSignIn,
  mockLanguageInfo,
  mockAliyunDmConnector,
  mockAliyunSmsConnector,
  mockTermsOfUseUrl,
  mockPrivacyPolicyUrl,
  mockDemoSocialConnector,
} from '#src/__mocks__/index.js';
import { EnvSet } from '#src/env-set/index.js';
import RequestError from '#src/errors/RequestError/index.js';
import LicenseReader from '#src/license/LicenseReader.js';
import { buildRouterObjects } from '#src/routes/swagger/utils/operation.js';
import { resetDevFeaturesEnabled, setDevFeaturesEnabled } from '#src/test-utils/dev-features.js';
import { buildLicensePayload } from '#src/test-utils/license.js';
import { MockTenant } from '#src/test-utils/tenant.js';
import { createRequester } from '#src/utils/test-utils.js';

const { jest } = import.meta;
const { mockEsmWithActual } = createMockUtils(jest);

type NormalizableProfileFields =
  | SignInExperience['signUpProfileFields']
  | AccountCenter['profileFields']
  | undefined;
type NormalizeProfileFields = <ProfileFields extends NormalizableProfileFields>(
  profileFields: ProfileFields
) => Promise<ProfileFields | undefined>;
type NormalizeProfileFieldsMock = jest.MockedFunction<NormalizeProfileFields>;

const logtoConnectors = [
  mockFacebookConnector,
  mockGithubConnector,
  mockGoogleConnector,
  mockWechatConnector,
  mockAliyunSmsConnector,
];

const { validateSignIn, validateSignUp } = await mockEsmWithActual(
  '#src/libraries/sign-in-experience/index.js',
  () => ({
    validateSignIn: jest.fn(),
    validateSignUp: jest.fn(),
  })
);

const signInExperiences = {
  findDefaultSignInExperience: jest.fn(async () => mockSignInExperience),
  updateDefaultSignInExperience: jest.fn(
    async (data: Partial<CreateSignInExperience>): Promise<SignInExperience> => ({
      ...mockSignInExperience,
      ...data,
    })
  ),
};
const { findDefaultSignInExperience, updateDefaultSignInExperience } = signInExperiences;

const validateLanguageInfo = jest.fn();
const mockGetLogtoConnectors = jest.fn(async () => logtoConnectors);
const mockDeleteConnectorById = jest.fn();

const tenantContext = new MockTenant(
  undefined,
  {
    signInExperiences,
    customPhrases: { findAllCustomLanguageTags: async () => [] },
    connectors: { deleteConnectorById: mockDeleteConnectorById },
  },
  { getLogtoConnectors: mockGetLogtoConnectors },
  { signInExperiences: { validateLanguageInfo } }
);

const signInExperiencesRoutes = await pickDefault(import('./index.js'));
const signInExperienceRequester = createRequester({
  authedRoutes: signInExperiencesRoutes,
  tenantContext,
});
const originalIsCloud = EnvSet.values.isCloud;
const originalIsProduction = EnvSet.values.isProduction;

const createDevFeaturesDisabledRequester = (
  signInExperience: SignInExperience = mockSignInExperience
) => {
  // Toggle EnvSet in place instead of resetting modules and re-importing the route graph,
  // which is slow enough to hit the default Jest timeout on CI.
  setDevFeaturesEnabled(false);
  // eslint-disable-next-line @silverhand/fp/no-mutation -- Toggle EnvSet in this route test without reloading mocked modules.
  (EnvSet.values as { isCloud: boolean }).isCloud = false;
  // eslint-disable-next-line @silverhand/fp/no-mutation -- Toggle EnvSet in this route test without reloading mocked modules.
  (EnvSet.values as { isProduction: boolean }).isProduction = false;

  const updateDefaultSignInExperience = jest.fn(
    async (data: Partial<CreateSignInExperience>): Promise<SignInExperience> => ({
      ...signInExperience,
      ...data,
    })
  );

  const tenant = new MockTenant(
    undefined,
    {
      signInExperiences: {
        updateDefaultSignInExperience,
        findDefaultSignInExperience: jest.fn().mockResolvedValue(signInExperience),
      },
      customPhrases: { findAllCustomLanguageTags: async () => [] },
    },
    { getLogtoConnectors: jest.fn().mockResolvedValue([]) },
    { signInExperiences: { validateLanguageInfo: jest.fn() } }
  );

  const requester = createRequester({
    authedRoutes: signInExperiencesRoutes,
    tenantContext: tenant,
  });

  return { requester, updateDefaultSignInExperience };
};

const createSignUpProfileFieldsRequester = (
  normalizeProfileFields: NormalizeProfileFieldsMock = jest.fn(
    async <ProfileFields extends NormalizableProfileFields>(profileFields: ProfileFields) =>
      profileFields
  ) as NormalizeProfileFieldsMock
) => {
  const updateDefaultSignInExperience = jest.fn(
    async (data: Partial<CreateSignInExperience>): Promise<SignInExperience> => ({
      ...mockSignInExperience,
      ...data,
    })
  );

  const tenant = new MockTenant(
    undefined,
    {
      signInExperiences: {
        updateDefaultSignInExperience,
        findDefaultSignInExperience: jest.fn().mockResolvedValue(mockSignInExperience),
      },
      customPhrases: { findAllCustomLanguageTags: async () => [] },
    },
    { getLogtoConnectors: jest.fn().mockResolvedValue([]) },
    {
      signInExperiences: { validateLanguageInfo: jest.fn() },
      customProfileFields: { normalizeProfileFields },
    }
  );

  const requester = createRequester({
    authedRoutes: signInExperiencesRoutes,
    tenantContext: tenant,
  });

  return { requester, updateDefaultSignInExperience, normalizeProfileFields };
};

/**
 * Install a license on the self-hosted deployment under test, granting the given entitlements.
 * Stubbing the reader keeps the database and the signature check out of these route tests.
 */
const installLicense = (quota: Partial<LicenseQuota>) => {
  const payload = buildLicensePayload({ quota });

  jest.spyOn(LicenseReader.shared, 'read').mockResolvedValue({
    payload,
    installedAt: new Date().toISOString(),
    quota: resolveLicenseQuota(payload.quota),
    lastRefreshedAt: new Date().toISOString(),
    graceEndsAt: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString(),
  });
};

const createCustomUiCspRequester = async ({
  isDevFeaturesEnabled = true,
  isCloud = true,
  isProduction = false,
} = {}) => {
  setDevFeaturesEnabled(isDevFeaturesEnabled);
  // eslint-disable-next-line @silverhand/fp/no-mutation -- Toggle EnvSet in this route test without reloading mocked modules.
  (EnvSet.values as { isCloud: boolean }).isCloud = isCloud;
  // eslint-disable-next-line @silverhand/fp/no-mutation -- Toggle EnvSet in this route test without reloading mocked modules.
  (EnvSet.values as { isProduction: boolean }).isProduction = isProduction;

  const updateDefaultSignInExperience = jest.fn(
    async (data: Partial<CreateSignInExperience>): Promise<SignInExperience> => ({
      ...mockSignInExperience,
      ...data,
    })
  );
  const guardTenantUsageByKey = jest.fn(async () => {
    await Promise.resolve();
  });
  const reportSubscriptionUpdatesUsage = jest.fn(async () => {
    await Promise.resolve();
  });
  const requester = createRequester({
    authedRoutes: signInExperiencesRoutes,
    tenantContext: new MockTenant(
      undefined,
      {
        signInExperiences: {
          updateDefaultSignInExperience,
          findDefaultSignInExperience: jest.fn().mockResolvedValue(mockSignInExperience),
        },
        customPhrases: { findAllCustomLanguageTags: async () => [] },
      },
      { getLogtoConnectors: jest.fn().mockResolvedValue([]) },
      {
        signInExperiences: { validateLanguageInfo: jest.fn() },
        quota: { guardTenantUsageByKey, reportSubscriptionUpdatesUsage },
      }
    ),
  });

  return { requester, updateDefaultSignInExperience, guardTenantUsageByKey };
};

describe('GET /sign-in-exp', () => {
  afterAll(() => {
    jest.clearAllMocks();
  });

  it('should call findDefaultSignInExperience', async () => {
    const response = await signInExperienceRequester.get('/sign-in-exp');
    expect(findDefaultSignInExperience).toHaveBeenCalledTimes(1);
    expect(response.status).toEqual(200);
    expect(response.body).toEqual(mockSignInExperience);
  });
});

describe('PATCH /sign-in-exp', () => {
  afterEach(() => {
    mockDeleteConnectorById.mockClear();

    mockGetLogtoConnectors.mockReset();
    mockGetLogtoConnectors.mockImplementation(async () => logtoConnectors);

    findDefaultSignInExperience.mockReset();
    findDefaultSignInExperience.mockImplementation(async () => mockSignInExperience);
  });

  it('should update social connector targets in correct sorting order', async () => {
    const socialSignInConnectorTargets = ['github', 'facebook'];
    const signInExperience = {
      socialSignInConnectorTargets,
    };
    const response = await signInExperienceRequester.patch('/sign-in-exp').send(signInExperience);
    expect(response).toMatchObject({
      status: 200,
      body: {
        ...mockSignInExperience,
        socialSignInConnectorTargets,
      },
    });
  });

  it('should filter out unavailable social connector targets', async () => {
    const socialSignInConnectorTargets = ['github', 'facebook', 'google'];
    const signInExperience = {
      socialSignInConnectorTargets,
    };
    const response = await signInExperienceRequester.patch('/sign-in-exp').send(signInExperience);
    expect(response).toMatchObject({
      status: 200,
      body: {
        ...mockSignInExperience,
        socialSignInConnectorTargets: ['github', 'facebook', 'google'],
      },
    });
  });

  it('should remove unselected demo social connectors', async () => {
    mockGetLogtoConnectors.mockResolvedValueOnce([...logtoConnectors, mockDemoSocialConnector]);
    const socialSignInConnectorTargets = ['facebook', 'google'];
    const signInExperience = {
      socialSignInConnectorTargets,
    };
    await signInExperienceRequester
      .patch('/sign-in-exp?removeUnusedDemoSocialConnector=1')
      .send(signInExperience);
    expect(mockDeleteConnectorById).toHaveBeenCalledWith(mockDemoSocialConnector.dbEntry.id);
  });

  it('should remove unselected demo social connectors when removeUnusedDemoSocialConnector is not set', async () => {
    mockGetLogtoConnectors.mockResolvedValueOnce([...logtoConnectors, mockDemoSocialConnector]);
    const socialSignInConnectorTargets = ['facebook', 'google'];
    const signInExperience = {
      socialSignInConnectorTargets,
    };
    await signInExperienceRequester.patch('/sign-in-exp').send(signInExperience);
    expect(mockDeleteConnectorById).not.toHaveBeenCalled();
  });

  it('should not remove selected demo social connectors', async () => {
    mockGetLogtoConnectors.mockResolvedValueOnce([...logtoConnectors, mockDemoSocialConnector]);
    const socialSignInConnectorTargets = ['github', 'facebook', 'google'];
    const signInExperience = {
      socialSignInConnectorTargets,
    };
    await signInExperienceRequester
      .patch('/sign-in-exp?removeUnusedDemoSocialConnector=1')
      .send(signInExperience);
    expect(mockDeleteConnectorById).not.toHaveBeenCalled();
  });

  it('should succeed to update when the input is valid', async () => {
    const socialSignInConnectorTargets = ['github', 'facebook', 'wechat'];

    const response = await signInExperienceRequester.patch('/sign-in-exp').send({
      color: mockColor,
      branding: mockBranding,
      languageInfo: mockLanguageInfo,
      termsOfUseUrl: mockTermsOfUseUrl,
      privacyPolicyUrl: mockPrivacyPolicyUrl,
      socialSignInConnectorTargets,
      signUp: mockSignUp,
      signIn: mockSignIn,
    });

    expect(validateLanguageInfo).toHaveBeenCalledWith(mockLanguageInfo);
    expect(validateSignUp).toHaveBeenCalledWith(mockSignUp, logtoConnectors);
    expect(validateSignIn).toHaveBeenCalledWith(
      mockSignIn,
      mockSignUp,
      logtoConnectors,
      mockSignInExperience.mfa
    );

    expect(response).toMatchObject({
      status: 200,
      body: {
        ...mockSignInExperience,
        color: mockColor,
        branding: mockBranding,
        termsOfUseUrl: mockTermsOfUseUrl,
        privacyPolicyUrl: mockPrivacyPolicyUrl,
        socialSignInConnectorTargets,
        signIn: mockSignIn,
      },
    });
  });

  it('should reject adaptive mfa enablement when mfa is disabled', async () => {
    const adaptiveMfa = { enabled: true };

    const response = await signInExperienceRequester.patch('/sign-in-exp').send({ adaptiveMfa });

    expect(response).toMatchObject({
      status: 422,
    });
  });

  it('should update adaptive mfa config when enabling mfa in the same request', async () => {
    const adaptiveMfa = { enabled: true };
    const mfa = {
      policy: MfaPolicy.PromptAtSignInAndSignUpMandatory,
      factors: [MfaFactor.TOTP],
    };

    const response = await signInExperienceRequester
      .patch('/sign-in-exp')
      .send({ adaptiveMfa, mfa });

    expect(response).toMatchObject({
      status: 200,
      body: {
        ...mockSignInExperience,
        adaptiveMfa,
        mfa,
      },
    });
  });

  it('should update adaptive mfa config when mfa is already enabled', async () => {
    findDefaultSignInExperience.mockResolvedValueOnce({
      ...mockSignInExperience,
      mfa: {
        policy: MfaPolicy.PromptAtSignInAndSignUpMandatory,
        factors: [MfaFactor.TOTP],
      },
    });

    const adaptiveMfa = { enabled: true };

    const response = await signInExperienceRequester.patch('/sign-in-exp').send({ adaptiveMfa });

    expect(response.status).toEqual(200);
  });

  it('should allow disabling mfa when adaptive mfa is already enabled', async () => {
    findDefaultSignInExperience.mockResolvedValueOnce({
      ...mockSignInExperience,
      adaptiveMfa: {
        enabled: true,
      },
      mfa: {
        policy: MfaPolicy.PromptAtSignInAndSignUpMandatory,
        factors: [MfaFactor.TOTP],
      },
    });

    const response = await signInExperienceRequester.patch('/sign-in-exp').send({
      mfa: {
        policy: MfaPolicy.PromptAtSignInAndSignUp,
        factors: [],
      },
    });

    expect(response).toMatchObject({
      status: 200,
      body: {
        ...mockSignInExperience,
        adaptiveMfa: {
          enabled: false,
        },
        mfa: {
          policy: MfaPolicy.PromptAtSignInAndSignUp,
          factors: [],
        },
      },
    });
  });

  it.each([
    { title: 'mandatory', policy: MfaPolicy.Mandatory },
    { title: 'optional prompt', policy: MfaPolicy.PromptAtSignInAndSignUp },
  ])('should reject adaptive mfa when effective mfa policy is $title', async ({ policy }) => {
    findDefaultSignInExperience.mockResolvedValueOnce({
      ...mockSignInExperience,
      mfa: {
        policy,
        factors: [MfaFactor.TOTP],
      },
    });

    const response = await signInExperienceRequester.patch('/sign-in-exp').send({
      adaptiveMfa: {
        enabled: true,
      },
    });

    expect(response).toMatchObject({
      status: 422,
    });
  });

  it('should reject adaptive mfa policy when adaptive mfa is disabled', async () => {
    const response = await signInExperienceRequester.patch('/sign-in-exp').send({
      adaptiveMfa: {
        enabled: false,
      },
      mfa: {
        policy: MfaPolicy.PromptAtSignInAndSignUpMandatory,
        factors: [MfaFactor.TOTP],
      },
    });

    expect(response).toMatchObject({
      status: 422,
    });
  });

  it('should accept legacy UserControlled mfa.policy and store PromptAtSignInAndSignUp', async () => {
    const response = await signInExperienceRequester.patch('/sign-in-exp').send({
      mfa: {
        policy: 'UserControlled',
        factors: [MfaFactor.TOTP],
      },
    });

    expect(response).toMatchObject({
      status: 200,
      body: {
        ...mockSignInExperience,
        mfa: {
          policy: MfaPolicy.PromptAtSignInAndSignUp,
          factors: [MfaFactor.TOTP],
        },
      },
    });
    expect(updateDefaultSignInExperience).toHaveBeenCalledWith(
      expect.objectContaining({
        mfa: {
          policy: MfaPolicy.PromptAtSignInAndSignUp,
          factors: [MfaFactor.TOTP],
        },
      })
    );
  });

  it('should reject invalid mfa.policy values', async () => {
    const response = await signInExperienceRequester.patch('/sign-in-exp').send({
      mfa: {
        policy: 'InvalidPolicy',
        factors: [],
      },
    });

    expect(response).toMatchObject({
      status: 400,
    });
  });

  it('should generate OpenAPI schema for PATCH /sign-in-exp with MfaPolicy enum values', () => {
    const router = new Router();
    // eslint-disable-next-line @typescript-eslint/no-explicit-any -- `Router` type arg differs from `ManagementApiRouter` in route test setup
    signInExperiencesRoutes(router as any, tenantContext);
    const operations = buildRouterObjects([router]);
    const patchOperation = operations.find(
      ({ path, method }) => path === '/api/sign-in-exp' && method === 'patch'
    );

    expect(patchOperation?.operation.requestBody).toMatchObject({
      content: {
        'application/json': {
          schema: {
            properties: {
              mfa: {
                properties: {
                  policy: {
                    type: 'string',
                    enum: Object.values(MfaPolicy),
                  },
                },
              },
            },
          },
        },
      },
    });
  });

  it('should reject password expiration updates with an invalid validPeriodDays', async () => {
    const response = await signInExperienceRequester.patch('/sign-in-exp').send({
      passwordExpiration: {
        enabled: true,
        validPeriodDays: 0,
      },
    });

    expect(response).toMatchObject({
      status: 400,
    });
  });

  it('should accept enabled password expiration updates', async () => {
    const response = await signInExperienceRequester.patch('/sign-in-exp').send({
      passwordExpiration: {
        enabled: true,
        validPeriodDays: 30,
      },
    });

    expect(response).toMatchObject({
      status: 200,
      body: {
        ...mockSignInExperience,
        passwordExpiration: {
          enabled: true,
          validPeriodDays: 30,
        },
      },
    });
  });

  it('should stamp enabledAt when enabling the policy', async () => {
    const response = await signInExperienceRequester.patch('/sign-in-exp').send({
      passwordExpiration: {
        enabled: true,
        validPeriodDays: 30,
      },
    });

    expect(response).toMatchObject({
      status: 200,
      body: {
        passwordExpiration: {
          enabled: true,
          validPeriodDays: 30,
          // eslint-disable-next-line @typescript-eslint/no-unsafe-assignment -- jest `expect.any` is typed as `any`
          enabledAt: expect.any(Number),
        },
      },
    });
  });

  it('should preserve the stored enabledAt and ignore a client-provided one', async () => {
    findDefaultSignInExperience.mockResolvedValueOnce({
      ...mockSignInExperience,
      passwordExpiration: {
        enabled: true,
        validPeriodDays: 30,
        enabledAt: 1_700_000_000_000,
      },
    });

    const response = await signInExperienceRequester.patch('/sign-in-exp').send({
      passwordExpiration: {
        enabled: true,
        validPeriodDays: 60,
        // Client-provided value must be ignored; the stored anchor is preserved.
        enabledAt: 1,
      },
    });

    expect(response).toMatchObject({
      status: 200,
      body: {
        passwordExpiration: {
          enabled: true,
          validPeriodDays: 60,
          enabledAt: 1_700_000_000_000,
        },
      },
    });
  });

  it('should ignore a client-provided enabledAt when enabling the policy', async () => {
    const response = await signInExperienceRequester.patch('/sign-in-exp').send({
      passwordExpiration: {
        enabled: true,
        validPeriodDays: 30,
        // The disabled-to-enabled transition stamps a fresh server timestamp, not this value.
        enabledAt: 1,
      },
    });

    expect(response.status).toBe(200);

    const body = response.body as { passwordExpiration: { enabledAt: number } };
    expect(body.passwordExpiration.enabledAt).not.toBe(1);
    expect(body.passwordExpiration.enabledAt).toBeGreaterThan(1);
  });

  it('should normalize disabled password expiration updates', async () => {
    findDefaultSignInExperience.mockResolvedValueOnce({
      ...mockSignInExperience,
      passwordExpiration: {
        enabled: true,
        validPeriodDays: 30,
      },
    });

    const response = await signInExperienceRequester.patch('/sign-in-exp').send({
      passwordExpiration: {
        enabled: false,
      },
    });

    expect(response).toMatchObject({
      status: 200,
      body: {
        ...mockSignInExperience,
        passwordExpiration: {
          enabled: false,
        },
      },
    });
  });

  it('should guard support email field format', async () => {
    const exception = await signInExperienceRequester
      .patch('/sign-in-exp')
      .send({ supportEmail: 'invalid' });

    expect(exception).toMatchObject({
      status: 400,
    });

    const supportEmail = 'support@logto.io';

    const response = await signInExperienceRequester.patch('/sign-in-exp').send({
      supportEmail,
    });

    expect(response).toMatchObject({
      status: 200,
      body: {
        ...mockSignInExperience,
        supportEmail,
      },
    });
  });

  it('should guard support website URL field format', async () => {
    const exception = await signInExperienceRequester
      .patch('/sign-in-exp')
      .send({ supportWebsiteUrl: 'invalid' });

    expect(exception).toMatchObject({
      status: 400,
    });

    const supportWebsiteUrl = 'https://logto.io';

    const response = await signInExperienceRequester.patch('/sign-in-exp').send({
      supportWebsiteUrl,
    });

    expect(response).toMatchObject({
      status: 200,
      body: {
        ...mockSignInExperience,
        supportWebsiteUrl,
      },
    });
  });

  it('should guard unknown session redirect URL field format', async () => {
    const exception = await signInExperienceRequester
      .patch('/sign-in-exp')
      .send({ unknownSessionRedirectUrl: 'invalid' });

    expect(exception).toMatchObject({
      status: 400,
    });

    const unknownSessionRedirectUrl = 'https://logto.io';

    const response = await signInExperienceRequester.patch('/sign-in-exp').send({
      unknownSessionRedirectUrl,
    });

    expect(response).toMatchObject({
      status: 200,
      body: {
        ...mockSignInExperience,
        unknownSessionRedirectUrl,
      },
    });
  });

  it('should accept empty forgotPasswordMethods array', async () => {
    const response = await signInExperienceRequester.patch('/sign-in-exp').send({
      forgotPasswordMethods: [],
    });

    expect(response).toMatchObject({
      status: 200,
      body: {
        ...mockSignInExperience,
        forgotPasswordMethods: [],
      },
    });
  });

  it('should accept email forgot password method when email connector is available', async () => {
    mockGetLogtoConnectors.mockResolvedValueOnce([...logtoConnectors, mockAliyunDmConnector]);

    const response = await signInExperienceRequester.patch('/sign-in-exp').send({
      forgotPasswordMethods: [ForgotPasswordMethod.EmailVerificationCode],
    });

    expect(response).toMatchObject({
      status: 200,
      body: {
        ...mockSignInExperience,
        forgotPasswordMethods: [ForgotPasswordMethod.EmailVerificationCode],
      },
    });
  });

  it('should reject email forgot password method when email connector is not available', async () => {
    const response = await signInExperienceRequester.patch('/sign-in-exp').send({
      forgotPasswordMethods: [ForgotPasswordMethod.EmailVerificationCode],
    });

    expect(response).toMatchObject({
      status: 400,
    });
  });

  it('should accept phone forgot password method when phone connector is available', async () => {
    mockGetLogtoConnectors.mockResolvedValueOnce([...logtoConnectors, mockAliyunSmsConnector]);

    const response = await signInExperienceRequester.patch('/sign-in-exp').send({
      forgotPasswordMethods: [ForgotPasswordMethod.PhoneVerificationCode],
    });

    expect(response).toMatchObject({
      status: 200,
      body: {
        ...mockSignInExperience,
        forgotPasswordMethods: [ForgotPasswordMethod.PhoneVerificationCode],
      },
    });
  });

  it('should accept custom allowlist in email blocklist policy', async () => {
    const emailBlocklistPolicy = {
      customAllowlist: ['foo@bar.com', '@example.com', 'foo@bar.com'],
      customBlocklist: ['@blocked.com'],
    };

    const response = await signInExperienceRequester.patch('/sign-in-exp').send({
      emailBlocklistPolicy,
    });

    expect(response).toMatchObject({
      status: 200,
      body: {
        ...mockSignInExperience,
        emailBlocklistPolicy: {
          customAllowlist: ['foo@bar.com', '@example.com'],
          customBlocklist: ['@blocked.com'],
        },
      },
    });
  });

  it('should reject phone forgot password method when phone connector is not available', async () => {
    mockGetLogtoConnectors.mockResolvedValueOnce([]);

    const response = await signInExperienceRequester.patch('/sign-in-exp').send({
      forgotPasswordMethods: [ForgotPasswordMethod.PhoneVerificationCode],
    });

    expect(response).toMatchObject({
      status: 400,
    });
  });

  it('should reject password expiration when forgot password is explicitly disabled', async () => {
    const response = await signInExperienceRequester.patch('/sign-in-exp').send({
      forgotPasswordMethods: [],
      passwordExpiration: {
        enabled: true,
        validPeriodDays: 30,
      },
    });

    expect(response).toMatchObject({
      status: 422,
    });
  });

  it('should accept password expiration when forgot password is available', async () => {
    const response = await signInExperienceRequester.patch('/sign-in-exp').send({
      passwordExpiration: {
        enabled: true,
        validPeriodDays: 30,
      },
    });

    expect(response).toMatchObject({
      status: 200,
      body: {
        ...mockSignInExperience,
        passwordExpiration: {
          enabled: true,
          validPeriodDays: 30,
        },
      },
    });
  });

  it('should reject disabling forgot password methods when password expiration is already enabled', async () => {
    findDefaultSignInExperience.mockResolvedValueOnce({
      ...mockSignInExperience,
      passwordExpiration: {
        enabled: true,
        validPeriodDays: 30,
      },
    });

    const response = await signInExperienceRequester.patch('/sign-in-exp').send({
      forgotPasswordMethods: [],
    });

    expect(response).toMatchObject({
      status: 422,
    });
  });
});

describe('sign-in experience routes with dev features disabled', () => {
  afterEach(() => {
    resetDevFeaturesEnabled();
    // eslint-disable-next-line @silverhand/fp/no-mutation -- Restore EnvSet after each feature-gate test.
    (EnvSet.values as { isCloud: boolean }).isCloud = originalIsCloud;
    // eslint-disable-next-line @silverhand/fp/no-mutation -- Restore EnvSet after each feature-gate test.
    (EnvSet.values as { isProduction: boolean }).isProduction = originalIsProduction;
  });

  it('preserves the stored terms language setting when the Console saves other changes', async () => {
    const { requester, updateDefaultSignInExperience } = createDevFeaturesDisabledRequester({
      ...mockSignInExperience,
      appendUiLocalesToTermsUrls: true,
    });
    const { languageInfo } = mockSignInExperience;
    const response = await requester.patch('/sign-in-exp').send({
      languageInfo,
      appendUiLocalesToTermsUrls: false,
    });

    expect(response.status).toBe(200);
    expect(updateDefaultSignInExperience).toHaveBeenCalledWith({ languageInfo });
    expect(response.body).toHaveProperty('appendUiLocalesToTermsUrls', true);
  });

  it('should update the last sign-in method setting', async () => {
    const { requester, updateDefaultSignInExperience } = createDevFeaturesDisabledRequester();
    const response = await requester.patch('/sign-in-exp').send({ showLastSignInMethod: true });

    expect(response.status).toEqual(200);
    expect(response.body).toHaveProperty('showLastSignInMethod', true);
    expect(updateDefaultSignInExperience).toHaveBeenCalledWith({ showLastSignInMethod: true });
  });

  it('should include trusted-device policy in GET response', async () => {
    const trustedDevice = { enabled: true, durationDays: 90 };
    const { requester } = createDevFeaturesDisabledRequester({
      ...mockSignInExperience,
      trustedDevice,
    });

    const response = await requester.get('/sign-in-exp');

    expect(response.status).toEqual(200);
    expect(response.body).toEqual(expect.objectContaining({ trustedDevice }));
  });

  it('should persist trusted-device policy updates', async () => {
    const { requester, updateDefaultSignInExperience } = createDevFeaturesDisabledRequester();
    const trustedDevice = { enabled: true, durationDays: 365 };

    const response = await requester.patch('/sign-in-exp').send({ trustedDevice });

    expect(response.status).toEqual(200);
    expect(updateDefaultSignInExperience).toHaveBeenCalledWith({ trustedDevice });
    expect(response.body).toEqual(expect.objectContaining({ trustedDevice }));
  });

  it('should include adaptive mfa in GET response', async () => {
    const { requester } = createDevFeaturesDisabledRequester();

    const response = await requester.get('/sign-in-exp');

    expect(response.status).toEqual(200);
    expect(response.body).toEqual(
      expect.objectContaining({ adaptiveMfa: mockSignInExperience.adaptiveMfa })
    );
  });

  it('should persist adaptive mfa updates when the payload is otherwise valid', async () => {
    const { requester, updateDefaultSignInExperience } = createDevFeaturesDisabledRequester();

    const adaptiveMfa = { enabled: true };
    const mfa = {
      policy: MfaPolicy.PromptAtSignInAndSignUpMandatory,
      factors: [MfaFactor.TOTP],
    };

    const response = await requester.patch('/sign-in-exp').send({ adaptiveMfa, mfa });
    expect(updateDefaultSignInExperience).toHaveBeenCalledWith({ adaptiveMfa, mfa });
    expect(response.status).toEqual(200);
    expect(response.body).toEqual(expect.objectContaining({ adaptiveMfa, mfa }));
  });

  it('should store the MFA verification code enrollment mode', async () => {
    const { requester, updateDefaultSignInExperience } = createDevFeaturesDisabledRequester();
    const mfa = {
      policy: MfaPolicy.PromptAtSignInAndSignUp,
      factors: [MfaFactor.TOTP],
      verificationCodeEnrollment: MfaVerificationCodeEnrollment.Explicit,
    };

    const response = await requester.patch('/sign-in-exp').send({ mfa });

    expect(response.status).toEqual(200);
    expect(updateDefaultSignInExperience).toHaveBeenLastCalledWith({ mfa });
  });

  it('should include custom allowlist in GET response', async () => {
    const emailBlocklistPolicy = {
      customAllowlist: ['@allowed.com'],
      customBlocklist: ['@blocked.com'],
    };
    const { requester } = createDevFeaturesDisabledRequester({
      ...mockSignInExperience,
      emailBlocklistPolicy,
    });

    const response = await requester.get('/sign-in-exp');

    expect(response.status).toEqual(200);
    expect(response.body.emailBlocklistPolicy).toEqual(emailBlocklistPolicy);
  });

  it('should accept custom allowlist updates', async () => {
    const { requester, updateDefaultSignInExperience } = createDevFeaturesDisabledRequester();
    const emailBlocklistPolicy = {
      customAllowlist: ['@allowed.com'],
    };

    const response = await requester.patch('/sign-in-exp').send({
      emailBlocklistPolicy,
    });

    expect(response.status).toEqual(200);
    expect(updateDefaultSignInExperience).toHaveBeenCalledWith({ emailBlocklistPolicy });
  });
});

describe('PATCH /sign-in-exp signUpProfileFields', () => {
  it('should omit signUpProfileFields when the normalized value is absent', async () => {
    const { requester, updateDefaultSignInExperience, normalizeProfileFields } =
      createSignUpProfileFieldsRequester();

    const response = await requester.patch('/sign-in-exp').send({});

    expect(normalizeProfileFields).toHaveBeenCalledTimes(1);
    expect(response.status).toEqual(200);
    expect(updateDefaultSignInExperience).toHaveBeenCalledWith({});
    expect(updateDefaultSignInExperience.mock.calls[0]?.[0]).not.toHaveProperty(
      'signUpProfileFields'
    );
  });

  it('should persist normalized signUpProfileFields', async () => {
    const signUpProfileFields = [{ name: 'company' }];
    const normalizedSignUpProfileFields = [{ name: 'inviteCode' }];
    const normalizeProfileFields = jest.fn(
      async <ProfileFields extends NormalizableProfileFields>(_profileFields: ProfileFields) =>
        normalizedSignUpProfileFields as ProfileFields
    ) as NormalizeProfileFieldsMock;
    const { requester, updateDefaultSignInExperience } =
      createSignUpProfileFieldsRequester(normalizeProfileFields);

    const response = await requester.patch('/sign-in-exp').send({ signUpProfileFields });

    expect(normalizeProfileFields).toHaveBeenCalledWith(signUpProfileFields);
    expect(response.status).toEqual(200);
    expect(updateDefaultSignInExperience).toHaveBeenCalledWith({
      signUpProfileFields: normalizedSignUpProfileFields,
    });
    expect(response.body).toMatchObject({ signUpProfileFields: normalizedSignUpProfileFields });
  });

  it('should accept an empty list to collect no custom profile fields during sign-up', async () => {
    const { requester, updateDefaultSignInExperience } = createSignUpProfileFieldsRequester();

    const signUpProfileFields: Array<{ name: string }> = [];
    const response = await requester.patch('/sign-in-exp').send({ signUpProfileFields });

    expect(response.status).toEqual(200);
    expect(updateDefaultSignInExperience).toHaveBeenCalledWith({ signUpProfileFields });
    expect(response.body).toMatchObject({ signUpProfileFields });
  });

  it('should accept null to clear signUpProfileFields', async () => {
    const { requester, updateDefaultSignInExperience } = createSignUpProfileFieldsRequester();

    const response = await requester.patch('/sign-in-exp').send({ signUpProfileFields: null });

    expect(response.status).toEqual(200);
    expect(updateDefaultSignInExperience).toHaveBeenCalledWith({ signUpProfileFields: null });
  });
});

describe('PATCH /sign-in-exp customUiCsp', () => {
  afterEach(() => {
    jest.restoreAllMocks();
    resetDevFeaturesEnabled();
    // eslint-disable-next-line @silverhand/fp/no-mutation -- Restore EnvSet after each feature-gate test.
    (EnvSet.values as { isCloud: boolean }).isCloud = originalIsCloud;
    // eslint-disable-next-line @silverhand/fp/no-mutation -- Restore EnvSet after each feature-gate test.
    (EnvSet.values as { isProduction: boolean }).isProduction = originalIsProduction;
  });

  it('should normalize and persist valid Custom UI CSP config', async () => {
    const { requester, updateDefaultSignInExperience, guardTenantUsageByKey } =
      await createCustomUiCspRequester();

    const response = await requester.patch('/sign-in-exp').send({
      customUiCsp: {
        scriptSrc: [' https://EXAMPLE.com ', 'https://example.com', 'https://*.example.com/path/'],
        connectSrc: ['wss://api.example.com', 'https://api.example.com'],
      },
    });

    const customUiCsp = {
      scriptSrc: ['https://example.com', 'https://*.example.com/path/'],
      connectSrc: ['wss://api.example.com', 'https://api.example.com'],
    };

    expect(response.status).toEqual(200);
    expect(updateDefaultSignInExperience).toHaveBeenCalledWith({ customUiCsp });
    expect(response.body).toMatchObject({ customUiCsp });
    expect(guardTenantUsageByKey).toHaveBeenCalledWith('bringYourUiEnabled');
  });

  it('should guard Bring Your Own UI quota once when updating branding and Custom UI CSP', async () => {
    const { requester, guardTenantUsageByKey } = await createCustomUiCspRequester();

    const response = await requester.patch('/sign-in-exp').send({
      hideLogtoBranding: true,
      customUiCsp: {
        scriptSrc: ['https://example.com'],
      },
    });

    expect(response.status).toEqual(200);
    expect(guardTenantUsageByKey).toHaveBeenCalledTimes(1);
    expect(guardTenantUsageByKey).toHaveBeenCalledWith('bringYourUiEnabled');
  });

  it.each([
    {
      customUiCsp: { scriptSrc: ["'unsafe-inline'"] },
      title: 'CSP keyword',
    },
    {
      customUiCsp: { scriptSrc: ['https://example.com; report-uri https://evil.test'] },
      title: 'semicolon',
    },
    {
      customUiCsp: { scriptSrc: ['http://example.com'] },
      title: 'unsupported scheme',
    },
    {
      customUiCsp: { connectSrc: ['https://*.*.example.com'] },
      title: 'malformed wildcard host',
    },
    {
      customUiCsp: { imgSrc: ['https://example.com'] },
      title: 'unsupported directive',
    },
  ])('should reject invalid Custom UI CSP config: $title', async ({ customUiCsp }) => {
    const { requester, updateDefaultSignInExperience, guardTenantUsageByKey } =
      await createCustomUiCspRequester();

    const response = await requester.patch('/sign-in-exp').send({ customUiCsp });

    expect(response.status).toEqual(400);
    expect(updateDefaultSignInExperience).not.toHaveBeenCalled();
    expect(guardTenantUsageByKey).not.toHaveBeenCalled();
  });

  it('should allow non-empty Custom UI CSP updates when dev features are disabled', async () => {
    const { requester, updateDefaultSignInExperience, guardTenantUsageByKey } =
      await createCustomUiCspRequester({ isDevFeaturesEnabled: false });

    const response = await requester.patch('/sign-in-exp').send({
      customUiCsp: {
        scriptSrc: ['https://example.com'],
      },
    });

    expect(response.status).toEqual(200);
    expect(updateDefaultSignInExperience).toHaveBeenCalledWith({
      customUiCsp: {
        scriptSrc: ['https://example.com'],
      },
    });
    expect(guardTenantUsageByKey).toHaveBeenCalledWith('bringYourUiEnabled');
  });

  it('should reject non-empty Custom UI CSP updates outside Cloud', async () => {
    const { requester, updateDefaultSignInExperience, guardTenantUsageByKey } =
      await createCustomUiCspRequester({ isCloud: false });

    const response = await requester.patch('/sign-in-exp').send({
      customUiCsp: {
        scriptSrc: ['https://example.com'],
      },
    });

    expect(response.status).toEqual(400);
    expect(updateDefaultSignInExperience).not.toHaveBeenCalled();
    expect(guardTenantUsageByKey).not.toHaveBeenCalled();
  });

  it('should reject hiding the Logto branding outside Cloud without a license', async () => {
    const { requester, updateDefaultSignInExperience } = await createCustomUiCspRequester({
      isCloud: false,
    });

    const response = await requester.patch('/sign-in-exp').send({ hideLogtoBranding: true });

    expect(response.status).toEqual(400);
    expect(updateDefaultSignInExperience).not.toHaveBeenCalled();
  });

  it('should allow hiding the Logto branding outside Cloud with a license that grants it', async () => {
    installLicense({ hideLogtoBranding: true });
    const { requester, updateDefaultSignInExperience } = await createCustomUiCspRequester({
      isCloud: false,
    });

    const response = await requester.patch('/sign-in-exp').send({ hideLogtoBranding: true });

    expect(response.status).toEqual(200);
    expect(updateDefaultSignInExperience).toHaveBeenCalledWith({ hideLogtoBranding: true });
  });

  it('should reject hiding the Logto branding outside Cloud with a license that only grants Bring your UI', async () => {
    installLicense({ bringYourUi: true });
    const { requester, updateDefaultSignInExperience } = await createCustomUiCspRequester({
      isCloud: false,
    });

    const response = await requester.patch('/sign-in-exp').send({ hideLogtoBranding: true });

    expect(response.status).toEqual(400);
    expect(updateDefaultSignInExperience).not.toHaveBeenCalled();
  });

  it('should allow non-empty Custom UI CSP updates outside Cloud with a license that grants Bring your UI', async () => {
    installLicense({ bringYourUi: true });
    const { requester, updateDefaultSignInExperience } = await createCustomUiCspRequester({
      isCloud: false,
    });
    const customUiCsp = { scriptSrc: ['https://example.com'] };

    const response = await requester.patch('/sign-in-exp').send({ customUiCsp });

    expect(response.status).toEqual(200);
    expect(updateDefaultSignInExperience).toHaveBeenCalledWith({ customUiCsp });
  });

  it('should reject non-empty Custom UI CSP updates outside Cloud with a license that only grants hiding the branding', async () => {
    installLicense({ hideLogtoBranding: true });
    const { requester, updateDefaultSignInExperience } = await createCustomUiCspRequester({
      isCloud: false,
    });

    const response = await requester.patch('/sign-in-exp').send({
      customUiCsp: { scriptSrc: ['https://example.com'] },
    });

    expect(response.status).toEqual(400);
    expect(updateDefaultSignInExperience).not.toHaveBeenCalled();
  });

  it('should not read the license on Cloud', async () => {
    const read = jest.spyOn(LicenseReader.shared, 'read');
    const { requester, guardTenantUsageByKey } = await createCustomUiCspRequester();

    const response = await requester.patch('/sign-in-exp').send({ hideLogtoBranding: true });

    expect(response.status).toEqual(200);
    expect(read).not.toHaveBeenCalled();
    expect(guardTenantUsageByKey).toHaveBeenCalledWith('bringYourUiEnabled');
  });

  it('should allow clearing Custom UI CSP config without checking quota', async () => {
    const { requester, updateDefaultSignInExperience, guardTenantUsageByKey } =
      await createCustomUiCspRequester({ isDevFeaturesEnabled: false });

    const response = await requester.patch('/sign-in-exp').send({
      customUiCsp: {
        scriptSrc: [],
        connectSrc: [],
      },
    });

    expect(response.status).toEqual(200);
    expect(updateDefaultSignInExperience).toHaveBeenCalledWith({ customUiCsp: {} });
    expect(guardTenantUsageByKey).not.toHaveBeenCalled();
  });

  it('should allow localhost HTTP source only outside production', async () => {
    const { requester } = await createCustomUiCspRequester();

    await expect(
      requester.patch('/sign-in-exp').send({
        customUiCsp: {
          scriptSrc: ['http://localhost:3000'],
        },
      })
    ).resolves.toMatchObject({ status: 200 });

    const productionRequester = await createCustomUiCspRequester({ isProduction: true });

    await expect(
      productionRequester.requester.patch('/sign-in-exp').send({
        customUiCsp: {
          scriptSrc: ['http://localhost:3000'],
        },
      })
    ).resolves.toMatchObject({ status: 400 });
  });
});

describe('PATCH /sign-in-exp crossOriginOpenerPolicy', () => {
  const crossOriginOpenerPolicy = CrossOriginOpenerPolicy.SameOriginAllowPopups;

  afterEach(() => {
    jest.restoreAllMocks();
    resetDevFeaturesEnabled();
    // eslint-disable-next-line @silverhand/fp/no-mutation -- Restore EnvSet after each feature-gate test.
    (EnvSet.values as { isCloud: boolean }).isCloud = originalIsCloud;
    // eslint-disable-next-line @silverhand/fp/no-mutation -- Restore EnvSet after each feature-gate test.
    (EnvSet.values as { isProduction: boolean }).isProduction = originalIsProduction;
  });

  it('should persist a policy and guard the Bring your UI quota', async () => {
    const { requester, updateDefaultSignInExperience, guardTenantUsageByKey } =
      await createCustomUiCspRequester();

    const response = await requester.patch('/sign-in-exp').send({ crossOriginOpenerPolicy });

    expect(response.status).toEqual(200);
    expect(updateDefaultSignInExperience).toHaveBeenCalledWith({ crossOriginOpenerPolicy });
    expect(response.body).toMatchObject({ crossOriginOpenerPolicy });
    expect(guardTenantUsageByKey).toHaveBeenCalledWith('bringYourUiEnabled');
  });

  it('should persist a policy when dev features are disabled', async () => {
    const { requester, updateDefaultSignInExperience, guardTenantUsageByKey } =
      await createCustomUiCspRequester({ isDevFeaturesEnabled: false });

    const response = await requester.patch('/sign-in-exp').send({ crossOriginOpenerPolicy });

    expect(response.status).toEqual(200);
    expect(updateDefaultSignInExperience).toHaveBeenCalledWith({ crossOriginOpenerPolicy });
    expect(guardTenantUsageByKey).toHaveBeenCalledWith('bringYourUiEnabled');
  });

  it('should not persist a policy when the Bring your UI quota guard rejects', async () => {
    const { requester, updateDefaultSignInExperience, guardTenantUsageByKey } =
      await createCustomUiCspRequester();
    guardTenantUsageByKey.mockRejectedValueOnce(
      new RequestError({ code: 'subscription.limit_exceeded', status: 403 })
    );

    const response = await requester.patch('/sign-in-exp').send({ crossOriginOpenerPolicy });

    expect(response.status).toEqual(403);
    expect(updateDefaultSignInExperience).not.toHaveBeenCalled();
  });

  it('should reject a policy outside Cloud without a license that grants Bring your UI', async () => {
    installLicense({ hideLogtoBranding: true });
    const { requester, updateDefaultSignInExperience } = await createCustomUiCspRequester({
      isCloud: false,
    });

    const response = await requester.patch('/sign-in-exp').send({ crossOriginOpenerPolicy });

    expect(response.status).toEqual(400);
    expect(updateDefaultSignInExperience).not.toHaveBeenCalled();
  });

  it('should allow a policy outside Cloud with a license that grants Bring your UI', async () => {
    installLicense({ bringYourUi: true });
    const { requester, updateDefaultSignInExperience } = await createCustomUiCspRequester({
      isCloud: false,
    });

    const response = await requester.patch('/sign-in-exp').send({ crossOriginOpenerPolicy });

    expect(response.status).toEqual(200);
    expect(updateDefaultSignInExperience).toHaveBeenCalledWith({ crossOriginOpenerPolicy });
  });

  it('should allow unsafe-none without Bring your UI', async () => {
    const { requester, updateDefaultSignInExperience, guardTenantUsageByKey } =
      await createCustomUiCspRequester({ isCloud: false });

    const response = await requester
      .patch('/sign-in-exp')
      .send({ crossOriginOpenerPolicy: CrossOriginOpenerPolicy.UnsafeNone });

    expect(response.status).toEqual(200);
    expect(updateDefaultSignInExperience).toHaveBeenCalledWith({
      crossOriginOpenerPolicy: CrossOriginOpenerPolicy.UnsafeNone,
    });
    expect(guardTenantUsageByKey).not.toHaveBeenCalled();
  });

  it('should reject an unknown policy', async () => {
    const { requester, updateDefaultSignInExperience } = await createCustomUiCspRequester();

    const response = await requester
      .patch('/sign-in-exp')
      .send({ crossOriginOpenerPolicy: 'same-site' });

    expect(response.status).toEqual(400);
    expect(updateDefaultSignInExperience).not.toHaveBeenCalled();
  });
});

describe('PATCH /sign-in-exp username policy', () => {
  const findCaseConflicts = jest.fn();

  const buildRequester = (currentCaseSensitive = true) =>
    createRequester({
      authedRoutes: signInExperiencesRoutes,
      tenantContext: new MockTenant(
        undefined,
        {
          signInExperiences: {
            updateDefaultSignInExperience: async (
              data: Partial<CreateSignInExperience>
            ): Promise<SignInExperience> => ({ ...mockSignInExperience, ...data }),
            findDefaultSignInExperience: jest.fn().mockResolvedValue({
              ...mockSignInExperience,
              usernamePolicy: { ...defaultUsernamePolicy, caseSensitive: currentCaseSensitive },
            }),
          },
          customPhrases: { findAllCustomLanguageTags: async () => [] },
        },
        { getLogtoConnectors: jest.fn().mockResolvedValue([]) },
        { signInExperiences: { validateLanguageInfo: jest.fn(), findCaseConflicts } }
      ),
    });

  afterEach(() => {
    findCaseConflicts.mockReset();
  });

  it('returns 409 when flipping to case-insensitive while conflicts exist', async () => {
    findCaseConflicts.mockResolvedValueOnce({
      totalConflicts: 1,
      samples: [{ usernameLower: 'foo', userIds: ['u1', 'u2'] }],
    });

    const response = await buildRequester()
      .patch('/sign-in-exp')
      .send({ usernamePolicy: { ...defaultUsernamePolicy, caseSensitive: false } });

    expect(response.status).toBe(409);
    expect(findCaseConflicts).toHaveBeenCalled();
  });

  it('updates successfully when flipping to case-insensitive without conflicts', async () => {
    findCaseConflicts.mockResolvedValueOnce({ totalConflicts: 0, samples: [] });

    const response = await buildRequester()
      .patch('/sign-in-exp')
      .send({ usernamePolicy: { ...defaultUsernamePolicy, caseSensitive: false } });

    expect(response.status).toBe(200);
    expect(findCaseConflicts).toHaveBeenCalled();
  });

  it('skips the conflict check when the policy is already case-insensitive', async () => {
    // The tenant is already case-insensitive (no case-sensitive -> case-insensitive transition), so
    // the guard must not run the scan even though conflicts would be reported.
    findCaseConflicts.mockResolvedValueOnce({
      totalConflicts: 3,
      samples: [{ usernameLower: 'foo', userIds: ['u1', 'u2'] }],
    });

    const response = await buildRequester(false)
      .patch('/sign-in-exp')
      .send({ usernamePolicy: { ...defaultUsernamePolicy, caseSensitive: false } });

    expect(response.status).toBe(200);
    expect(findCaseConflicts).not.toHaveBeenCalled();
  });

  it('rejects a numbers-only username policy', async () => {
    const response = await buildRequester()
      .patch('/sign-in-exp')
      .send({
        usernamePolicy: {
          ...defaultUsernamePolicy,
          allowedChars: { lowercase: false, uppercase: false, numbers: true, underscore: false },
        },
      });

    // The `usernamePolicyGuard` refine rejects this at koaGuard (400). The exact human-readable
    // message is asserted in core-kit's `username-policy.test.ts`; the test requester here does not
    // mount the error handler that serializes the refine message into the response body.
    expect(response.status).toBe(400);
  });
});
/* eslint-enable max-lines */

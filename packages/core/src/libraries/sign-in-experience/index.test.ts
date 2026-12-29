/* eslint-disable max-lines -- getFullSignInExperience cases share the library mocks set up in this file. */
import type { LanguageTag } from '@logto/language-kit';
import { builtInLanguages } from '@logto/phrases-experience';
import {
  AgreeToTermsPolicy,
  CaptchaType,
  ForgotPasswordMethod,
  FriendlyCaptchaApiEndpoint,
  ossDefaultQuota,
  type CreateSignInExperience,
  type SignInExperience,
} from '@logto/schemas';
import { TtlCache } from '@logto/shared';

import {
  mockAliyunDmConnector,
  mockAliyunSmsConnector,
  mockCaptchaProvider,
  mockCustomProfileFields,
  mockGithubConnector,
  mockGoogleConnector,
  mockSignInExperience,
  mockSocialConnectors,
  socialTarget01,
  socialTarget02,
  wellConfiguredSsoConnector,
} from '#src/__mocks__/index.js';
import { WellKnownCache } from '#src/caches/well-known.js';
import { EnvSet } from '#src/env-set/index.js';
import RequestError from '#src/errors/RequestError/index.js';
import type { SubscriptionLibrary } from '#src/libraries/subscription.js';
import { ssoConnectorFactories } from '#src/sso/index.js';
import { resetDevFeaturesEnabled, setDevFeaturesEnabled } from '#src/test-utils/dev-features.js';
import { mockSsoConnectorLibrary } from '#src/test-utils/mock-libraries.js';

import { createConnectorLibrary } from '../connector.js';

const { jest } = import.meta;

const allCustomLanguageTags: LanguageTag[] = [];

const customPhrases = {
  findAllCustomLanguageTags: jest.fn(async () => allCustomLanguageTags),
};
const { findAllCustomLanguageTags } = customPhrases;

const signInExperiences = {
  findDefaultSignInExperience: jest.fn(),
  updateDefaultSignInExperience: jest.fn(
    async (data: Partial<CreateSignInExperience>): Promise<SignInExperience> => ({
      ...mockSignInExperience,
      ...data,
    })
  ),
};
const { findDefaultSignInExperience, updateDefaultSignInExperience } = signInExperiences;

const captchaProviders = {
  findCaptchaProvider: jest.fn(),
};
const { findCaptchaProvider } = captchaProviders;

const customProfileFields = {
  findAllCustomProfileFields: jest.fn(),
};
const { findAllCustomProfileFields } = customProfileFields;

const applicationSignInExperiences = {
  safeFindSignInExperienceByApplicationId: jest.fn(),
};
const { safeFindSignInExperienceByApplicationId } = applicationSignInExperiences;

const { MockQueries } = await import('#src/test-utils/tenant.js');

const queries = new MockQueries({
  customPhrases,
  signInExperiences,
  captchaProviders,
  customProfileFields,
  applicationSignInExperiences,
});
const connectorLibrary = createConnectorLibrary(queries, {
  getMessagingClient: jest.fn(),
});

const getLogtoConnectors = jest.spyOn(connectorLibrary, 'getLogtoConnectors');

const getSelfHostedSubscription = jest.fn(async () => ({
  quota: { ...ossDefaultQuota, hideLogtoBranding: false as boolean },
}));
// Only the self-hosted entitlement reader is used by the sign-in experience library.
const subscription = { getSelfHostedSubscription } as unknown as SubscriptionLibrary;

const { createSignInExperienceLibrary, getForgotPasswordAvailability } = await import('./index.js');
const {
  validateLanguageInfo,
  removeUnavailableSocialConnectorTargets,
  getFullSignInExperience,
  getAccountCenterSsrSignInExperience,
  findCaptchaPublicConfig,
} = createSignInExperienceLibrary(
  'tenant_foo',
  queries,
  connectorLibrary,
  mockSsoConnectorLibrary,
  new WellKnownCache('foo', new TtlCache()),
  subscription
);

const getPublicSignInExperience = (signInExperience: SignInExperience) => {
  const {
    emailBlocklistPolicy: _emailBlocklistPolicy,
    forgotPasswordMethods: _forgotPasswordMethods,
    ssoBrandingBeforeEmailMatch: _ssoBrandingBeforeEmailMatch,
    crossOriginOpenerPolicy: _crossOriginOpenerPolicy,
    ...publicSignInExperience
  } = signInExperience;

  return publicSignInExperience;
};

beforeEach(() => {
  jest.clearAllMocks();
});

describe('validate language info', () => {
  it('should call findAllCustomLanguageTags', async () => {
    await validateLanguageInfo({
      autoDetect: true,
      fallbackLanguage: 'zh-CN',
    });
    expect(findAllCustomLanguageTags).toBeCalledTimes(1);
  });

  it('should pass when the language is built-in supported', async () => {
    const builtInSupportedLanguage = 'tr-TR';
    await expect(
      validateLanguageInfo({
        autoDetect: true,
        fallbackLanguage: builtInSupportedLanguage,
      })
    ).resolves.not.toThrow();
    expect(findAllCustomLanguageTags).toBeCalledTimes(1);
  });

  it('should pass when the language is custom supported', async () => {
    const customOnlySupportedLanguage = 'zh-HK';
    expect(customOnlySupportedLanguage in builtInLanguages).toBeFalsy();
    findAllCustomLanguageTags.mockResolvedValueOnce([customOnlySupportedLanguage]);
    await expect(
      validateLanguageInfo({
        autoDetect: true,
        fallbackLanguage: customOnlySupportedLanguage,
      })
    ).resolves.not.toThrow();
    expect(findAllCustomLanguageTags).toBeCalledTimes(1);
  });

  it('unsupported fallback language should fail', async () => {
    const unsupportedLanguage = 'zh-MO';
    expect(unsupportedLanguage in builtInLanguages).toBeFalsy();
    expect(allCustomLanguageTags.includes(unsupportedLanguage)).toBeFalsy();
    await expect(
      validateLanguageInfo({
        autoDetect: true,
        fallbackLanguage: unsupportedLanguage,
      })
    ).rejects.toMatchError(
      new RequestError({
        code: 'sign_in_experiences.unsupported_default_language',
        language: unsupportedLanguage,
      })
    );
  });
});

describe('remove unavailable social connector targets', () => {
  it('should remove unavailable social connector targets in sign-in experience', async () => {
    const mockSocialConnectorTargets = mockSocialConnectors.map(
      ({ metadata: { target } }) => target
    );
    findDefaultSignInExperience.mockResolvedValueOnce({
      ...mockSignInExperience,
      socialSignInConnectorTargets: mockSocialConnectorTargets,
    });
    getLogtoConnectors.mockResolvedValueOnce(mockSocialConnectors);
    expect(mockSocialConnectorTargets).toEqual([socialTarget01, socialTarget02]);
    await removeUnavailableSocialConnectorTargets();
    expect(updateDefaultSignInExperience).toBeCalledWith({
      socialSignInConnectorTargets: [socialTarget01, socialTarget02],
    });
  });
});

describe('getAccountCenterSsrSignInExperience()', () => {
  it('should return only sign-in experience color data', async () => {
    findDefaultSignInExperience.mockResolvedValueOnce(mockSignInExperience);

    await expect(getAccountCenterSsrSignInExperience()).resolves.toStrictEqual({
      color: mockSignInExperience.color,
    });
    expect(findDefaultSignInExperience).toBeCalledTimes(1);
    expect(getLogtoConnectors).not.toBeCalled();
    expect(mockSsoConnectorLibrary.getAvailableSsoConnectors).not.toBeCalled();
    expect(findCaptchaProvider).not.toBeCalled();
    expect(findAllCustomProfileFields).not.toBeCalled();
  });
});

describe('getFullSignInExperience()', () => {
  it('should return full sign-in experience', async () => {
    findDefaultSignInExperience.mockResolvedValueOnce(mockSignInExperience);
    getLogtoConnectors.mockResolvedValueOnce(mockSocialConnectors);
    mockSsoConnectorLibrary.getAvailableSsoConnectors.mockResolvedValueOnce([
      wellConfiguredSsoConnector,
    ]);
    findAllCustomProfileFields.mockResolvedValueOnce(mockCustomProfileFields);

    const fullSignInExperience = await getFullSignInExperience({ locale: 'en' });
    const connectorFactory = ssoConnectorFactories[wellConfiguredSsoConnector.providerName];

    expect(fullSignInExperience).toStrictEqual({
      ...getPublicSignInExperience(mockSignInExperience),
      socialConnectors: [],
      socialSignInConnectorTargets: ['github', 'facebook', 'wechat'],
      ssoConnectors: [
        {
          id: wellConfiguredSsoConnector.id,
          connectorName: connectorFactory.name.en,
          logo: connectorFactory.logo,
          darkLogo: connectorFactory.logoDark,
        },
      ],
      isDevelopmentTenant: false,
      googleOneTap: undefined,
      captchaConfig: undefined,
      customProfileFields: mockCustomProfileFields,
      customProfileFieldCatalog: mockCustomProfileFields,
      forgotPassword: {
        email: false,
        phone: false,
      },
    });
    expect(fullSignInExperience).not.toHaveProperty('emailBlocklistPolicy');
  });

  it('should return full sign-in experience with google one tap', async () => {
    findDefaultSignInExperience.mockResolvedValueOnce({
      ...mockSignInExperience,
      socialSignInConnectorTargets: ['github', 'facebook', 'google'],
    });
    getLogtoConnectors.mockResolvedValueOnce([mockGoogleConnector, mockGithubConnector]);
    findAllCustomProfileFields.mockResolvedValueOnce(mockCustomProfileFields);
    mockSsoConnectorLibrary.getAvailableSsoConnectors.mockResolvedValueOnce([
      wellConfiguredSsoConnector,
    ]);

    const fullSignInExperience = await getFullSignInExperience({ locale: 'en' });
    const connectorFactory = ssoConnectorFactories[wellConfiguredSsoConnector.providerName];

    expect(fullSignInExperience).toStrictEqual({
      ...getPublicSignInExperience(mockSignInExperience),
      socialConnectors: [
        { ...mockGithubConnector.metadata, id: mockGithubConnector.dbEntry.id },
        { ...mockGoogleConnector.metadata, id: mockGoogleConnector.dbEntry.id },
      ],
      socialSignInConnectorTargets: ['github', 'facebook', 'google'],
      ssoConnectors: [
        {
          id: wellConfiguredSsoConnector.id,
          connectorName: connectorFactory.name.en,
          logo: connectorFactory.logo,
          darkLogo: connectorFactory.logoDark,
        },
      ],
      isDevelopmentTenant: false,
      googleOneTap: {
        isEnabled: true,
        autoSelect: true,
        clientId: 'fake_client_id',
        connectorId: 'google',
      },
      captchaConfig: undefined,
      customProfileFields: mockCustomProfileFields,
      customProfileFieldCatalog: mockCustomProfileFields,
      forgotPassword: {
        email: false,
        phone: false,
      },
    });
  });
});

describe('getFullSignInExperience() app-level terms configuration', () => {
  beforeEach(() => {
    findDefaultSignInExperience.mockResolvedValueOnce(mockSignInExperience);
    getLogtoConnectors.mockResolvedValueOnce([]);
    findAllCustomProfileFields.mockResolvedValueOnce([]);
    mockSsoConnectorLibrary.getAvailableSsoConnectors.mockResolvedValueOnce([]);
  });

  it('should override the tenant terms links and policy with non-empty app-level values', async () => {
    safeFindSignInExperienceByApplicationId.mockResolvedValueOnce({
      isThirdParty: false,
      termsOfUseUrl: 'https://app.example.com/terms',
      privacyPolicyUrl: 'https://app.example.com/privacy',
      agreeToTermsPolicy: AgreeToTermsPolicy.Manual,
    });

    const { termsOfUseUrl, privacyPolicyUrl, agreeToTermsPolicy } = await getFullSignInExperience({
      locale: 'en',
      appId: 'app_id',
    });

    expect(termsOfUseUrl).toBe('https://app.example.com/terms');
    expect(privacyPolicyUrl).toBe('https://app.example.com/privacy');
    expect(agreeToTermsPolicy).toBe(AgreeToTermsPolicy.Manual);
  });

  it.each([null, ''])(
    'should fall back to the tenant terms links when the app-level value is %p',
    async (emptyValue) => {
      safeFindSignInExperienceByApplicationId.mockResolvedValueOnce({
        isThirdParty: false,
        termsOfUseUrl: emptyValue,
        privacyPolicyUrl: emptyValue,
        agreeToTermsPolicy: null,
      });

      const { termsOfUseUrl, privacyPolicyUrl, agreeToTermsPolicy } = await getFullSignInExperience(
        {
          locale: 'en',
          appId: 'app_id',
        }
      );

      expect(termsOfUseUrl).toBe(mockSignInExperience.termsOfUseUrl);
      expect(privacyPolicyUrl).toBe(mockSignInExperience.privacyPolicyUrl);
      expect(agreeToTermsPolicy).toBe(mockSignInExperience.agreeToTermsPolicy);
    }
  );

  it('should not apply app-level terms links for third-party apps', async () => {
    safeFindSignInExperienceByApplicationId.mockResolvedValueOnce({
      isThirdParty: true,
      termsOfUseUrl: 'https://app.example.com/terms',
      privacyPolicyUrl: 'https://app.example.com/privacy',
      agreeToTermsPolicy: AgreeToTermsPolicy.Manual,
    });

    const { termsOfUseUrl, privacyPolicyUrl, agreeToTermsPolicy } = await getFullSignInExperience({
      locale: 'en',
      appId: 'app_id',
    });

    expect(termsOfUseUrl).toBe(mockSignInExperience.termsOfUseUrl);
    expect(privacyPolicyUrl).toBe(mockSignInExperience.privacyPolicyUrl);
    expect(agreeToTermsPolicy).toBe(mockSignInExperience.agreeToTermsPolicy);
  });
});

const setIsCloud = (isCloud: boolean) => {
  // eslint-disable-next-line @silverhand/fp/no-mutation -- Switch the environment under test.
  (EnvSet.values as { isCloud: boolean }).isCloud = isCloud;
};

describe('getFullSignInExperience() showLastSignInMethod', () => {
  it.each([true, false])('returns the tenant setting (%s)', async (enabled) => {
    findDefaultSignInExperience.mockResolvedValueOnce({
      ...mockSignInExperience,
      showLastSignInMethod: enabled,
    });
    getLogtoConnectors.mockResolvedValueOnce([]);
    findAllCustomProfileFields.mockResolvedValueOnce([]);
    mockSsoConnectorLibrary.getAvailableSsoConnectors.mockResolvedValueOnce([]);

    const { showLastSignInMethod } = await getFullSignInExperience({ locale: 'en' });
    expect(showLastSignInMethod).toBe(enabled);
  });
});

describe('getFullSignInExperience() phoneCountryCodeAllowlist', () => {
  const originalAllowlist = EnvSet.values.phoneCountryCodeAllowlist;

  beforeEach(() => {
    findDefaultSignInExperience.mockResolvedValueOnce(mockSignInExperience);
    getLogtoConnectors.mockResolvedValueOnce([]);
    findAllCustomProfileFields.mockResolvedValueOnce([]);
    mockSsoConnectorLibrary.getAvailableSsoConnectors.mockResolvedValueOnce([]);
  });

  afterEach(() => {
    Reflect.set(EnvSet.values, 'phoneCountryCodeAllowlist', originalAllowlist);
    resetDevFeaturesEnabled();
  });

  it('returns the configured allowlist when dev features are enabled', async () => {
    Reflect.set(EnvSet.values, 'phoneCountryCodeAllowlist', ['86', '1']);

    await expect(getFullSignInExperience({ locale: 'en' })).resolves.toMatchObject({
      phoneCountryCodeAllowlist: ['86', '1'],
    });
  });

  it('omits the allowlist when dev features are disabled', async () => {
    Reflect.set(EnvSet.values, 'phoneCountryCodeAllowlist', ['86', '1']);
    setDevFeaturesEnabled(false);

    await expect(getFullSignInExperience({ locale: 'en' })).resolves.not.toHaveProperty(
      'phoneCountryCodeAllowlist'
    );
  });

  it('omits the allowlist when no phone codes are configured', async () => {
    Reflect.set(EnvSet.values, 'phoneCountryCodeAllowlist', []);

    await expect(getFullSignInExperience({ locale: 'en' })).resolves.not.toHaveProperty(
      'phoneCountryCodeAllowlist'
    );
  });
});

describe('getFullSignInExperience() hideLogtoBranding', () => {
  const originalIsCloud = EnvSet.values.isCloud;

  beforeEach(() => {
    findDefaultSignInExperience.mockResolvedValueOnce({
      ...mockSignInExperience,
      hideLogtoBranding: true,
    });
    getLogtoConnectors.mockResolvedValueOnce([]);
    findAllCustomProfileFields.mockResolvedValueOnce([]);
    mockSsoConnectorLibrary.getAvailableSsoConnectors.mockResolvedValueOnce([]);
  });

  afterEach(() => {
    setIsCloud(originalIsCloud);
  });

  it.each([false, true])(
    'should mask the saved value by the license outside Cloud (granted: %s)',
    async (granted) => {
      setIsCloud(false);
      getSelfHostedSubscription.mockResolvedValueOnce({
        quota: { ...ossDefaultQuota, hideLogtoBranding: granted },
      });

      const { hideLogtoBranding } = await getFullSignInExperience({ locale: 'en' });

      expect(hideLogtoBranding).toBe(granted);
    }
  );

  it('should not read the license on Cloud', async () => {
    setIsCloud(true);

    const { hideLogtoBranding } = await getFullSignInExperience({ locale: 'en' });

    expect(hideLogtoBranding).toBe(true);
    expect(getSelfHostedSubscription).not.toHaveBeenCalled();
  });
});

describe('getForgotPasswordAvailability()', () => {
  it('should return connector-based availability when forgotPasswordMethods is null', () => {
    expect(
      getForgotPasswordAvailability(
        [mockAliyunDmConnector, mockAliyunSmsConnector],
        mockSignInExperience.forgotPasswordMethods
      )
    ).toEqual({
      email: true,
      phone: true,
    });
  });

  it('should return unavailable methods when forgotPasswordMethods is empty', () => {
    expect(
      getForgotPasswordAvailability([mockAliyunDmConnector, mockAliyunSmsConnector], [])
    ).toEqual({
      email: false,
      phone: false,
    });
  });

  it('should return method-specific availability when only email is enabled', () => {
    expect(
      getForgotPasswordAvailability(
        [mockAliyunDmConnector, mockAliyunSmsConnector],
        [ForgotPasswordMethod.EmailVerificationCode]
      )
    ).toEqual({
      email: true,
      phone: false,
    });
  });
});

describe('get sso connectors', () => {
  it('should return empty array if dev feature is disabled', async () => {
    getLogtoConnectors.mockResolvedValueOnce(mockSocialConnectors);
    findDefaultSignInExperience.mockResolvedValueOnce({
      ...mockSignInExperience,
      singleSignOnEnabled: false,
    });

    const { ssoConnectors } = await getFullSignInExperience({ locale: 'en' });

    expect(mockSsoConnectorLibrary.getAvailableSsoConnectors).not.toBeCalled();

    expect(ssoConnectors).toEqual([]);
  });

  it('should return sso connectors metadata', async () => {
    getLogtoConnectors.mockResolvedValueOnce(mockSocialConnectors);
    findDefaultSignInExperience.mockResolvedValueOnce(mockSignInExperience);

    mockSsoConnectorLibrary.getAvailableSsoConnectors.mockResolvedValueOnce([
      wellConfiguredSsoConnector,
    ]);

    const { ssoConnectors } = await getFullSignInExperience({ locale: 'jp' });

    const connectorFactory = ssoConnectorFactories[wellConfiguredSsoConnector.providerName];

    expect(ssoConnectors).toEqual([
      {
        id: wellConfiguredSsoConnector.id,
        connectorName: connectorFactory.name.en,
        logo: connectorFactory.logo,
        darkLogo: connectorFactory.logoDark,
      },
    ]);
  });

  it('should include custom branding by default', async () => {
    getLogtoConnectors.mockResolvedValueOnce(mockSocialConnectors);
    findDefaultSignInExperience.mockResolvedValueOnce(mockSignInExperience);

    const displayName = 'Logto Connector';
    const logo = 'https://logto.io/custom-logo.png';
    const darkLogo = 'https://logto.io/custom-dark-logo.png';

    mockSsoConnectorLibrary.getAvailableSsoConnectors.mockResolvedValueOnce([
      {
        ...wellConfiguredSsoConnector,
        branding: {
          displayName,
          logo,
          darkLogo,
        },
      },
    ]);

    const { ssoConnectors } = await getFullSignInExperience({ locale: 'en' });

    expect(ssoConnectors).toEqual([
      {
        id: wellConfiguredSsoConnector.id,
        connectorName: displayName,
        logo,
        darkLogo,
      },
    ]);
  });

  it('should not expose custom branding when ssoBrandingBeforeEmailMatch is false', async () => {
    getLogtoConnectors.mockResolvedValueOnce(mockSocialConnectors);
    findDefaultSignInExperience.mockResolvedValueOnce({
      ...mockSignInExperience,
      ssoBrandingBeforeEmailMatch: false,
    });

    mockSsoConnectorLibrary.getAvailableSsoConnectors.mockResolvedValueOnce([
      {
        ...wellConfiguredSsoConnector,
        branding: {
          displayName: 'Logto Connector',
          logo: 'https://logto.io/custom-logo.png',
          darkLogo: 'https://logto.io/custom-dark-logo.png',
        },
      },
    ]);

    const connectorFactory = ssoConnectorFactories[wellConfiguredSsoConnector.providerName];

    const { ssoConnectors } = await getFullSignInExperience({ locale: 'en' });

    expect(ssoConnectors).toEqual([
      {
        id: wellConfiguredSsoConnector.id,
        connectorName: connectorFactory.name.en,
        logo: connectorFactory.logo,
        darkLogo: connectorFactory.logoDark,
      },
    ]);
  });
});

describe('findCaptchaPublicConfig', () => {
  it('should return captcha public config', async () => {
    findCaptchaProvider.mockResolvedValueOnce(mockCaptchaProvider);

    const captchaPublicConfig = await findCaptchaPublicConfig();

    expect(captchaPublicConfig).toEqual({
      type: CaptchaType.Turnstile,
      siteKey: 'captcha_site_key',
    });
  });

  it.each([CaptchaType.Cap, CaptchaType.FCaptcha] as const)(
    'returns the %s endpoint without the secret key',
    async (type) => {
      findCaptchaProvider.mockResolvedValueOnce({
        ...mockCaptchaProvider,
        config: {
          type,
          endpoint: 'https://cap.example.com',
          siteKey: 'captcha_site_key',
          secretKey: 'captcha_secret_key',
        },
      });

      const captchaPublicConfig = await findCaptchaPublicConfig();

      expect(captchaPublicConfig).toEqual({
        type,
        siteKey: 'captcha_site_key',
        endpoint: 'https://cap.example.com',
      });
    }
  );

  it('should return the GeeTest public config without the secret key', async () => {
    findCaptchaProvider.mockResolvedValueOnce({
      ...mockCaptchaProvider,
      config: {
        type: CaptchaType.Geetest,
        siteKey: 'captcha_id',
        secretKey: 'captcha_key',
      },
    });

    const captchaPublicConfig = await findCaptchaPublicConfig();

    expect(captchaPublicConfig).toEqual({
      type: CaptchaType.Geetest,
      siteKey: 'captcha_id',
    });
  });

  it('should return the Friendly Captcha public config without the secret key', async () => {
    findCaptchaProvider.mockResolvedValueOnce({
      ...mockCaptchaProvider,
      config: {
        type: CaptchaType.FriendlyCaptcha,
        siteKey: 'site_key',
        secretKey: 'api_key',
        apiEndpoint: FriendlyCaptchaApiEndpoint.Eu,
      },
    });

    const captchaPublicConfig = await findCaptchaPublicConfig();

    expect(captchaPublicConfig).toEqual({
      type: CaptchaType.FriendlyCaptcha,
      siteKey: 'site_key',
      apiEndpoint: FriendlyCaptchaApiEndpoint.Eu,
    });
  });

  it('should return undefined if captcha provider is not found', async () => {
    // eslint-disable-next-line unicorn/no-useless-undefined
    findCaptchaProvider.mockResolvedValueOnce(undefined);

    const captchaPublicConfig = await findCaptchaPublicConfig();

    expect(captchaPublicConfig).toBeUndefined();
  });
});

describe('forgot password methods', () => {
  it('should return connector-based methods when forgotPasswordMethods is null', async () => {
    findDefaultSignInExperience.mockResolvedValueOnce({
      ...mockSignInExperience,
      forgotPasswordMethods: null, // Test null case
    });
    getLogtoConnectors.mockResolvedValueOnce([mockAliyunDmConnector, mockAliyunSmsConnector]);
    mockSsoConnectorLibrary.getAvailableSsoConnectors.mockResolvedValueOnce([]);

    const fullSignInExperience = await getFullSignInExperience({ locale: 'en' });

    expect(fullSignInExperience.forgotPassword).toEqual({
      email: true,
      phone: true,
    });
  });

  it('should return false values when forgotPasswordMethods is null and no connectors available', async () => {
    findDefaultSignInExperience.mockResolvedValueOnce({
      ...mockSignInExperience,
      forgotPasswordMethods: null,
    });
    getLogtoConnectors.mockResolvedValueOnce([]); // No connectors
    mockSsoConnectorLibrary.getAvailableSsoConnectors.mockResolvedValueOnce([]);

    const fullSignInExperience = await getFullSignInExperience({ locale: 'en' });

    expect(fullSignInExperience.forgotPassword).toEqual({
      email: false,
      phone: false,
    });
  });
});
/* eslint-enable max-lines */

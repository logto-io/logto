import {
  AgreeToTermsPolicy,
  AlternativeSignUpIdentifier,
  CrossOriginOpenerPolicy,
  MfaFactor,
  MfaPolicy,
  SignInIdentifier,
  SignInMode,
  defaultUsernamePolicy,
  type SignInExperience,
} from '@logto/schemas';

import { sieFormDataParser, signInExperienceToUpdatedDataParser } from './parser';

const mockSignInExperience: SignInExperience = {
  tenantId: 'fake_tenant',
  id: 'foo',
  color: {
    primaryColor: '#000000',
    isDarkModeEnabled: true,
    darkPrimaryColor: '#ffffff',
  },
  branding: {
    logoUrl: 'https://logto.dev/logo.svg',
  },
  hideLogtoBranding: false,
  showLastSignInMethod: false,
  termsOfUseUrl: null,
  privacyPolicyUrl: null,
  languageInfo: {
    autoDetect: true,
    fallbackLanguage: 'en',
  },
  signUp: {
    identifiers: [SignInIdentifier.Username],
    secondaryIdentifiers: [],
    password: true,
    verify: false,
  },
  signIn: {
    methods: [
      {
        identifier: SignInIdentifier.Username,
        password: true,
        verificationCode: false,
        isPasswordPrimary: true,
      },
    ],
  },
  socialSignInConnectorTargets: [],
  signInMode: SignInMode.SignInAndRegister,
  customCss: null,
  customContent: {},
  agreeToTermsPolicy: AgreeToTermsPolicy.Automatic,
  customUiAssets: null,
  customUiCsp: {},
  crossOriginOpenerPolicy: CrossOriginOpenerPolicy.UnsafeNone,
  passwordPolicy: {},
  passwordExpiration: {
    enabled: false,
  },
  usernamePolicy: defaultUsernamePolicy,
  mfa: {
    policy: MfaPolicy.Mandatory,
    factors: [MfaFactor.TOTP],
  },
  adaptiveMfa: {
    enabled: true,
  },
  trustedDevice: {},
  singleSignOnEnabled: false,
  ssoBrandingBeforeEmailMatch: true,
  socialSignIn: {},
  supportEmail: null,
  supportWebsiteUrl: null,
  unknownSessionRedirectUrl: null,
  captchaPolicy: {},
  sentinelPolicy: {},
  verificationCodePolicy: {},
  emailBlocklistPolicy: {},
  forgotPasswordMethods: null,
  passkeySignIn: {
    enabled: false,
    showPasskeyButton: false,
    allowAutofill: false,
  },
  signUpProfileFields: null,
};

describe('sign-in experience parser', () => {
  it('gives the terms language switch a stable default for legacy settings', () => {
    const formData = sieFormDataParser.fromSignInExperience(mockSignInExperience);
    expect(formData.languageInfo).toEqual({
      ...mockSignInExperience.languageInfo,
      appendUiLocalesToTermsUrls: false,
    });
  });

  it('preserves an enabled terms language switch after saving', () => {
    const languageInfo = { ...mockSignInExperience.languageInfo, appendUiLocalesToTermsUrls: true };
    const formData = sieFormDataParser.fromSignInExperience({
      ...mockSignInExperience,
      languageInfo,
    });
    expect(sieFormDataParser.toSignInExperience(formData).languageInfo).toEqual(languageInfo);
  });

  it('round-trips the last sign-in method setting', () => {
    const formData = sieFormDataParser.fromSignInExperience(mockSignInExperience);
    expect(formData.showLastSignInMethod).toBe(false);
    const payload = sieFormDataParser.toSignInExperience({
      ...formData,
      showLastSignInMethod: true,
    });
    expect(payload.showLastSignInMethod).toBe(true);
  });

  it('normalizes missing Custom UI CSP into stable form defaults', () => {
    const formData = sieFormDataParser.fromSignInExperience({
      ...mockSignInExperience,
      customUiCsp: undefined as never,
    });

    expect(formData.customUiCsp).toEqual({
      scriptSrc: [],
      connectSrc: [],
    });
  });

  it('strips empty Custom UI CSP directive arrays before submit', () => {
    const formData = sieFormDataParser.fromSignInExperience(mockSignInExperience);

    const payload = sieFormDataParser.toSignInExperience(
      {
        ...formData,
        customUiCsp: {
          scriptSrc: [' ', ' https://scripts.example.com '],
          connectSrc: [''],
        },
      },
      { isCustomUiCspEnabled: true }
    );

    expect(payload.customUiCsp).toEqual({
      scriptSrc: ['https://scripts.example.com'],
    });
  });

  it('omits Custom UI CSP when the feature is not enabled for the current tenant', () => {
    const formData = sieFormDataParser.fromSignInExperience({
      ...mockSignInExperience,
      customUiCsp: {
        scriptSrc: ['https://scripts.example.com'],
      },
    });

    const submitPayload = sieFormDataParser.toSignInExperience(formData, {
      isCustomUiCspEnabled: false,
    });
    const comparePayload = signInExperienceToUpdatedDataParser(mockSignInExperience, {
      isCustomUiCspEnabled: false,
    });

    expect(submitPayload).not.toHaveProperty('customUiCsp');
    expect(comparePayload).not.toHaveProperty('customUiCsp');
  });

  it('round-trips Custom UI CSP values through form and compare payloads', () => {
    const customUiCsp = {
      scriptSrc: ['https://scripts.example.com'],
      connectSrc: ['https://api.example.com', 'wss://events.example.com'],
    };
    const formData = sieFormDataParser.fromSignInExperience({
      ...mockSignInExperience,
      customUiCsp,
    });

    expect(formData.customUiCsp).toEqual(customUiCsp);
    expect(
      sieFormDataParser.toSignInExperience(formData, { isCustomUiCspEnabled: true }).customUiCsp
    ).toEqual(customUiCsp);
    expect(
      signInExperienceToUpdatedDataParser(
        {
          ...mockSignInExperience,
          customUiCsp,
        },
        { isCustomUiCspEnabled: true }
      ).customUiCsp
    ).toEqual(customUiCsp);
  });

  it('omits the Cross-Origin-Opener-Policy when Bring your UI is not enabled', () => {
    const signInExperience = {
      ...mockSignInExperience,
      crossOriginOpenerPolicy: CrossOriginOpenerPolicy.SameOrigin,
    };
    const formData = sieFormDataParser.fromSignInExperience(signInExperience);

    expect(sieFormDataParser.toSignInExperience(formData)).not.toHaveProperty(
      'crossOriginOpenerPolicy'
    );
    expect(signInExperienceToUpdatedDataParser(signInExperience)).not.toHaveProperty(
      'crossOriginOpenerPolicy'
    );
  });

  it('round-trips the Cross-Origin-Opener-Policy when Bring your UI is enabled', () => {
    const signInExperience = {
      ...mockSignInExperience,
      crossOriginOpenerPolicy: CrossOriginOpenerPolicy.SameOriginAllowPopups,
    };
    const formData = sieFormDataParser.fromSignInExperience(signInExperience);

    expect(formData.crossOriginOpenerPolicy).toBe(CrossOriginOpenerPolicy.SameOriginAllowPopups);
    expect(
      sieFormDataParser.toSignInExperience(formData, { isCustomUiCspEnabled: true })
        .crossOriginOpenerPolicy
    ).toBe(CrossOriginOpenerPolicy.SameOriginAllowPopups);
    expect(
      signInExperienceToUpdatedDataParser(signInExperience, { isCustomUiCspEnabled: true })
        .crossOriginOpenerPolicy
    ).toBe(CrossOriginOpenerPolicy.SameOriginAllowPopups);
  });

  it('should omit adaptive mfa from sign-up and sign-in page data', () => {
    const formData = sieFormDataParser.fromSignInExperience(mockSignInExperience);

    expect(formData).not.toHaveProperty('adaptiveMfa');

    const submitPayload = sieFormDataParser.toSignInExperience(formData);

    expect(submitPayload).not.toHaveProperty('adaptiveMfa');

    const comparePayload = signInExperienceToUpdatedDataParser(mockSignInExperience);

    expect(comparePayload).not.toHaveProperty('adaptiveMfa');
  });

  it('should omit usernamePolicy from sign-up and sign-in page data (modal-owned)', () => {
    const formData = sieFormDataParser.fromSignInExperience(mockSignInExperience);

    expect(formData).not.toHaveProperty('usernamePolicy');

    const submitPayload = sieFormDataParser.toSignInExperience(formData);

    expect(submitPayload).not.toHaveProperty('usernamePolicy');

    const comparePayload = signInExperienceToUpdatedDataParser(mockSignInExperience);

    expect(comparePayload).not.toHaveProperty('usernamePolicy');
  });

  it('should map createAccountEnabled and customCss when building payload', () => {
    const formData = sieFormDataParser.fromSignInExperience(mockSignInExperience);

    const signInOnlyPayload = sieFormDataParser.toSignInExperience({
      ...formData,
      createAccountEnabled: false,
      customCss: '',
    });

    expect(signInOnlyPayload.signInMode).toBe(SignInMode.SignIn);
    expect(signInOnlyPayload.customCss).toBeNull();

    const registerPayload = sieFormDataParser.toSignInExperience({
      ...formData,
      createAccountEnabled: true,
      customCss: 'body { color: red; }',
    });

    expect(registerPayload.signInMode).toBe(SignInMode.SignInAndRegister);
    expect(registerPayload.customCss).toBe('body { color: red; }');
  });

  it('should preserve legacy null sign-up profile fields until explicitly configured', () => {
    const formData = sieFormDataParser.fromSignInExperience(mockSignInExperience);

    expect(formData.signUpProfileFields).toEqual([]);
    expect(formData.hasConfiguredSignUpProfileFields).toBe(false);
    expect(sieFormDataParser.toSignInExperience(formData).signUpProfileFields).toBeNull();

    expect(
      sieFormDataParser.toSignInExperience({
        ...formData,
        hasConfiguredSignUpProfileFields: true,
      }).signUpProfileFields
    ).toEqual([]);
  });

  it('should keep explicitly configured empty sign-up profile fields as an empty array', () => {
    const formData = sieFormDataParser.fromSignInExperience({
      ...mockSignInExperience,
      signUpProfileFields: [],
    });

    expect(formData.hasConfiguredSignUpProfileFields).toBe(true);
    expect(sieFormDataParser.toSignInExperience(formData).signUpProfileFields).toEqual([]);
  });

  it('should omit hideLogtoBranding from payloads where it is unavailable', () => {
    const formData = sieFormDataParser.fromSignInExperience(mockSignInExperience);

    const payload = sieFormDataParser.toSignInExperience(formData, {
      isHideLogtoBrandingAvailable: false,
    });

    expect(payload).not.toHaveProperty('hideLogtoBranding');
  });

  it('should convert merged sign-up identifiers back to sign-up schema', () => {
    const formData = sieFormDataParser.fromSignInExperience(mockSignInExperience);

    const payload = sieFormDataParser.toSignInExperience({
      ...formData,
      signUp: {
        ...formData.signUp,
        identifiers: [
          { identifier: AlternativeSignUpIdentifier.EmailOrPhone },
          { identifier: SignInIdentifier.Email },
          { identifier: SignInIdentifier.Username },
        ],
      },
    });

    expect(payload.signUp.identifiers).toEqual([SignInIdentifier.Email, SignInIdentifier.Phone]);
    expect(payload.signUp.secondaryIdentifiers).toEqual([
      { identifier: SignInIdentifier.Email, verify: true },
      { identifier: SignInIdentifier.Username },
    ]);
  });

  it('should backfill missing secondaryIdentifiers in compare payload', () => {
    const comparePayload = signInExperienceToUpdatedDataParser({
      ...mockSignInExperience,
      signUp: {
        identifiers: [SignInIdentifier.Username],
        password: true,
        verify: false,
      },
    });

    expect(comparePayload.signUp.secondaryIdentifiers).toEqual([]);
  });

  it('should keep null and empty sign-up profile fields distinct in compare payloads', () => {
    expect(
      signInExperienceToUpdatedDataParser(mockSignInExperience).signUpProfileFields
    ).toBeNull();
    expect(
      signInExperienceToUpdatedDataParser({
        ...mockSignInExperience,
        signUpProfileFields: [],
      }).signUpProfileFields
    ).toEqual([]);
  });

  it('should omit hideLogtoBranding from compare payloads where it is unavailable', () => {
    const comparePayload = signInExperienceToUpdatedDataParser(mockSignInExperience, {
      isHideLogtoBrandingAvailable: false,
    });

    expect(comparePayload).not.toHaveProperty('hideLogtoBranding');
  });

  it('should support legacy social and passkey data defaults', () => {
    const formData = sieFormDataParser.fromSignInExperience({
      ...mockSignInExperience,
      socialSignIn: undefined as never,
      passkeySignIn: undefined as never,
    });

    expect(formData.socialSignIn).toEqual({
      automaticAccountLinking: false,
      skipRequiredIdentifiers: false,
    });
    expect(formData.passkeySignIn).toEqual({
      enabled: false,
      showPasskeyButton: true,
      allowAutofill: true,
    });
  });

  it('should throw on invalid primary sign-up identifiers', () => {
    expect(() =>
      sieFormDataParser.fromSignInExperience({
        ...mockSignInExperience,
        signUp: {
          identifiers: [SignInIdentifier.Username, SignInIdentifier.Email],
          password: true,
          verify: false,
          secondaryIdentifiers: [],
        },
      })
    ).toThrow('Invalid identifiers in the sign up settings.');
  });
});

import { AgreeToTermsPolicy } from '@logto/schemas';

import { mockEnv, resetMockEnv, type EnvTestUtils } from '@/test-utils/env';

import {
  type ApplicationSignInExperienceForm,
  formatFormToSubmitData,
  getInitialApplicationColor,
  hasAppLevelOverrides,
} from './utils';

jest.mock('@/consts/env', () => jest.requireActual<EnvTestUtils>('@/test-utils/env').mockEnvModule);

const baseFormData: ApplicationSignInExperienceForm = {
  tenantId: 'tenant_id',
  applicationId: 'application_id',
  color: {},
  branding: {},
  customCss: null,
  termsOfUseUrl: 'https://example.com/terms',
  privacyPolicyUrl: 'https://example.com/privacy',
  agreeToTermsPolicy: AgreeToTermsPolicy.Manual,
  displayName: null,
  isAppLevelSieEnabled: true,
};

const tenantColor = {
  primaryColor: '#123456',
  darkPrimaryColor: '#abcdef',
  isDarkModeEnabled: true,
};
const seededColor = getInitialApplicationColor(tenantColor);

describe('formatFormToSubmitData', () => {
  beforeEach(() => {
    mockEnv({ isDevFeaturesEnabled: true });
  });

  afterEach(resetMockEnv);

  it('keeps terms links when the app-level sign-in experience is enabled', () => {
    expect(formatFormToSubmitData(baseFormData, false)).toMatchObject({
      termsOfUseUrl: baseFormData.termsOfUseUrl,
      privacyPolicyUrl: baseFormData.privacyPolicyUrl,
      agreeToTermsPolicy: AgreeToTermsPolicy.Manual,
    });
  });

  it('clears app-level settings including terms links when disabled with dev features enabled', () => {
    expect(formatFormToSubmitData({ ...baseFormData, isAppLevelSieEnabled: false }, false)).toEqual(
      {
        displayName: baseFormData.displayName,
        color: {},
        branding: {},
        customCss: '',
        termsOfUseUrl: '',
        privacyPolicyUrl: '',
        agreeToTermsPolicy: null,
      }
    );
  });

  it('does not clear terms settings when dev features are disabled', () => {
    mockEnv({ isDevFeaturesEnabled: false });

    expect(formatFormToSubmitData({ ...baseFormData, isAppLevelSieEnabled: false }, false)).toEqual(
      {
        displayName: baseFormData.displayName,
        color: {},
        branding: {},
        customCss: '',
        termsOfUseUrl: baseFormData.termsOfUseUrl,
        privacyPolicyUrl: baseFormData.privacyPolicyUrl,
      }
    );
  });

  it('does not submit the agreement policy when dev features are disabled', () => {
    mockEnv({ isDevFeaturesEnabled: false });

    expect(formatFormToSubmitData(baseFormData, false)).not.toHaveProperty('agreeToTermsPolicy');
  });

  it('does not submit the agreement policy for third-party applications', () => {
    expect(formatFormToSubmitData(baseFormData, true)).not.toHaveProperty('agreeToTermsPolicy');
  });

  it('clears a seeded tenant color instead of persisting it as an app-level override', () => {
    const result = formatFormToSubmitData(
      { ...baseFormData, color: seededColor, seededColor },
      false
    );

    expect(result.color).toEqual({});
    expect(result).not.toHaveProperty('seededColor');
  });

  it('keeps a customized app color', () => {
    const color = { primaryColor: '#654321', darkPrimaryColor: tenantColor.darkPrimaryColor };

    expect(formatFormToSubmitData({ ...baseFormData, color, seededColor }, false).color).toEqual(
      color
    );
  });

  it('does not clear the color when dev features are disabled', () => {
    mockEnv({ isDevFeaturesEnabled: false });

    expect(
      formatFormToSubmitData({ ...baseFormData, color: seededColor, seededColor }, false).color
    ).toEqual(seededColor);
  });

  it('does not clear the color for third-party applications', () => {
    expect(
      formatFormToSubmitData({ ...baseFormData, color: seededColor, seededColor }, true).color
    ).toEqual(seededColor);
  });
});

describe('getInitialApplicationColor', () => {
  it('uses the tenant primary colors without the dark mode flag', () => {
    expect(
      getInitialApplicationColor({
        ...tenantColor,
      })
    ).toEqual({ primaryColor: '#123456', darkPrimaryColor: '#abcdef' });
  });
});

describe('hasAppLevelOverrides', () => {
  const emptyOverrides = {
    color: {},
    branding: {},
    customCss: null,
    termsOfUseUrl: '',
    privacyPolicyUrl: null,
    agreeToTermsPolicy: null,
  };

  beforeEach(() => {
    mockEnv({ isDevFeaturesEnabled: true });
  });

  afterEach(resetMockEnv);

  it('returns false when every setting is empty', () => {
    expect(hasAppLevelOverrides(emptyOverrides)).toBe(false);
  });

  it.each([
    { color: { primaryColor: '#123456' } },
    { branding: { logoUrl: 'https://example.com/logo.png' } },
    { customCss: 'body {}' },
    { termsOfUseUrl: 'https://example.com/terms' },
    { privacyPolicyUrl: 'https://example.com/privacy' },
    { agreeToTermsPolicy: AgreeToTermsPolicy.Automatic },
  ])('returns true for %o', (override) => {
    expect(hasAppLevelOverrides({ ...emptyOverrides, ...override })).toBe(true);
  });

  it('ignores terms settings when dev features are disabled', () => {
    mockEnv({ isDevFeaturesEnabled: false });

    expect(
      hasAppLevelOverrides({ ...emptyOverrides, termsOfUseUrl: 'https://example.com/terms' })
    ).toBe(false);
  });
});

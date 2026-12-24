import { AgreeToTermsPolicy } from '@logto/schemas';

import {
  type ApplicationSignInExperienceForm,
  formatFormToSubmitData,
  getInitialApplicationColor,
  hasAppLevelOverrides,
} from './utils';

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
const inheritedColor = getInitialApplicationColor(tenantColor);

describe('formatFormToSubmitData', () => {
  it('keeps terms links when the app-level sign-in experience is enabled', () => {
    expect(formatFormToSubmitData(baseFormData, false)).toMatchObject({
      termsOfUseUrl: baseFormData.termsOfUseUrl,
      privacyPolicyUrl: baseFormData.privacyPolicyUrl,
      agreeToTermsPolicy: AgreeToTermsPolicy.Manual,
    });
  });

  it('clears app-level settings including terms links when disabled', () => {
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

  it('does not submit the agreement policy for third-party applications', () => {
    expect(formatFormToSubmitData(baseFormData, true)).not.toHaveProperty('agreeToTermsPolicy');
  });

  it('does not persist inherited tenant colors as an app-level override', () => {
    const result = formatFormToSubmitData(
      { ...baseFormData, color: inheritedColor },
      false,
      inheritedColor
    );

    expect(result.color).toEqual({});
  });

  it('keeps a customized app color', () => {
    const color = { primaryColor: '#654321', darkPrimaryColor: tenantColor.darkPrimaryColor };

    expect(formatFormToSubmitData({ ...baseFormData, color }, false, inheritedColor).color).toEqual(
      color
    );
  });

  it('does not clear the color for third-party applications', () => {
    expect(
      formatFormToSubmitData({ ...baseFormData, color: inheritedColor }, true, inheritedColor).color
    ).toEqual(inheritedColor);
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
});

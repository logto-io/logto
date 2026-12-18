import { AgreeToTermsPolicy } from '@logto/schemas';

import { mockEnv, resetMockEnv, type EnvTestUtils } from '@/test-utils/env';

import {
  type ApplicationSignInExperienceForm,
  formatFormToSubmitData,
  getInitialApplicationColor,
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
});

describe('getInitialApplicationColor', () => {
  it('uses the tenant primary colors without the dark mode flag', () => {
    expect(
      getInitialApplicationColor({
        primaryColor: '#123456',
        darkPrimaryColor: '#abcdef',
        isDarkModeEnabled: true,
      })
    ).toEqual({ primaryColor: '#123456', darkPrimaryColor: '#abcdef' });
  });
});

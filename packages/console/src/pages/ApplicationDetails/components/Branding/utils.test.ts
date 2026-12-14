import { AgreeToTermsPolicy } from '@logto/schemas';

import { type ApplicationSignInExperienceForm, formatFormToSubmitData } from './utils';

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
  it('keeps terms links when the app-level sign-in experience is enabled', () => {
    expect(formatFormToSubmitData(baseFormData)).toMatchObject({
      termsOfUseUrl: baseFormData.termsOfUseUrl,
      privacyPolicyUrl: baseFormData.privacyPolicyUrl,
      agreeToTermsPolicy: AgreeToTermsPolicy.Manual,
    });
  });

  it('clears app-level settings including terms links when disabled', () => {
    expect(formatFormToSubmitData({ ...baseFormData, isAppLevelSieEnabled: false })).toEqual({
      displayName: baseFormData.displayName,
      color: {},
      branding: {},
      customCss: '',
      termsOfUseUrl: '',
      privacyPolicyUrl: '',
      agreeToTermsPolicy: null,
    });
  });
});

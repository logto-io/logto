import { type ApplicationSignInExperience } from '@logto/schemas';

import { removeFalsyValues } from '@/utils/object';

export type ApplicationSignInExperienceForm = ApplicationSignInExperience & {
  /**
   * Used to determine if the application enables the app-level sign-in experience override.
   * Only effective for non-third-party applications.
   */
  isAppLevelSieEnabled: boolean;
};

/**
 * Format the form data to match the API request body
 * - Omit `applicationId` and `tenantId` from the request body
 * - Remove the empty `logoUrl` and `darkLogoUrl` fields in the `branding` object
 **/
export const formatFormToSubmitData = (
  data: ApplicationSignInExperienceForm
): Omit<ApplicationSignInExperience, 'applicationId' | 'tenantId'> => {
  const {
    branding,
    color,
    customCss,
    applicationId,
    tenantId,
    isAppLevelSieEnabled,
    agreeToTermsPolicy,
    ...rest
  } = data;

  return {
    ...rest,
    ...(isAppLevelSieEnabled
      ? {
          color,
          branding: removeFalsyValues(branding),
          customCss,
          agreeToTermsPolicy: agreeToTermsPolicy ?? null,
        }
      : {
          color: {},
          branding: {},
          customCss: '',
          termsOfUseUrl: '',
          privacyPolicyUrl: '',
          agreeToTermsPolicy: null,
        }),
  };
};

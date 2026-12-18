import {
  type ApplicationSignInExperience,
  type ApplicationSignInExperienceCreate,
} from '@logto/schemas';

import { isDevFeaturesEnabled } from '@/consts/env';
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
  data: ApplicationSignInExperienceForm,
  isThirdParty: boolean
): ApplicationSignInExperienceCreate => {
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
  const shouldSubmitTerms = isDevFeaturesEnabled && !isThirdParty;

  return {
    ...rest,
    ...(isAppLevelSieEnabled
      ? {
          color,
          branding: removeFalsyValues(branding),
          customCss,
          ...(shouldSubmitTerms && { agreeToTermsPolicy: agreeToTermsPolicy ?? null }),
        }
      : {
          color: {},
          branding: {},
          customCss: '',
          ...(shouldSubmitTerms && {
            termsOfUseUrl: '',
            privacyPolicyUrl: '',
            agreeToTermsPolicy: null,
          }),
        }),
  };
};

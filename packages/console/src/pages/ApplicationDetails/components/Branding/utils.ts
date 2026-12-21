import {
  type Color,
  type ApplicationSignInExperience,
  type ApplicationSignInExperienceCreate,
  type PartialColor,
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

export const getInitialApplicationColor = (color: Color): PartialColor => {
  const { primaryColor, darkPrimaryColor } = color;

  return { primaryColor, darkPrimaryColor };
};

/**
 * Format the form data to match the API request body
 * - Omit `applicationId` and `tenantId` from the request body
 * - Remove the empty `logoUrl` and `darkLogoUrl` fields in the `branding` object
 **/
export const formatFormToSubmitData = (
  data: ApplicationSignInExperienceForm,
  isThirdParty: boolean,
  tenantColor?: Color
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
  // App-level terms configuration is still in development.
  const shouldSubmitTerms = isDevFeaturesEnabled && !isThirdParty;
  // App-level terms configuration is still in development.
  const shouldInheritTenantColor =
    isDevFeaturesEnabled &&
    !isThirdParty &&
    tenantColor !== undefined &&
    color.primaryColor === tenantColor.primaryColor &&
    color.darkPrimaryColor === tenantColor.darkPrimaryColor;

  return {
    ...rest,
    ...(isAppLevelSieEnabled
      ? {
          color: shouldInheritTenantColor ? {} : color,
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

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
  /** Only set when the form filled in the colors for an app without saved colors. */
  seededColor?: PartialColor;
};

export const getInitialApplicationColor = (color: Color): PartialColor => {
  const { primaryColor, darkPrimaryColor } = color;

  return { primaryColor, darkPrimaryColor };
};

/**
 * The app-level sign-in experience has no stored on/off state: it is on when any override is set.
 */
export const hasAppLevelOverrides = ({
  branding,
  color,
  customCss,
  termsOfUseUrl,
  privacyPolicyUrl,
  agreeToTermsPolicy,
}: Partial<ApplicationSignInExperience>): boolean =>
  [
    ...Object.values(branding ?? {}),
    ...Object.values(color ?? {}),
    customCss,
    // App-level terms configuration is still in development.
    ...(isDevFeaturesEnabled ? [termsOfUseUrl, privacyPolicyUrl, agreeToTermsPolicy] : []),
  ].some(Boolean);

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
    seededColor,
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
    seededColor !== undefined &&
    color.primaryColor === seededColor.primaryColor &&
    color.darkPrimaryColor === seededColor.darkPrimaryColor;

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

/**
 * Whether the switch is on with nothing customized. Saving in this state would turn it back off.
 */
export const isMissingAppLevelOverrides = (
  data: ApplicationSignInExperienceForm,
  isThirdParty: boolean
): boolean =>
  // App-level terms configuration is still in development.
  isDevFeaturesEnabled &&
  !isThirdParty &&
  data.isAppLevelSieEnabled &&
  !hasAppLevelOverrides(formatFormToSubmitData(data, isThirdParty));

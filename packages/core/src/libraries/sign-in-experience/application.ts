import type {
  Application,
  ApplicationSignInExperience,
  PartialColor,
  SignInExperience,
} from '@logto/schemas';
import type { Nullable } from '@silverhand/essentials';

export type SignInExperienceOverride = Partial<
  Omit<SignInExperience, 'color'> & { color: PartialColor }
>;

/**
 * Build the app-level sign-in experience override for first-party applications.
 */
export const buildApplicationSignInExperienceOverride = (
  applicationSignInExperience: Nullable<
    ApplicationSignInExperience & Pick<Application, 'isThirdParty'>
  >
): SignInExperienceOverride => {
  if (!applicationSignInExperience || applicationSignInExperience.isThirdParty) {
    return {};
  }

  const { branding, color, customCss, termsOfUseUrl, privacyPolicyUrl, agreeToTermsPolicy } =
    applicationSignInExperience;

  return {
    branding,
    color,
    ...(customCss && { customCss }),
    ...(termsOfUseUrl && { termsOfUseUrl }),
    ...(privacyPolicyUrl && { privacyPolicyUrl }),
    ...(agreeToTermsPolicy && { agreeToTermsPolicy }),
  };
};

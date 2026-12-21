import type {
  Application,
  ApplicationSignInExperience,
  PartialColor,
  SignInExperience,
} from '@logto/schemas';
import type { Nullable } from '@silverhand/essentials';

import { EnvSet } from '#src/env-set/index.js';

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
    // Guard app-level terms configuration as part of the app-level sign-in experience.
    // Removing this guard will start showing previously saved first-party terms URLs on the
    // sign-in page. Mention that in the release changeset.
    ...(EnvSet.values.isDevFeaturesEnabled && {
      ...(termsOfUseUrl && { termsOfUseUrl }),
      ...(privacyPolicyUrl && { privacyPolicyUrl }),
      ...(agreeToTermsPolicy && { agreeToTermsPolicy }),
    }),
  };
};

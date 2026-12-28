import { EnvSet } from '#src/env-set/index.js';

export const getEffectivePhoneCountryCodeAllowlist = (): string[] => {
  // Dev feature: phone verification code country code allowlist.
  return EnvSet.values.isDevFeaturesEnabled ? EnvSet.values.phoneCountryCodeAllowlist : [];
};

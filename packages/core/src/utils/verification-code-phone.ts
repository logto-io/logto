import { PhoneNumberParser } from '@logto/shared/universal';

import { EnvSet } from '#src/env-set/index.js';
import RequestError from '#src/errors/RequestError/index.js';

export const getEffectivePhoneCountryCodeAllowlist = (): string[] => {
  // Dev feature: phone verification code country code allowlist.
  return EnvSet.values.isDevFeaturesEnabled ? EnvSet.values.phoneCountryCodeAllowlist : [];
};

export const assertPhoneNumberAllowedForVerificationCode = (phone: string): void => {
  const allowlist = getEffectivePhoneCountryCodeAllowlist();

  if (allowlist.length === 0) {
    return;
  }

  const { countryCode: countryCallingCode } = new PhoneNumberParser(phone);

  if (!countryCallingCode || !allowlist.includes(countryCallingCode)) {
    throw new RequestError({
      code: 'verification_code.phone_number_not_allowed',
      status: 422,
    });
  }
};

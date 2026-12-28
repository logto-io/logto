import { SignInIdentifier } from '@logto/schemas';

import { usePhoneCountryCodeAllowlist } from '@/hooks/use-sie';
import { validatePhone } from '@/utils/form';

/**
 * Whether the given phone identifier is known to be rejected by the current country code
 * allowlist. Sign-in surfaces use this to hide verification-code entry points that cannot succeed.
 */
const useIsPhoneNumberDisallowed = (
  type: SignInIdentifier | undefined,
  value: string | undefined
) => {
  const phoneCountryCodeAllowlist = usePhoneCountryCodeAllowlist();

  if (type !== SignInIdentifier.Phone || !value || phoneCountryCodeAllowlist.length === 0) {
    return false;
  }

  return validatePhone(value, phoneCountryCodeAllowlist) === 'phone_number_not_allowed';
};

export default useIsPhoneNumberDisallowed;

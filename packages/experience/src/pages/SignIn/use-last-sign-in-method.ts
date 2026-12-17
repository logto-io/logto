import { browserSupportsWebAuthn } from '@simplewebauthn/browser';
import { useContext, useMemo } from 'react';

import PageContext from '@/Providers/PageContextProvider/PageContext';
import { isDevFeaturesEnabled } from '@/constants/env';
import type { useSieMethods } from '@/hooks/use-sie';
import { getLastSignInMethod } from '@/utils/last-sign-in-method';

const useLastSignInMethod = ({
  signInMethods,
  socialConnectors,
  singleSignOnEnabled,
  passkeySignIn,
}: ReturnType<typeof useSieMethods>) => {
  const { experienceSettings, isPreview } = useContext(PageContext);

  // Passkeys are also available via autofill when the standalone button is hidden.
  const supportsPasskey = Boolean(passkeySignIn?.enabled && browserSupportsWebAuthn());
  const optionCount =
    signInMethods.length +
    socialConnectors.length +
    Number(Boolean(singleSignOnEnabled)) +
    Number(supportsPasskey);

  // Last sign-in method
  const enabled =
    isDevFeaturesEnabled &&
    experienceSettings?.showLastSignInMethod &&
    !isPreview &&
    optionCount > 1;
  const method = useMemo(() => (enabled ? getLastSignInMethod() : undefined), [enabled]);

  if (method?.type === 'passkey' && !supportsPasskey) {
    return;
  }

  if (
    method?.type === 'identifier' &&
    !signInMethods.some(({ identifier }) => identifier === method.identifier)
  ) {
    return;
  }

  return method;
};

export default useLastSignInMethod;

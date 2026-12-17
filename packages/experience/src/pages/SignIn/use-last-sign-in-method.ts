import { browserSupportsWebAuthn } from '@simplewebauthn/browser';
import { useContext, useMemo, useState } from 'react';

import PageContext from '@/Providers/PageContextProvider/PageContext';
import { isDevFeaturesEnabled } from '@/constants/env';
import type { useSieMethods } from '@/hooks/use-sie';
import { getLastSignInMethod, saveLastSignInMethod } from '@/utils/last-sign-in-method';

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
  const [forgotten, setForgotten] = useState(false);
  const method = useMemo(() => (enabled ? getLastSignInMethod() : undefined), [enabled]);

  if (!method || forgotten) {
    return;
  }

  if (
    (method.type === 'passkey' &&
      (!supportsPasskey || (!passkeySignIn?.showPasskeyButton && signInMethods.length === 0))) ||
    (method.type === 'identifier' &&
      !signInMethods.some(({ identifier }) => identifier === method.identifier)) ||
    (method.type === 'social' && !socialConnectors.some(({ id }) => id === method.connectorId)) ||
    (method.type === 'sso' && !singleSignOnEnabled)
  ) {
    return;
  }

  return {
    method,
    forget: () => {
      saveLastSignInMethod(null);
      setForgotten(true);
    },
  };
};

export default useLastSignInMethod;

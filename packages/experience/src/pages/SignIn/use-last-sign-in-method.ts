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

  const identifiers = new Set(signInMethods.map(({ identifier }) => identifier));
  // Without a button, passkeys need a field for autofill or identifier-first sign-in.
  const hasPasskeyOption = Boolean(
    passkeySignIn?.enabled &&
      browserSupportsWebAuthn() &&
      (identifiers.size > 0 || passkeySignIn.showPasskeyButton)
  );
  const optionCount =
    identifiers.size +
    socialConnectors.length +
    Number(Boolean(singleSignOnEnabled)) +
    Number(hasPasskeyOption);

  // Last sign-in method
  const enabled =
    isDevFeaturesEnabled &&
    experienceSettings?.showLastSignInMethod &&
    !isPreview &&
    optionCount > 1;
  const method = useMemo(() => (enabled ? getLastSignInMethod() : undefined), [enabled]);

  if (
    (method?.type === 'passkey' && !hasPasskeyOption) ||
    (method?.type === 'identifier' && !identifiers.has(method.identifier)) ||
    (method?.type === 'social' && !socialConnectors.some(({ id }) => id === method.connectorId)) ||
    (method?.type === 'sso' && !singleSignOnEnabled)
  ) {
    return;
  }

  return method;
};

export default useLastSignInMethod;

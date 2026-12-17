import { isLanguageTag } from '@logto/language-kit';
import { VerificationType } from '@logto/schemas';
import { browserSupportsWebAuthn } from '@simplewebauthn/browser';
import { useContext, useMemo } from 'react';
import { useTranslation } from 'react-i18next';

import PageContext from '@/Providers/PageContextProvider/PageContext';
import SingleSignOnFormModeContext from '@/Providers/SingleSignOnFormModeContextProvider/SingleSignOnFormModeContext';
import { useSieMethods } from '@/hooks/use-sie';
import { identifierInputPlaceholderMap } from '@/utils/form';
import { getLastSignInMethod } from '@/utils/last-sign-in-method';

import styles from './index.module.scss';

const LastSignInMethod = () => {
  const { t, i18n } = useTranslation();
  const { isPreview } = useContext(PageContext);
  const { showSingleSignOnForm } = useContext(SingleSignOnFormModeContext);
  const { signInMethods, socialConnectors, singleSignOnEnabled, passkeySignIn } = useSieMethods();
  const method = useMemo(getLastSignInMethod, []);

  if (isPreview || showSingleSignOnForm || !method) {
    return null;
  }

  const getMethodName = () => {
    if (typeof method === 'object') {
      const connector = socialConnectors.find(({ id }) => id === method.socialConnectorId);
      const language = isLanguageTag(i18n.language) ? i18n.language : 'en';
      return connector?.name[language] ?? connector?.name.en;
    }

    if (method === VerificationType.EnterpriseSso) {
      return singleSignOnEnabled && t('action.single_sign_on');
    }

    if (method === VerificationType.SignInPasskey) {
      return (
        passkeySignIn?.enabled &&
        passkeySignIn.showPasskeyButton &&
        browserSupportsWebAuthn() &&
        t('mfa.webauthn')
      );
    }

    return (
      signInMethods.some(({ identifier }) => identifier === method) &&
      t(identifierInputPlaceholderMap[method])
    );
  };

  const name = getMethodName();

  return name ? (
    <div className={styles.lastSignInMethod}>
      {t('description.last_sign_in_method', { method: name })}
    </div>
  ) : null;
};

export default LastSignInMethod;

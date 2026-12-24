import { AgreeToTermsPolicy, type SignInMethodHint } from '@logto/schemas';
import { useContext, useId } from 'react';
import { useTranslation } from 'react-i18next';

import SingleSignOnFormModeContext from '@/Providers/SingleSignOnFormModeContextProvider/SingleSignOnFormModeContext';
import IdentifierSignInForm from '@/components/IdentifierSignInForm';
import LastSignInBadge from '@/components/LastSignInBadge';
import PasswordSignInForm from '@/components/PasswordSignInForm';
import SocialSignInList from '@/containers/SocialSignInList';
import TermsAndPrivacyCheckbox from '@/containers/TermsAndPrivacyCheckbox';
import { useSieMethods } from '@/hooks/use-sie';
import useTerms from '@/hooks/use-terms';
import { identifierInputDescriptionMap } from '@/utils/form';

import useIdentifierSignInMethods from '../IdentifierSignIn/use-identifier-sign-in-methods';

import styles from './index.module.scss';

type Props = {
  readonly lastSignInMethod?: SignInMethodHint;
};

const Main = ({ lastSignInMethod }: Props) => {
  const { t } = useTranslation();
  const { showSingleSignOnForm } = useContext(SingleSignOnFormModeContext);
  const { signInMethods, socialConnectors, passkeySignIn } = useSieMethods();
  const { agreeToTermsPolicy } = useTerms();
  const { isPasswordOnly } = useIdentifierSignInMethods();
  const hintId = useId();

  if (signInMethods.length === 0 && socialConnectors.length > 0) {
    return (
      <>
        <SocialSignInList
          className={styles.main}
          socialConnectors={socialConnectors}
          lastUsedConnectorId={
            lastSignInMethod?.type === 'social' ? lastSignInMethod.connectorId : undefined
          }
        />
        {
          /**
           * Display agreement checkbox when only social sign-in methods are available
           * and the user needs to agree to terms manually.
           */
          agreeToTermsPolicy === AgreeToTermsPolicy.Manual && (
            <TermsAndPrivacyCheckbox className={styles.checkbox} />
          )
        }
      </>
    );
  }

  if (signInMethods.length === 0) {
    return null;
  }

  const getLastMethodName = () => {
    if (showSingleSignOnForm) {
      return;
    }

    if (lastSignInMethod?.type === 'identifier') {
      return t(identifierInputDescriptionMap[lastSignInMethod.identifier]);
    }

    if (lastSignInMethod?.type === 'passkey' && !passkeySignIn?.showPasskeyButton) {
      return t('mfa.webauthn');
    }
  };
  const lastMethodName = getLastMethodName();
  const identifierDescriptionId = lastMethodName && hintId;
  const isSingleIdentifier =
    lastSignInMethod?.type === 'identifier' &&
    signInMethods.every(({ identifier }) => identifier === lastSignInMethod.identifier);

  return (
    <>
      {lastMethodName && (
        <div className={styles.identifierHint}>
          <LastSignInBadge
            isField
            id={hintId}
            methodName={isSingleIdentifier ? undefined : lastMethodName}
          />
        </div>
      )}
      {isPasswordOnly ? (
        <PasswordSignInForm
          className={styles.main}
          signInMethods={signInMethods.map(({ identifier }) => identifier)}
          identifierDescriptionId={identifierDescriptionId}
        />
      ) : (
        <IdentifierSignInForm
          className={styles.main}
          signInMethods={signInMethods}
          identifierDescriptionId={identifierDescriptionId}
        />
      )}
    </>
  );
};

export default Main;

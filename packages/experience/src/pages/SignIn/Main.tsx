import { AgreeToTermsPolicy, type SignInMethodHint } from '@logto/schemas';
import { useContext, useLayoutEffect, useRef, useState } from 'react';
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

const IdentifierHint = ({ methodName }: { readonly methodName?: string }) => {
  const hint = useRef<HTMLDivElement>(null);
  const [docked, setDocked] = useState(false);

  useLayoutEffect(() => {
    const row = hint.current;
    const input = row?.nextElementSibling?.querySelector<HTMLInputElement>(
      'input[name="identifier"]'
    );
    const label = input?.labels?.[0];
    const badge = row?.firstElementChild;
    if (!input || !label || !badge || typeof ResizeObserver === 'undefined') {
      return;
    }

    // Keep the tag above the field when a wrapped or floating label needs the same space.
    const measure = () => {
      const text = label.getBoundingClientRect();
      const tag = badge.getBoundingClientRect();
      const gap = Math.max(tag.left - text.right, text.left - tag.right);
      setDocked(gap >= 8 || text.top - input.getBoundingClientRect().top >= 8);
    };
    const observer = new ResizeObserver(measure);
    observer.observe(input);
    observer.observe(label);
    observer.observe(badge);
    measure();

    return () => {
      observer.disconnect();
    };
  }, []);

  return (
    <div ref={hint} className={styles.identifierHint} data-docked={docked}>
      <LastSignInBadge isField methodName={methodName} />
    </div>
  );
};

const Main = ({ lastSignInMethod }: Props) => {
  const { t } = useTranslation();
  const { showSingleSignOnForm } = useContext(SingleSignOnFormModeContext);
  const { signInMethods, socialConnectors, passkeySignIn } = useSieMethods();
  const { agreeToTermsPolicy } = useTerms();
  const { isPasswordOnly } = useIdentifierSignInMethods();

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
  const isSingleIdentifier = lastSignInMethod?.type === 'identifier' && signInMethods.length === 1;

  return (
    <>
      {lastMethodName && (
        <IdentifierHint methodName={isSingleIdentifier ? undefined : lastMethodName} />
      )}
      {isPasswordOnly ? (
        <PasswordSignInForm
          className={styles.main}
          signInMethods={signInMethods.map(({ identifier }) => identifier)}
        />
      ) : (
        <IdentifierSignInForm className={styles.main} signInMethods={signInMethods} />
      )}
    </>
  );
};

export default Main;

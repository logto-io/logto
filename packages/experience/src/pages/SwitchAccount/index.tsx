import { experience, type ConsentInfoResponse } from '@logto/schemas';
import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';

import { getConsentInfo } from '@/apis/consent';
import TextLink from '@/components/TextLink';
import useApi from '@/hooks/use-api';
import useErrorHandler from '@/hooks/use-error-handler';
import useNavigateWithPreservedSearchParams from '@/hooks/use-navigate-with-preserved-search-params';
import { getRedirectUriOrigin } from '@/pages/Consent/util';
import ErrorPage from '@/pages/ErrorPage';
import Button from '@/shared/components/Button';
import DynamicT from '@/shared/components/DynamicT';
import LoadingLayer from '@/shared/components/LoadingLayer';

import SwitchAccountLayout from './SwitchAccountLayout';
import styles from './index.module.scss';

/**
 * This component is only used when there's an active session, and then the user
 * is trying to sign-in with another account (e.g., using a magic link).
 */
const SwitchAccount = () => {
  const navigate = useNavigateWithPreservedSearchParams();
  const handleError = useErrorHandler();

  const [consentData, setConsentData] = useState<ConsentInfoResponse>();
  const asyncGetConsentInfo = useApi(getConsentInfo);

  const [params] = useSearchParams();
  const loginHint = params.get('login_hint');

  useEffect(() => {
    (async () => {
      const [error, result] = await asyncGetConsentInfo();

      if (error) {
        await handleError(error);
        return;
      }
      setConsentData(result);
    })();
  }, [asyncGetConsentInfo, handleError]);

  if (!loginHint) {
    return <ErrorPage title="error.unknown" message="error.unknown" />;
  }

  if (!consentData) {
    return <LoadingLayer />;
  }

  const redirectUriOrigin = consentData.redirectUri
    ? getRedirectUriOrigin(consentData.redirectUri)
    : undefined;

  return (
    <SwitchAccountLayout
      user={consentData.user}
      titleKey="description.switch_account"
      title={
        <DynamicT
          forKey="description.switch_account_title"
          interpolation={{ account: consentData.user.primaryEmail }}
        />
      }
    >
      <div className={styles.message}>
        <DynamicT forKey="description.switch_account_description" />
      </div>
      <Button
        className={styles.button}
        type="primary"
        size="large"
        title="action.continue_as"
        i18nProps={{ name: loginHint }}
        onClick={() => {
          navigate(
            { pathname: `/${experience.routes.oneTimeToken}`, search: `?${params.toString()}` },
            { replace: true }
          );
        }}
      />
      <div className={styles.linkButton}>
        <TextLink
          text="action.back_to_current_account"
          onClick={() => {
            if (redirectUriOrigin) {
              window.location.assign(redirectUriOrigin);
            }
          }}
        />
      </div>
    </SwitchAccountLayout>
  );
};

export default SwitchAccount;

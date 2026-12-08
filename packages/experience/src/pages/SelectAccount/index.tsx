import { type PublicUserInfo } from '@logto/schemas';
import { getUserDisplayName } from '@logto/shared/universal';
import { useEffect, useState } from 'react';

import LandingPageLayout from '@/Layout/LandingPageLayout';
import { getSelectableAccount, selectAccount } from '@/apis/experience/interaction';
import TextLink from '@/components/TextLink';
import useApi from '@/hooks/use-api';
import useErrorHandler from '@/hooks/use-error-handler';
import useGlobalRedirectTo from '@/hooks/use-global-redirect-to';
import UserProfile from '@/pages/Consent/UserProfile';
import ErrorPage from '@/pages/ErrorPage';
import Button from '@/shared/components/Button';
import DynamicT from '@/shared/components/DynamicT';
import LoadingLayer from '@/shared/components/LoadingLayer';
import { onKeyDownHandler } from '@/shared/utils/a11y';

import styles from './index.module.scss';

/**
 * Single-session account selection page for OIDC `prompt=select_account`.
 *
 * Logto maintains a single active session per browser (not concurrent multi-account sessions):
 * users can continue with the currently signed-in account (preserving `auth_time`) or proceed to
 * sign in with another account, which signs out and replaces the current session once the other
 * account completes sign-in.
 */
const SelectAccount = () => {
  const [user, setUser] = useState<PublicUserInfo>();
  const [loadError, setLoadError] = useState<'unavailable' | 'invalid-session'>();
  const [submittingChoice, setSubmittingChoice] = useState<'current' | 'another'>();
  const fetchAccount = useApi(getSelectableAccount);
  const submitSelection = useApi(selectAccount);
  const handleError = useErrorHandler();
  const redirectTo = useGlobalRedirectTo({ canConfirmRedirect: false });

  useEffect(() => {
    void (async () => {
      const [error, account] = await fetchAccount();
      if (error) {
        setLoadError('unavailable');
        const showInvalidSession = () => {
          setLoadError('invalid-session');
        };
        await handleError(error, {
          'session.not_found': showInvalidSession,
          'session.interaction_not_found': showInvalidSession,
        });
        return;
      }
      setUser(account);
    })();
  }, [fetchAccount, handleError]);

  const choose = async (choice: Parameters<typeof selectAccount>[0]) => {
    setSubmittingChoice(choice);
    const [error, result] = await submitSelection(choice);
    if (result) {
      await redirectTo(result.redirectTo);
      return;
    }

    setSubmittingChoice(undefined);
    await handleError(error);
  };

  if (loadError) {
    return (
      <ErrorPage
        title="error.something_went_wrong"
        message={loadError === 'invalid-session' ? 'error.invalid_session' : undefined}
      />
    );
  }

  if (!user) {
    return <LoadingLayer />;
  }

  const name = getUserDisplayName(user) ?? user.id;
  const isSubmitting = submittingChoice !== undefined;
  const handleChooseAnother = () => {
    if (!isSubmitting) {
      void choose('another');
    }
  };

  return (
    <LandingPageLayout title="description.select_account">
      <UserProfile user={user} className={styles.userProfile} />
      <Button
        className={styles.continueButton}
        type="primary"
        size="large"
        title="action.continue_as"
        i18nProps={{ name }}
        isLoading={submittingChoice === 'current'}
        isDisabled={isSubmitting}
        onClick={() => {
          void choose('current');
        }}
      />
      <div className={styles.secondaryAction}>
        <TextLink
          className={styles.secondaryLink}
          text="action.sign_in_with_another_account"
          role="button"
          tabIndex={isSubmitting ? -1 : 0}
          aria-disabled={isSubmitting}
          onClick={handleChooseAnother}
          onKeyDown={onKeyDownHandler(handleChooseAnother)}
        />
        <div className={styles.helperText}>
          <DynamicT forKey="description.select_account_description" />
        </div>
      </div>
    </LandingPageLayout>
  );
};

export default SelectAccount;

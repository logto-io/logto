import { type PublicUserInfo } from '@logto/schemas';
import { useEffect, useState } from 'react';

import { getSelectableAccount, selectAccount } from '@/apis/experience/interaction';
import useApi from '@/hooks/use-api';
import useErrorHandler from '@/hooks/use-error-handler';
import useGlobalRedirectTo from '@/hooks/use-global-redirect-to';
import ErrorPage from '@/pages/ErrorPage';
import Button from '@/shared/components/Button';
import DynamicT from '@/shared/components/DynamicT';
import LoadingLayer from '@/shared/components/LoadingLayer';

import SwitchAccountLayout from './SwitchAccountLayout';
import styles from './index.module.scss';

const SelectAccount = () => {
  const [user, setUser] = useState<PublicUserInfo>();
  const [loadError, setLoadError] = useState<'unavailable' | 'invalid-session'>();
  const [isSubmitting, setIsSubmitting] = useState(false);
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
    setIsSubmitting(true);
    const [error, result] = await submitSelection(choice);
    if (result) {
      await redirectTo(result.redirectTo);
      return;
    }

    setIsSubmitting(false);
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

  const name = user.primaryEmail ?? user.username ?? user.primaryPhone ?? user.name ?? user.id;

  return (
    <SwitchAccountLayout
      user={user}
      title={<DynamicT forKey="description.sign_in" />}
      titleKey="description.sign_in"
    >
      <Button
        className={styles.button}
        title="action.continue_as"
        i18nProps={{ name }}
        isDisabled={isSubmitting}
        onClick={() => {
          void choose('current');
        }}
      />
      <Button
        className={styles.linkButton}
        type="secondary"
        title="action.use_another_account"
        isDisabled={isSubmitting}
        onClick={() => {
          void choose('another');
        }}
      />
    </SwitchAccountLayout>
  );
};

export default SelectAccount;

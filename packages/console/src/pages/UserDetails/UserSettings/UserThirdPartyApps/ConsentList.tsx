import { useEffect } from 'react';
import { toast } from 'react-hot-toast';
import { useTranslation } from 'react-i18next';

import Button from '@/ds-components/Button';
import Skeleton from '@/ds-components/FormField/Skeleton';

import ConsentRow from './ConsentRow';
import styles from './index.module.scss';
import useRevokeAccess from './use-revoke-access';
import useUserThirdPartyGrants from './use-user-third-party-grants';

type Props = {
  readonly userId: string;
  readonly userName: string;
  readonly isReadOnly: boolean;
};

function ConsentList({ userId, userName, isReadOnly }: Props) {
  const { t } = useTranslation(undefined, {
    keyPrefix: 'admin_console.user_details.third_party_apps',
  });
  const grants = useUserThirdPartyGrants(userId);
  const { rowData, hasRows, isLoading, error, mutate } = grants;
  const { states, revokeAndRefresh } = useRevokeAccess(userId, grants);

  useEffect(() => {
    if (!error) {
      return;
    }

    const id = toast.error(
      <div className={styles.retryToast}>
        {hasRows ? t('refresh_failed') : (error.body?.message ?? error.message)}
        <Button
          title="user_details.third_party_apps.refresh_list"
          type="text"
          size="small"
          onClick={() => {
            void mutate();
          }}
        />
      </div>,
      { duration: Number.POSITIVE_INFINITY }
    );
    return () => {
      toast.remove(id);
    };
  }, [error, hasRows, mutate, t]);

  if (isLoading) {
    return <Skeleton formFieldCount={2} />;
  }

  if (!hasRows) {
    return error ? null : <div className={styles.description}>{t('not_authorized')}</div>;
  }

  return (
    <ul className={styles.list}>
      {rowData.map((app) => (
        <ConsentRow
          key={app.applicationId}
          app={app}
          userName={userName}
          isReadOnly={isReadOnly}
          isStale={Boolean(error)}
          state={states.get(app.applicationId)}
          onRevoke={async (action) => revokeAndRefresh(app, action)}
        />
      ))}
    </ul>
  );
}

export default ConsentList;

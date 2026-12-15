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
  const { rowData, hasRows, isLoading, error, mutate } = useUserThirdPartyGrants(userId);
  const { states, revokeAndRefresh, cleanupWarnings } = useRevokeAccess(userId, mutate);

  if (error) {
    return (
      <div role="alert" className={styles.error}>
        {states.size > 0 ? t('refresh_failed') : (error.body?.message ?? error.message)}
        <Button
          title="general.retry"
          type="text"
          size="small"
          onClick={() => {
            void mutate();
          }}
        />
      </div>
    );
  }

  if (isLoading) {
    return <Skeleton formFieldCount={2} />;
  }

  return (
    <>
      {hasRows ? (
        <ul className={styles.list}>
          {rowData.map((app) => (
            <ConsentRow
              key={app.applicationId}
              app={app}
              userName={userName}
              isReadOnly={isReadOnly}
              state={states.get(app.applicationId)}
              onRevoke={async (action) => revokeAndRefresh(app, action)}
            />
          ))}
        </ul>
      ) : (
        <div className={styles.description}>{t('not_authorized')}</div>
      )}
      {Array.from(cleanupWarnings, ([id, app]) => (
        <div key={id} role="alert" className={styles.error}>
          {t('cleanup_failed', { app })}
        </div>
      ))}
    </>
  );
}

export default ConsentList;

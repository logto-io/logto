import { useTranslation } from 'react-i18next';

import Skeleton from '@/ds-components/FormField/Skeleton';

import sharedStyles from '../index.module.scss';
import useUserThirdPartyGrants from '../use-user-third-party-grants';

import ConsentRow from './ConsentRow';
import styles from './index.module.scss';
import useRevokeAccess from './use-revoke-access';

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
  const revoke = useRevokeAccess(userId);

  if (isLoading) {
    return <Skeleton formFieldCount={2} />;
  }

  if (!hasRows) {
    return error ? null : <div className={sharedStyles.description}>{t('not_authorized')}</div>;
  }

  return (
    <ul className={styles.list}>
      {rowData.map((app) => (
        <ConsentRow
          key={app.applicationId}
          app={app}
          userName={userName}
          isReadOnly={isReadOnly}
          onRevoke={async (organization) => {
            await revoke(app, organization);
            await mutate();
          }}
        />
      ))}
    </ul>
  );
}

export default ConsentList;

import { useTranslation } from 'react-i18next';

import { FormCardsSkeleton } from '@/components/FormCard/Skeleton';
import RequestDataError from '@/components/RequestDataError';
import { isCloud } from '@/consts/env';
import InlineNotification from '@/ds-components/InlineNotification';
import useUserPreferences from '@/hooks/use-user-preferences';

import OidcConfigsForm from './OidcConfigsForm';
import styles from './index.module.scss';
import useOidcConfigs from './use-oidc-configs';

function OidcConfigs() {
  const { t } = useTranslation(undefined, { keyPrefix: 'admin_console' });
  const {
    data: userPreferences,
    isLoading: isLoadingUserPreferences,
    update,
  } = useUserPreferences();
  const cloudOidcPrivateKeyRotationNoticeAcknowledged = Boolean(
    userPreferences.cloudOidcPrivateKeyRotationNoticeAcknowledged
  );
  const { data, error, mutate, saveSession, saveConformance, saveDemoApps } = useOidcConfigs();

  if (!data) {
    if (error) {
      return <RequestDataError error={error} onRetry={mutate} />;
    }

    return <FormCardsSkeleton className={styles.container} fieldCounts={[1, 2, 1, 1]} />;
  }

  return (
    <div className={styles.container}>
      {isCloud && !isLoadingUserPreferences && !cloudOidcPrivateKeyRotationNoticeAcknowledged && (
        <InlineNotification
          action="general.got_it"
          onClick={() => {
            void update({ cloudOidcPrivateKeyRotationNoticeAcknowledged: true });
          }}
        >
          {t('oidc_configs.cloud_private_key_rotation_notice')}
        </InlineNotification>
      )}
      <OidcConfigsForm
        data={data}
        onSaveDemoApps={saveDemoApps}
        onSaveSession={saveSession}
        onSaveConformance={saveConformance}
      />
    </div>
  );
}

export default OidcConfigs;

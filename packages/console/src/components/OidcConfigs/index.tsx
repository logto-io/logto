import { useTranslation } from 'react-i18next';

import { FormCardSkeleton } from '@/components/FormCard';
import RequestDataError from '@/components/RequestDataError';
import { isCloud, isDevFeaturesEnabled } from '@/consts/env';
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
  const { data, error, mutate, saveSession, saveConformance } = useOidcConfigs();

  if (!data) {
    if (error) {
      return <RequestDataError error={error} onRetry={mutate} />;
    }

    return (
      <div className={styles.container}>
        <FormCardSkeleton formFieldCount={1} />
        <FormCardSkeleton formFieldCount={2} />
        {/* DEV: OIDC conformance */}
        {isDevFeaturesEnabled && <FormCardSkeleton formFieldCount={1} />}
      </div>
    );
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
        onSaveSession={saveSession}
        onSaveConformance={saveConformance}
      />
    </div>
  );
}

export default OidcConfigs;

import { useTranslation } from 'react-i18next';

import { FormCardSkeleton } from '@/components/FormCard';
import RequestDataError from '@/components/RequestDataError';
import { isCloud, isDevFeaturesEnabled } from '@/consts/env';
import InlineNotification from '@/ds-components/InlineNotification';
import useUserPreferences from '@/hooks/use-user-preferences';

import OidcConfigsForm from './OidcConfigsForm';
import styles from './index.module.scss';
import useConformanceConfigForm from './use-conformance-config-form';
import useSessionConfigForm from './use-session-config-form';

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
  const session = useSessionConfigForm();
  const conformance = useConformanceConfigForm();

  if (!session.data || !conformance.data) {
    const error = session.error ?? conformance.error;

    if (error) {
      return (
        <RequestDataError
          error={error}
          onRetry={() => {
            void session.mutate();
            void conformance.mutate();
          }}
        />
      );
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
        data={{ session: session.data, oidcConformance: conformance.data }}
        onSaveSession={session.save}
        onSaveConformance={conformance.save}
      />
    </div>
  );
}

export default OidcConfigs;

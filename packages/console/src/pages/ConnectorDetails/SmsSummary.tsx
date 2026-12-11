import { useTranslation } from 'react-i18next';

import useMessaging, { useHostedSmsAvailability } from '@/cloud/hooks/use-messaging';
import SmsUpsell from '@/components/CreateConnectorForm/SmsUpsell';
import FormCard, { FormCardSkeleton } from '@/components/FormCard';
import InlineNotification from '@/ds-components/InlineNotification';
import TextLink from '@/ds-components/TextLink';
import styles from '@/pages/TenantSettings/Messaging/index.module.scss';
import { formatMicroUsd } from '@/pages/TenantSettings/Messaging/utils';

function SmsSummary() {
  const { t } = useTranslation(undefined, { keyPrefix: 'admin_console' });
  const { isEligible } = useHostedSmsAvailability();
  const { wallet, countries } = useMessaging();
  const error = wallet.error ?? countries.error;

  if (!isEligible) {
    return <SmsUpsell />;
  }

  if (error) {
    return (
      <InlineNotification
        severity="error"
        action="general.retry"
        onClick={() => {
          void wallet.mutate();
          void countries.mutate();
        }}
      >
        {error.message}
      </InlineNotification>
    );
  }

  if (!wallet.data || !countries.data) {
    return <FormCardSkeleton />;
  }

  return (
    <FormCard title="tenants.messaging.title">
      <div className={styles.fields}>
        <div className={styles.row}>
          <span>{t('tenants.messaging.balance')}</span>
          <strong>{formatMicroUsd(wallet.data.paidBalanceMicroUsd)}</strong>
        </div>
        {wallet.data.paidBalanceMicroUsd < 5_000_000 && (
          <InlineNotification severity={wallet.data.paidBalanceMicroUsd === 0 ? 'error' : 'alert'}>
            {t(
              wallet.data.paidBalanceMicroUsd === 0
                ? 'tenants.messaging.empty_balance'
                : 'tenants.messaging.low_balance'
            )}
          </InlineNotification>
        )}
        {countries.data.smsAllowedCountries.length === 0 && (
          <InlineNotification severity="alert">
            {t('tenants.messaging.no_countries')}
          </InlineNotification>
        )}
        <TextLink to="/tenant-settings/messaging">{t('tenants.messaging.manage')}</TextLink>
      </div>
    </FormCard>
  );
}

export default SmsSummary;

import { useTranslation } from 'react-i18next';

import {
  useHostedSmsAvailability,
  useMessagingCountries,
  useMessagingWallet,
} from '@/cloud/hooks/use-messaging';
import { type MessagingCountries, type MessagingWallet } from '@/cloud/types/messaging';
import SmsUpsell from '@/components/CreateConnectorForm/SmsUpsell';
import FormCard, { FormCardSkeleton } from '@/components/FormCard';
import InlineNotification from '@/ds-components/InlineNotification';
import Tag from '@/ds-components/Tag';
import TextLink from '@/ds-components/TextLink';
import useCurrentTenantScopes from '@/hooks/use-current-tenant-scopes';
import Countries from '@/pages/TenantSettings/Messaging/Countries';
import styles from '@/pages/TenantSettings/Messaging/index.module.scss';
import { formatMicroUsd } from '@/pages/TenantSettings/Messaging/utils';

const getWarning = (wallet: MessagingWallet, countries: MessagingCountries) => {
  const { smsDailySpendLimitMicroUsd: limit, smsDailySpendMicroUsd, paidBalanceMicroUsd } = wallet;
  if (limit === 0) {
    return 'paused';
  }
  const enabled = countries.supportedCountries.filter(
    ({ countryCode }) =>
      countries.smsAllowedCountries.includes(countryCode) &&
      !countries.excludedCountries.includes(countryCode)
  );
  if (enabled.length === 0) {
    return 'no_countries';
  }
  const minCost = Math.min(...enabled.map(({ priceMicroUsd }) => priceMicroUsd));
  if (limit !== null && limit - smsDailySpendMicroUsd < minCost) {
    return 'limit_reached';
  }
  if (paidBalanceMicroUsd === 0) {
    return 'empty_balance';
  }
  if (paidBalanceMicroUsd < 5_000_000) {
    return 'low_balance';
  }
};

const getWalletLink = (warning: ReturnType<typeof getWarning>, canManageTenant: boolean) => {
  if (canManageTenant && (warning === 'paused' || warning === 'limit_reached')) {
    return {
      to: '/tenant-settings/messaging?action=limit',
      label: 'tenants.messaging.edit_limit',
    } as const;
  }
  if (canManageTenant && (warning === 'low_balance' || warning === 'empty_balance')) {
    return {
      to: '/tenant-settings/messaging?action=top-up',
      label: 'tenants.messaging.top_up',
    } as const;
  }
  return { to: '/tenant-settings/messaging', label: 'tenants.messaging.title' } as const;
};

function SmsSummary({ onDirtyChange }: { readonly onDirtyChange: (dirty: boolean) => void }) {
  const { t } = useTranslation(undefined, { keyPrefix: 'admin_console' });
  const { isEligible } = useHostedSmsAvailability();
  const {
    access: { canManageTenant },
  } = useCurrentTenantScopes();
  const wallet = useMessagingWallet();
  const countries = useMessagingCountries();
  const error = wallet.error ?? countries.error;

  if (!isEligible) {
    return <SmsUpsell />;
  }
  const warning = wallet.data && countries.data && getWarning(wallet.data, countries.data);
  const link = getWalletLink(warning, canManageTenant);
  return (
    <>
      {error && (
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
      )}
      {wallet.data && countries.data ? (
        <FormCard
          title="tenants.messaging.upsell_title"
          tag={
            !warning &&
            !error && (
              <Tag type="state" status="success">
                {t('tenants.messaging.ready')}
              </Tag>
            )
          }
        >
          <div className={styles.fields}>
            <div className={styles.row}>
              <span>
                {t('tenants.messaging.balance')}:{' '}
                <strong>{formatMicroUsd(wallet.data.paidBalanceMicroUsd)}</strong>
              </span>
              <TextLink to={link.to}>{t(link.label)}</TextLink>
            </div>
            {warning && (
              <InlineNotification severity="alert">
                {t(`tenants.messaging.${warning}`)}
              </InlineNotification>
            )}
          </div>
        </FormCard>
      ) : (
        !error && <FormCardSkeleton />
      )}
      {countries.data && (
        <div id="sms-destinations">
          <Countries
            key={countries.data.smsAllowedCountries.join(',')}
            countries={countries.data}
            isManageable={canManageTenant}
            onDirtyChange={onDirtyChange}
            onSaved={(value) => {
              void countries.mutate(value, false);
            }}
          />
        </div>
      )}
    </>
  );
}

export default SmsSummary;

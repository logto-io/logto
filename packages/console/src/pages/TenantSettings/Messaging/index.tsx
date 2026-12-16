import { useContext, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useSearchParams } from 'react-router-dom';
import { useSWRConfig } from 'swr';

import useMessaging, {
  getMessagingWalletKey,
  useHostedSmsAvailability,
} from '@/cloud/hooks/use-messaging';
import FormCard, { FormCardSkeleton } from '@/components/FormCard';
import PageMeta from '@/components/PageMeta';
import UnsavedChangesAlertModal from '@/components/UnsavedChangesAlertModal';
import { TenantsContext } from '@/contexts/TenantsProvider';
import Button from '@/ds-components/Button';
import InlineNotification from '@/ds-components/InlineNotification';
import { useConfirmModal } from '@/hooks/use-confirm-modal';
import useCurrentTenantScopes from '@/hooks/use-current-tenant-scopes';
import NotFound from '@/pages/NotFound';

import Countries from './Countries';
import DeliveryLogs from './DeliveryLogs';
import History from './History';
import SpendLimits from './SpendLimits';
import TopUp from './TopUp';
import styles from './index.module.scss';
import { formatMicroUsd } from './utils';

function Messaging() {
  const { currentTenantId } = useContext(TenantsContext);
  const { isEnabled, isEligible } = useHostedSmsAvailability();
  const { t } = useTranslation(undefined, { keyPrefix: 'admin_console' });
  const { wallet, countries } = useMessaging();
  const { mutate } = useSWRConfig();
  const {
    access: { canManageTenant },
  } = useCurrentTenantScopes();
  const [isTopUpOpen, setIsTopUpOpen] = useState(false);
  const [isLimitsDirty, setIsLimitsDirty] = useState(false);
  const [isCountriesDirty, setIsCountriesDirty] = useState(false);
  const [searchParams] = useSearchParams();
  const error = wallet.error ?? countries.error;
  const { show } = useConfirmModal();

  const confirmLeave = async () => {
    if (!isLimitsDirty && !isCountriesDirty) {
      return true;
    }

    const [confirmed] = await show({
      ModalContent: t('general.unsaved_changes_warning'),
      confirmButtonText: 'general.leave_page',
      cancelButtonText: 'general.stay_on_page',
    });
    return confirmed;
  };

  if (!isEnabled || !isEligible) {
    return <NotFound />;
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
    <div className={styles.container}>
      <PageMeta titleKey={['tenants.messaging.title', 'tenants.title']} />
      {searchParams.get('checkout') === 'success' && (
        <InlineNotification
          action="general.retry"
          onClick={() => {
            void wallet.mutate();
            const ledgerKeyPrefix = `${getMessagingWalletKey(currentTenantId)}/ledger`;
            void mutate((key) => Array.isArray(key) && key[0] === ledgerKeyPrefix);
          }}
        >
          {t('tenants.messaging.checkout_pending')}
        </InlineNotification>
      )}
      <FormCard
        title="tenants.messaging.balance"
        description="tenants.messaging.balance_description"
      >
        <div className={styles.fields}>
          <div className={styles.row}>
            <div className={styles.balance}>{formatMicroUsd(wallet.data.paidBalanceMicroUsd)}</div>
            {canManageTenant && (
              <Button
                type="primary"
                title="tenants.messaging.top_up"
                onClick={() => {
                  setIsTopUpOpen(true);
                }}
              />
            )}
          </div>
          {wallet.data.paidBalanceMicroUsd < 5_000_000 && (
            <InlineNotification
              severity={wallet.data.paidBalanceMicroUsd === 0 ? 'error' : 'alert'}
            >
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
        </div>
      </FormCard>
      <SpendLimits
        key={`${currentTenantId}-${wallet.data.smsDailySpendLimitMicroUsd}-${wallet.data.emailDailySpendLimitMicroUsd}`}
        wallet={wallet.data}
        isManageable={canManageTenant}
        onDirtyChange={setIsLimitsDirty}
        onSaved={(value) => {
          void wallet.mutate(value, false);
        }}
      />
      <Countries
        key={`${currentTenantId}-${countries.data.smsAllowedCountries.join(',')}`}
        countries={countries.data}
        isManageable={canManageTenant}
        onDirtyChange={setIsCountriesDirty}
        onSaved={(value) => {
          void countries.mutate(value, false);
        }}
      />
      <DeliveryLogs key={`logs-${currentTenantId}`} />
      <History
        key={`history-${currentTenantId}`}
        isManageable={canManageTenant}
        onBeforeLeave={confirmLeave}
      />
      {isTopUpOpen && canManageTenant && (
        <TopUp
          key={currentTenantId}
          fee={wallet.data.topUpFee}
          hasOwnBillingCustomer={wallet.data.hasOwnBillingCustomer}
          onBeforeLeave={confirmLeave}
          onClose={() => {
            setIsTopUpOpen(false);
          }}
        />
      )}
      <UnsavedChangesAlertModal hasUnsavedChanges={isLimitsDirty || isCountriesDirty} />
    </div>
  );
}

export default Messaging;

import { useContext, useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import Modal from 'react-modal';
import { Navigate, useLocation, useNavigate } from 'react-router-dom';

import { useHostedSmsAvailability, useMessagingWallet } from '@/cloud/hooks/use-messaging';
import { type MessagingWallet } from '@/cloud/types/messaging';
import FormCard, { FormCardSkeleton } from '@/components/FormCard';
import PageMeta from '@/components/PageMeta';
import UnsavedChangesAlertModal from '@/components/UnsavedChangesAlertModal';
import { SubscriptionDataContext } from '@/contexts/SubscriptionDataProvider';
import { TenantsContext } from '@/contexts/TenantsProvider';
import Button from '@/ds-components/Button';
import FormField from '@/ds-components/FormField';
import InlineNotification from '@/ds-components/InlineNotification';
import ModalLayout from '@/ds-components/ModalLayout';
import TextLink from '@/ds-components/TextLink';
import { useConfirmModal } from '@/hooks/use-confirm-modal';
import useCurrentTenantScopes from '@/hooks/use-current-tenant-scopes';
import NotFound from '@/pages/NotFound';
import modalStyles from '@/scss/modal.module.scss';
import { formatMicroUsd } from '@/utils/messaging';

import CheckoutPending from './CheckoutPending';
import History, { useTopUps } from './History';
import InvoiceButton from './InvoiceButton';
import SpendLimits from './SpendLimits';
import TopUp from './TopUp';
import styles from './index.module.scss';
import { formatResetTime, getAvailableSmsSpend } from './utils';

export function MessagingCredits() {
  const { isDevTenant } = useContext(TenantsContext);
  const {
    currentSubscription: { quotaScope },
  } = useContext(SubscriptionDataContext);
  const { isEligible } = useHostedSmsAvailability();
  const {
    access: { canManageTenant },
  } = useCurrentTenantScopes();
  const { t } = useTranslation(undefined, { keyPrefix: 'admin_console' });
  const wallet = useMessagingWallet();
  const history = useTopUps(1);
  const latest = history.data?.entries[0];
  const { hash } = useLocation();
  const card = useRef<HTMLDivElement>(null);
  const hasBillingHistory = canManageTenant && !isDevTenant && quotaScope !== 'shared';
  const isVisible = isEligible || Boolean(wallet.data?.paidBalanceMicroUsd) || Boolean(latest);
  const isReady = isVisible && Boolean(wallet.data);

  useEffect(() => {
    if (hash === '#messaging-credits' && isReady) {
      card.current?.scrollIntoView({ block: 'start' });
    }
  }, [hash, isReady]);

  if (!isVisible && !wallet.error && !history.error) {
    return null;
  }

  if (!wallet.data && !wallet.error) {
    return <FormCardSkeleton />;
  }

  return (
    <div ref={card} id="messaging-credits" className={styles.credits}>
      <FormCard
        title="tenants.messaging.title"
        introductionAction={
          hasBillingHistory && (
            <TextLink to="/tenant-settings/billing-history?type=top-ups">
              {t('tenants.messaging.history')}
            </TextLink>
          )
        }
      >
        <CheckoutPending refreshWallet={wallet.mutate} />
        {wallet.error && (
          <InlineNotification
            severity="error"
            action="general.retry"
            onClick={() => {
              void wallet.mutate();
            }}
          >
            {wallet.error.message}
          </InlineNotification>
        )}
        {wallet.data && (
          <WalletControls
            wallet={wallet.data}
            isEligible={isEligible}
            isEditable={canManageTenant && isEligible}
            onSaved={(value) => {
              void wallet.mutate(value, false);
            }}
          />
        )}
        {latest && (
          <FormField title="tenants.messaging.last_top_up">
            <div className={styles.creditRow}>
              <div>
                {formatMicroUsd(latest.amountMicroUsd)}
                <div className={styles.muted}>
                  {new Date(latest.createdAt).toLocaleDateString()}
                </div>
              </div>
              {canManageTenant && <InvoiceButton entryId={latest.id} />}
            </div>
          </FormField>
        )}
        {history.error && hasBillingHistory && (
          <InlineNotification
            severity="error"
            action="general.retry"
            onClick={() => {
              void history.mutate();
            }}
          >
            {history.error.message}
          </InlineNotification>
        )}
      </FormCard>
      {!hasBillingHistory && (
        <section>
          <h2 className={styles.sectionTitle}>{t('tenants.messaging.history')}</h2>
          <History isManageable={canManageTenant} />
        </section>
      )}
    </div>
  );
}

type WalletControlsProps = {
  readonly wallet: MessagingWallet;
  readonly isEligible: boolean;
  readonly isEditable: boolean;
  readonly onSaved: (value: MessagingWallet) => void;
};

function WalletControls({ wallet, isEligible, isEditable, onSaved }: WalletControlsProps) {
  const { t } = useTranslation(undefined, { keyPrefix: 'admin_console' });
  const [dialog, setDialog] = useState<'limit' | 'top-up'>();
  const [isDirty, setIsDirty] = useState(false);
  const { show } = useConfirmModal();
  const { hash, search } = useLocation();
  const navigate = useNavigate();
  const limit = wallet.smsDailySpendLimitMicroUsd;

  useEffect(() => {
    const params = new URLSearchParams(search);
    const action = params.get('action');
    if (isEditable && (action === 'limit' || action === 'top-up')) {
      setDialog(action);
      params.delete('action');
      void navigate({ search: params.toString(), hash }, { replace: true });
    }
  }, [isEditable, search, hash, navigate]);

  const confirmLeave = async () => {
    if (!isDirty) {
      return true;
    }
    const [confirmed] = await show({
      ModalContent: t('general.unsaved_changes_warning'),
      confirmButtonText: 'general.leave_page',
      cancelButtonText: 'general.stay_on_page',
    });
    return confirmed;
  };
  const closeLimit = async () => {
    if (await confirmLeave()) {
      setDialog(undefined);
    }
  };
  return (
    <>
      <FormField title="tenants.messaging.balance">
        <div className={styles.creditRow}>
          <strong className={styles.balance}>{formatMicroUsd(wallet.paidBalanceMicroUsd)}</strong>
          {isEditable && (
            <Button
              type="primary"
              title="tenants.messaging.top_up"
              onClick={() => {
                setDialog('top-up');
              }}
            />
          )}
        </div>
      </FormField>
      {isEligible && (
        <FormField title="tenants.messaging.sms_today">
          <div className={styles.creditRow}>
            <div>
              {formatMicroUsd(wallet.smsDailySpendMicroUsd)} /{' '}
              {limit === null ? t('tenants.messaging.unlimited') : formatMicroUsd(limit)}
              <div className={styles.muted}>
                {t('tenants.messaging.available_today', {
                  amount: formatMicroUsd(getAvailableSmsSpend(wallet)),
                })}
                {' · '}
                {t('tenants.messaging.reset', { time: formatResetTime(wallet.usageDate) })}
              </div>
            </div>
            {isEditable && (
              <Button
                type="text"
                size="small"
                title="tenants.messaging.edit_limit"
                onClick={() => {
                  setDialog('limit');
                }}
              />
            )}
          </div>
        </FormField>
      )}
      {dialog === 'top-up' && isEditable && (
        <TopUp
          limits={wallet.topUpLimits}
          hasOwnBillingCustomer={wallet.hasOwnBillingCustomer}
          onBeforeLeave={confirmLeave}
          onClose={() => {
            setDialog(undefined);
          }}
        />
      )}
      {dialog === 'limit' && isEditable && (
        <Modal
          isOpen
          className={modalStyles.content}
          overlayClassName={modalStyles.overlay}
          onRequestClose={closeLimit}
        >
          <ModalLayout title="tenants.messaging.edit_limit" onClose={closeLimit}>
            <SpendLimits
              wallet={wallet}
              isManageable={isEditable}
              onDirtyChange={setIsDirty}
              onSaved={(value) => {
                onSaved(value);
                setDialog(undefined);
              }}
            />
          </ModalLayout>
        </Modal>
      )}
      <UnsavedChangesAlertModal hasUnsavedChanges={isDirty} />
    </>
  );
}

function Messaging() {
  const { currentTenantId, isDevTenant } = useContext(TenantsContext);
  const { isEligible } = useHostedSmsAvailability();
  const {
    access: { canManageTenant },
    isLoading,
  } = useCurrentTenantScopes();
  const { search } = useLocation();

  if (isLoading) {
    return <FormCardSkeleton />;
  }
  if (canManageTenant && !isDevTenant) {
    return (
      <Navigate replace to={{ pathname: '../subscription', search, hash: '#messaging-credits' }} />
    );
  }
  if (!isEligible) {
    return <NotFound />;
  }
  return (
    <>
      <PageMeta titleKey={['tenants.messaging.title', 'tenants.title']} />
      <MessagingCredits key={currentTenantId} />
    </>
  );
}

export default Messaging;

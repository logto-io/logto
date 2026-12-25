import { HTTPError } from 'ky';
import { useContext, useState } from 'react';
import { toast } from 'react-hot-toast';
import { useTranslation } from 'react-i18next';
import Modal from 'react-modal';

import { useMessagingApi, getMessagingWalletKey } from '@/cloud/hooks/use-messaging';
import { type MessagingWallet, type TopUpCheckout } from '@/cloud/types/messaging';
import { TenantsContext } from '@/contexts/TenantsProvider';
import Button from '@/ds-components/Button';
import DangerousRaw from '@/ds-components/DangerousRaw';
import FormField from '@/ds-components/FormField';
import ModalLayout from '@/ds-components/ModalLayout';
import TextInput from '@/ds-components/TextInput';
import { useBillingCustomerChoice } from '@/hooks/use-billing-customer-choice';
import modalStyles from '@/scss/modal.module.scss';
import { formatMicroUsd } from '@/utils/messaging';

import styles from './index.module.scss';
import { parseUsdCents } from './utils';

type Props = {
  readonly limits: MessagingWallet['topUpLimits'];
  readonly hasOwnBillingCustomer: boolean;
  readonly onBeforeLeave: () => Promise<boolean>;
  readonly onClose: () => void;
};

function TopUp({ limits, hasOwnBillingCustomer, onBeforeLeave, onClose }: Props) {
  const { t } = useTranslation(undefined, { keyPrefix: 'admin_console' });
  const { currentTenantId } = useContext(TenantsContext);
  const api = useMessagingApi();
  const { chooseBillingCustomer } = useBillingCustomerChoice('wallet');
  const [amount, setAmount] = useState('20');
  const [isLoading, setIsLoading] = useState(false);
  const amountCents = parseUsdCents(amount);
  const isValid =
    amountCents !== undefined &&
    amountCents >= limits.topUpMinAmountCents &&
    amountCents <= limits.topUpMaxAmountCents;

  const checkout = async () => {
    if (!isValid || isLoading) {
      return;
    }
    setIsLoading(true);
    try {
      if (!(await onBeforeLeave())) {
        return;
      }

      const choice = await chooseBillingCustomer({ hasBillingCustomer: hasOwnBillingCustomer });
      if (!choice) {
        return;
      }

      const result = await api
        .post(`${getMessagingWalletKey(currentTenantId)}/top-up-checkout`, {
          retry: 0,
          json: { amountCents, ...choice },
        })
        .json<TopUpCheckout>();
      if (!result.redirectUri) {
        toast.error(t('general.unknown_error'));
        return;
      }
      window.location.assign(result.redirectUri);
    } catch (error: unknown) {
      // HTTPError is already handled by useStaticApi's global error handler.
      if (!(error instanceof HTTPError)) {
        toast.error(error instanceof Error ? error.message : t('general.unknown_error'));
      }
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <Modal
      isOpen
      shouldCloseOnEsc={!isLoading}
      className={modalStyles.content}
      overlayClassName={modalStyles.overlay}
      onRequestClose={isLoading ? undefined : onClose}
    >
      <ModalLayout
        title="tenants.messaging.top_up"
        footer={
          <Button
            type="primary"
            title="tenants.messaging.checkout"
            disabled={!isValid}
            isLoading={isLoading}
            onClick={checkout}
          />
        }
        onClose={isLoading ? undefined : onClose}
      >
        <div className={styles.fields}>
          <div className={styles.actions}>
            {[20, 50, 200].map((value) => (
              <Button
                key={value}
                type={amount === String(value) ? 'primary' : 'outline'}
                title={<DangerousRaw>{`$${value}`}</DangerousRaw>}
                disabled={isLoading}
                onClick={() => {
                  setAmount(String(value));
                }}
              />
            ))}
          </div>
          <FormField className={styles.field} title="tenants.messaging.amount">
            <TextInput
              aria-label={t('tenants.messaging.amount')}
              inputMode="decimal"
              value={amount}
              disabled={isLoading}
              error={
                !isValid &&
                t('tenants.messaging.amount_error', {
                  min: formatMicroUsd(limits.topUpMinAmountCents * 10_000),
                  max: formatMicroUsd(limits.topUpMaxAmountCents * 10_000),
                })
              }
              onChange={({ currentTarget }) => {
                setAmount(currentTarget.value);
              }}
            />
          </FormField>
        </div>
      </ModalLayout>
    </Modal>
  );
}

export default TopUp;

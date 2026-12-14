import { useContext, useState } from 'react';
import { useTranslation } from 'react-i18next';
import Modal from 'react-modal';

import { useMessagingApi, getMessagingWalletKey } from '@/cloud/hooks/use-messaging';
import { type MessagingWallet, type TopUpCheckout } from '@/cloud/types/messaging';
import { TenantsContext } from '@/contexts/TenantsProvider';
import Button from '@/ds-components/Button';
import DangerousRaw from '@/ds-components/DangerousRaw';
import FormField from '@/ds-components/FormField';
import InlineNotification from '@/ds-components/InlineNotification';
import ModalLayout from '@/ds-components/ModalLayout';
import TextInput from '@/ds-components/TextInput';
import useTenantPathname from '@/hooks/use-tenant-pathname';
import modalStyles from '@/scss/modal.module.scss';

import styles from './index.module.scss';
import { formatMicroUsd, getTopUpFeeCents, parseUsdCents } from './utils';

type Props = {
  readonly fee: MessagingWallet['topUpFee'];
  readonly onBeforeLeave: () => Promise<boolean>;
  readonly onClose: () => void;
};

function TopUp({ fee, onBeforeLeave, onClose }: Props) {
  const { t } = useTranslation(undefined, { keyPrefix: 'admin_console' });
  const { currentTenantId } = useContext(TenantsContext);
  const api = useMessagingApi();
  const { getUrl } = useTenantPathname();
  const [amount, setAmount] = useState('20');
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string>();
  const amountCents = parseUsdCents(amount);
  const isValid =
    amountCents !== undefined &&
    amountCents >= fee.topUpMinAmountCents &&
    amountCents <= 10_000_000;
  const feeCents = amountCents === undefined ? undefined : getTopUpFeeCents(amountCents, fee);

  const checkout = async () => {
    if (!isValid || isLoading) {
      return;
    }
    setIsLoading(true);
    setError(undefined);
    try {
      if (!(await onBeforeLeave())) {
        return;
      }

      const callback = getUrl('/tenant-settings/messaging');
      const successCallback = new URL(callback);
      successCallback.searchParams.set('checkout', 'returned');
      const result = await api
        .post(`${getMessagingWalletKey(currentTenantId)}/top-up-checkout`, {
          retry: 0,
          json: {
            amountCents,
            successCallbackUrl: successCallback.href,
            cancelCallbackUrl: callback.href,
          },
        })
        .json<TopUpCheckout>();
      if (!result.redirectUri) {
        setError(t('general.unknown_error'));
        return;
      }
      window.location.assign(result.redirectUri);
    } catch (error: unknown) {
      setError(error instanceof Error ? error.message : t('general.unknown_error'));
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
                  min: formatMicroUsd(fee.topUpMinAmountCents * 10_000),
                })
              }
              onChange={({ currentTarget }) => {
                setAmount(currentTarget.value);
              }}
            />
          </FormField>
          <div className={styles.row}>
            <span>{t('tenants.messaging.platform_fee')}</span>
            <span>{feeCents === undefined ? '—' : formatMicroUsd(feeCents * 10_000)}</span>
          </div>
          <div className={styles.row}>
            <span>{t('tenants.messaging.total')}</span>
            <strong>
              {amountCents === undefined || feeCents === undefined
                ? '—'
                : formatMicroUsd((amountCents + feeCents) * 10_000)}
            </strong>
          </div>
          {error && <InlineNotification severity="error">{error}</InlineNotification>}
        </div>
      </ModalLayout>
    </Modal>
  );
}

export default TopUp;

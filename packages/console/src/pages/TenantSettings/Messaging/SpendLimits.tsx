import { HTTPError } from 'ky';
import { useContext, useEffect, useState } from 'react';
import { toast } from 'react-hot-toast';
import { useTranslation } from 'react-i18next';

import { getMessagingWalletKey, useMessagingApi } from '@/cloud/hooks/use-messaging';
import { type MessagingWallet } from '@/cloud/types/messaging';
import { TenantsContext } from '@/contexts/TenantsProvider';
import Button from '@/ds-components/Button';
import Checkbox from '@/ds-components/Checkbox';
import DangerousRaw from '@/ds-components/DangerousRaw';
import FormField from '@/ds-components/FormField';
import TextInput from '@/ds-components/TextInput';

import styles from './index.module.scss';
import { formatResetTime, parseUsdCents } from './utils';

type Props = {
  readonly wallet: MessagingWallet;
  readonly isManageable: boolean;
  readonly onSaved: (wallet: MessagingWallet) => void;
  readonly onDirtyChange: (isDirty: boolean) => void;
};

function SpendLimits({ wallet, isManageable, onSaved, onDirtyChange }: Props) {
  const { t } = useTranslation(undefined, { keyPrefix: 'admin_console' });
  const { currentTenantId } = useContext(TenantsContext);
  const api = useMessagingApi();
  const limit = wallet.smsDailySpendLimitMicroUsd;
  const [previousLimit, setPreviousLimit] = useState(limit);
  const initialAmount = limit === null ? '' : String(limit / 1_000_000);
  const [amount, setAmount] = useState(initialAmount);
  const [unlimited, setUnlimited] = useState(limit === null);
  const [isSaving, setIsSaving] = useState(false);
  const cents = parseUsdCents(amount);
  const parsed = unlimited
    ? null
    : previousLimit !== null && amount === String(previousLimit / 1_000_000)
      ? previousLimit
      : cents === undefined
        ? undefined
        : cents * 10_000;
  const isDirty = parsed !== limit;

  if (limit !== previousLimit) {
    setPreviousLimit(limit);
    if (parsed === previousLimit) {
      setAmount(initialAmount);
      setUnlimited(limit === null);
    }
  }

  useEffect(() => {
    onDirtyChange(isDirty);
  }, [isDirty, onDirtyChange]);

  useEffect(
    () => () => {
      onDirtyChange(false);
    },
    [onDirtyChange]
  );

  const save = async () => {
    if (!isManageable || parsed === undefined || isSaving) {
      return;
    }
    setIsSaving(true);
    try {
      const updated = await api
        .patch(`${getMessagingWalletKey(currentTenantId)}/settings`, {
          json: { smsDailySpendLimitMicroUsd: parsed },
        })
        .json<MessagingWallet>();
      onSaved(updated);
      toast.success(t('general.saved'));
    } catch (error: unknown) {
      // HTTPError is already handled by useStaticApi's global error handler.
      if (!(error instanceof HTTPError)) {
        toast.error(error instanceof Error ? error.message : t('general.unknown_error'));
      }
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className={styles.fields}>
      <FormField
        className={styles.field}
        title="tenants.messaging.sms_limit"
        description={
          unlimited ? (
            'tenants.messaging.balance_only'
          ) : (
            <DangerousRaw>
              {t('tenants.messaging.reset', { time: formatResetTime(wallet.usageDate) })}
            </DangerousRaw>
          )
        }
      >
        <div className={styles.actions}>
          <TextInput
            id="sms-limit"
            aria-label={t('tenants.messaging.sms_limit')}
            className={styles.amount}
            inputMode="decimal"
            value={unlimited ? '' : amount}
            disabled={!isManageable || unlimited || isSaving}
            error={parsed === undefined}
            aria-invalid={parsed === undefined}
            aria-describedby={parsed === undefined ? 'sms-limit-error' : undefined}
            onChange={({ currentTarget }) => {
              setAmount(currentTarget.value);
            }}
          />
          <Checkbox
            className={styles.limitToggle}
            checked={unlimited}
            disabled={!isManageable || isSaving}
            label={t('tenants.messaging.unlimited')}
            onChange={setUnlimited}
          />
        </div>
        {parsed === undefined && (
          <div id="sms-limit-error" role="alert" className={styles.limitError}>
            {t('tenants.messaging.limit_error')}
          </div>
        )}
      </FormField>
      <div>
        <Button
          title="general.save"
          type="primary"
          disabled={!isManageable || !isDirty || parsed === undefined}
          isLoading={isSaving}
          onClick={save}
        />
      </div>
    </div>
  );
}

export default SpendLimits;

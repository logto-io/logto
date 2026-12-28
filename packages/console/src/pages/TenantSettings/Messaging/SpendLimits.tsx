import { HTTPError } from 'ky';
import { useContext, useEffect, useRef } from 'react';
import { useController, useForm } from 'react-hook-form';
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
  readonly channel?: 'sms' | 'email';
  readonly wallet: MessagingWallet;
  readonly isManageable: boolean;
  readonly onSaved: (wallet: MessagingWallet) => void;
  readonly onDirtyChange: (isDirty: boolean) => void;
};

function SpendLimits({ channel = 'sms', wallet, isManageable, onSaved, onDirtyChange }: Props) {
  const { t } = useTranslation(undefined, { keyPrefix: 'admin_console' });
  const { currentTenantId } = useContext(TenantsContext);
  const api = useMessagingApi();
  const limitKey = `${channel}DailySpendLimitMicroUsd` as const;
  const initialLimit = useRef(wallet[limitKey]).current;
  const initialAmount = initialLimit === null ? '' : String(initialLimit / 1_000_000);
  const {
    control,
    handleSubmit,
    formState: { isDirty, isSubmitting },
  } = useForm({ defaultValues: { amount: initialAmount, unlimited: initialLimit === null } });
  const { field: amount } = useController({ name: 'amount', control });
  const { field: unlimited } = useController({ name: 'unlimited', control });
  const cents = parseUsdCents(amount.value);
  const parsed = unlimited.value
    ? null
    : initialLimit !== null && amount.value === initialAmount
      ? initialLimit
      : cents === undefined
        ? undefined
        : cents * 10_000;
  const hasChanges = isDirty && parsed !== initialLimit;

  useEffect(() => {
    onDirtyChange(hasChanges);
  }, [hasChanges, onDirtyChange]);

  useEffect(
    () => () => {
      onDirtyChange(false);
    },
    [onDirtyChange]
  );

  const save = handleSubmit(async () => {
    if (!isManageable || parsed === undefined || isSubmitting) {
      return;
    }
    try {
      const updated = await api
        .patch(`${getMessagingWalletKey(currentTenantId)}/settings`, {
          json: { [limitKey]: parsed },
        })
        .json<MessagingWallet>();
      onSaved(updated);
      toast.success(t('general.saved'));
    } catch (error: unknown) {
      // HTTPError is already handled by useStaticApi's global error handler.
      if (!(error instanceof HTTPError)) {
        toast.error(error instanceof Error ? error.message : t('general.unknown_error'));
      }
    }
  });

  return (
    <div className={styles.fields}>
      <FormField
        className={styles.field}
        title={`tenants.messaging.${channel}_limit`}
        description={
          unlimited.value ? (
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
            {...amount}
            id={`${channel}-limit`}
            aria-label={t(`tenants.messaging.${channel}_limit`)}
            className={styles.amount}
            inputMode="decimal"
            value={unlimited.value ? '' : amount.value}
            disabled={!isManageable || unlimited.value || isSubmitting}
            error={parsed === undefined}
            aria-invalid={parsed === undefined}
            aria-describedby={parsed === undefined ? `${channel}-limit-error` : undefined}
          />
          <Checkbox
            className={styles.limitToggle}
            checked={unlimited.value}
            disabled={!isManageable || isSubmitting}
            label={t('tenants.messaging.unlimited')}
            onChange={unlimited.onChange}
          />
        </div>
        {parsed === undefined && (
          <div id={`${channel}-limit-error`} role="alert" className={styles.limitError}>
            {t('tenants.messaging.limit_error')}
          </div>
        )}
      </FormField>
      <div>
        <Button
          title="general.save"
          type="primary"
          disabled={!isManageable || !hasChanges || parsed === undefined}
          isLoading={isSubmitting}
          onClick={save}
        />
      </div>
    </div>
  );
}

export default SpendLimits;

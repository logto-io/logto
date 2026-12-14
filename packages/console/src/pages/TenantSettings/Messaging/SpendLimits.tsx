import { useContext, useEffect, useState } from 'react';
import { toast } from 'react-hot-toast';
import { useTranslation } from 'react-i18next';

import { getMessagingWalletKey, useMessagingApi } from '@/cloud/hooks/use-messaging';
import { type MessagingWallet } from '@/cloud/types/messaging';
import FormCard from '@/components/FormCard';
import { TenantsContext } from '@/contexts/TenantsProvider';
import Button from '@/ds-components/Button';
import Checkbox from '@/ds-components/Checkbox';
import DangerousRaw from '@/ds-components/DangerousRaw';
import FormField from '@/ds-components/FormField';
import InlineNotification from '@/ds-components/InlineNotification';
import TextInput from '@/ds-components/TextInput';

import styles from './index.module.scss';
import { formatMicroUsd, parseUsdCents } from './utils';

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
  const initialLimits = {
    sms:
      wallet.smsDailySpendLimitMicroUsd === null
        ? null
        : String(wallet.smsDailySpendLimitMicroUsd / 1_000_000),
    email:
      wallet.emailDailySpendLimitMicroUsd === null
        ? null
        : String(wallet.emailDailySpendLimitMicroUsd / 1_000_000),
  };
  const [limits, setLimits] = useState(initialLimits);
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState<string>();
  const isDirty = limits.sms !== initialLimits.sms || limits.email !== initialLimits.email;
  const isValid = Object.values(limits).every(
    (value) => value === null || parseUsdCents(value) !== undefined
  );

  useEffect(() => {
    onDirtyChange(isDirty);
  }, [isDirty, onDirtyChange]);

  const save = async () => {
    if (!isManageable || !isValid || isSaving) {
      return;
    }
    setIsSaving(true);
    setError(undefined);
    try {
      const updated = await api
        .patch(`${getMessagingWalletKey(currentTenantId)}/settings`, {
          json: {
            smsDailySpendLimitMicroUsd:
              limits.sms === null ? null : Math.round(Number(limits.sms) * 100) * 10_000,
            emailDailySpendLimitMicroUsd:
              limits.email === null ? null : Math.round(Number(limits.email) * 100) * 10_000,
          },
        })
        .json<MessagingWallet>();
      onSaved(updated);
      toast.success(t('general.saved'));
    } catch (error: unknown) {
      setError(error instanceof Error ? error.message : t('general.unknown_error'));
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <FormCard
      title="tenants.messaging.spend_limits"
      description="tenants.messaging.spend_limits_description"
    >
      <div className={styles.fields}>
        {(['sms', 'email'] as const).map((channel) => (
          <FormField
            key={channel}
            className={styles.field}
            title={`tenants.messaging.${channel}_limit`}
            description={
              <DangerousRaw>
                {t('tenants.messaging.spent_today', {
                  amount: formatMicroUsd(
                    channel === 'sms'
                      ? wallet.smsDailySpendMicroUsd
                      : wallet.emailDailySpendMicroUsd
                  ),
                })}
              </DangerousRaw>
            }
          >
            <div className={styles.actions}>
              <TextInput
                id={`${channel}-limit`}
                aria-label={t(`tenants.messaging.${channel}_limit`)}
                className={styles.amount}
                inputMode="decimal"
                value={limits[channel] ?? ''}
                disabled={!isManageable || limits[channel] === null || isSaving}
                error={
                  limits[channel] !== null &&
                  parseUsdCents(limits[channel]) === undefined &&
                  t('tenants.messaging.limit_error')
                }
                onChange={({ currentTarget }) => {
                  setLimits({ ...limits, [channel]: currentTarget.value });
                }}
              />
              <Checkbox
                className={styles.limitToggle}
                checked={limits[channel] === null}
                disabled={!isManageable || isSaving}
                label={t('tenants.messaging.unlimited')}
                onChange={(checked) => {
                  setLimits({ ...limits, [channel]: checked ? null : '50' });
                }}
              />
            </div>
          </FormField>
        ))}
        {error && <InlineNotification severity="error">{error}</InlineNotification>}
        {isManageable && (
          <div>
            <Button
              title="general.save"
              type="primary"
              disabled={!isDirty || !isValid}
              isLoading={isSaving}
              onClick={save}
            />
          </div>
        )}
      </div>
    </FormCard>
  );
}

export default SpendLimits;

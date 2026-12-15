import { type Nullable } from '@silverhand/essentials';
import { HTTPError } from 'ky';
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
import TextInput from '@/ds-components/TextInput';

import styles from './index.module.scss';
import { formatMicroUsd, parseUsdCents } from './utils';

type Props = {
  readonly wallet: MessagingWallet;
  readonly isManageable: boolean;
  readonly onSaved: (wallet: MessagingWallet) => void;
  readonly onDirtyChange: (isDirty: boolean) => void;
};

const toLimitStrings = (wallet: MessagingWallet) => ({
  sms:
    wallet.smsDailySpendLimitMicroUsd === null
      ? null
      : String(wallet.smsDailySpendLimitMicroUsd / 1_000_000),
  email:
    wallet.emailDailySpendLimitMicroUsd === null
      ? null
      : String(wallet.emailDailySpendLimitMicroUsd / 1_000_000),
});

function SpendLimits({ wallet, isManageable, onSaved, onDirtyChange }: Props) {
  const { t } = useTranslation(undefined, { keyPrefix: 'admin_console' });
  const { currentTenantId } = useContext(TenantsContext);
  const api = useMessagingApi();
  const initialLimits = toLimitStrings(wallet);
  const [limits, setLimits] = useState(initialLimits);
  const [isSaving, setIsSaving] = useState(false);

  const parseChannelLimit = (channel: 'sms' | 'email', value: Nullable<string>) => {
    if (value === null) {
      return null;
    }
    if (value === initialLimits[channel]) {
      return channel === 'sms'
        ? wallet.smsDailySpendLimitMicroUsd
        : wallet.emailDailySpendLimitMicroUsd;
    }
    const cents = parseUsdCents(value);
    return cents === undefined ? undefined : cents * 10_000;
  };

  const parsedLimits = {
    sms: parseChannelLimit('sms', limits.sms),
    email: parseChannelLimit('email', limits.email),
  };
  const isDirty =
    parsedLimits.sms !== wallet.smsDailySpendLimitMicroUsd ||
    parsedLimits.email !== wallet.emailDailySpendLimitMicroUsd;
  const isValid = parsedLimits.sms !== undefined && parsedLimits.email !== undefined;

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
    if (
      !isManageable ||
      parsedLimits.sms === undefined ||
      parsedLimits.email === undefined ||
      isSaving
    ) {
      return;
    }
    setIsSaving(true);
    try {
      const updated = await api
        .patch(`${getMessagingWalletKey(currentTenantId)}/settings`, {
          json: {
            smsDailySpendLimitMicroUsd: parsedLimits.sms,
            emailDailySpendLimitMicroUsd: parsedLimits.email,
          },
        })
        .json<MessagingWallet>();
      setLimits(toLimitStrings(updated));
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
                error={parsedLimits[channel] === undefined && t('tenants.messaging.limit_error')}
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

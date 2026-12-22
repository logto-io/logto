import { type Nullable } from '@silverhand/essentials';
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
import InlineNotification from '@/ds-components/InlineNotification';
import TextInput from '@/ds-components/TextInput';
import { useGlobalRequestErrorHandler } from '@/hooks/use-api';
import { formatMicroUsd } from '@/utils/messaging';

import styles from './index.module.scss';
import { formatResetTime, parseUsdCents } from './utils';

type Props = {
  readonly wallet: MessagingWallet;
  readonly isManageable: boolean;
  readonly onSaved: (wallet: MessagingWallet) => void;
  readonly onRefreshed: (wallet: MessagingWallet) => void;
  readonly onDirtyChange: (isDirty: boolean) => void;
};

type Draft = {
  /** The saved limit when editing began. */
  baseLimit: Nullable<number>;
  amount: string;
  unlimited: boolean;
};

const createDraft = (limit: Nullable<number>): Draft => ({
  baseLimit: limit,
  amount: limit === null ? '' : String(limit / 1_000_000),
  unlimited: limit === null,
});

function SpendLimits({ wallet, isManageable, onSaved, onRefreshed, onDirtyChange }: Props) {
  const { t } = useTranslation(undefined, { keyPrefix: 'admin_console' });
  const { currentTenantId } = useContext(TenantsContext);
  const api = useMessagingApi({ hideErrorToast: true });
  const { handleError } = useGlobalRequestErrorHandler();
  const limit = wallet.smsDailySpendLimitMicroUsd;
  const [draft, setDraft] = useState<Draft>();
  const currentDraft = draft ?? createDraft(limit);
  const { baseLimit, amount, unlimited } = currentDraft;
  const [isSaving, setIsSaving] = useState(false);
  const cents = parseUsdCents(amount);
  const parsed = unlimited
    ? null
    : baseLimit !== null && amount === String(baseLimit / 1_000_000)
      ? baseLimit
      : cents === undefined
        ? undefined
        : cents * 10_000;
  const isDirty = parsed !== limit;
  const hasConflict = isDirty && limit !== baseLimit;
  const formatLimit = (value: Nullable<number>) =>
    value === null ? t('tenants.messaging.unlimited') : formatMicroUsd(value);

  useEffect(() => {
    onDirtyChange(isDirty);
  }, [isDirty, onDirtyChange]);

  useEffect(
    () => () => {
      onDirtyChange(false);
    },
    [onDirtyChange]
  );

  const handleSaveError = async (error: unknown) => {
    if (!(error instanceof HTTPError)) {
      toast.error(error instanceof Error ? error.message : t('general.unknown_error'));
      return;
    }
    if (error.response.status !== 409) {
      await handleError(error.response);
      return;
    }
    try {
      onRefreshed(await api.get(getMessagingWalletKey(currentTenantId)).json<MessagingWallet>());
    } catch {
      await handleError(error.response);
    }
  };

  const save = async () => {
    if (!isManageable || parsed === undefined || isSaving) {
      return;
    }
    setIsSaving(true);
    try {
      const updated = await api
        .patch(`${getMessagingWalletKey(currentTenantId)}/settings`, {
          json: {
            smsDailySpendLimitMicroUsd: parsed,
            expectedSmsDailySpendLimitMicroUsd: limit,
          },
        })
        .json<MessagingWallet>();
      onSaved(updated);
      toast.success(t('general.saved'));
    } catch (error: unknown) {
      await handleSaveError(error);
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className={styles.fields}>
      {hasConflict && (
        <div role="alert">
          <InlineNotification severity="alert">
            {t('tenants.messaging.limit_conflict', {
              current: formatLimit(limit),
              draft: parsed === undefined ? '–' : formatLimit(parsed),
            })}
          </InlineNotification>
        </div>
      )}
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
              setDraft({ ...currentDraft, amount: currentTarget.value });
            }}
          />
          <Checkbox
            className={styles.limitToggle}
            checked={unlimited}
            disabled={!isManageable || isSaving}
            label={t('tenants.messaging.unlimited')}
            onChange={(value) => {
              setDraft({ ...currentDraft, unlimited: value });
            }}
          />
        </div>
        {parsed === undefined && (
          <div id="sms-limit-error" role="alert" className={styles.limitError}>
            {t('tenants.messaging.limit_error')}
          </div>
        )}
      </FormField>
      <div className={styles.actions}>
        {hasConflict && (
          <Button
            title="general.discard"
            disabled={isSaving}
            onClick={() => {
              setDraft(undefined);
            }}
          />
        )}
        <Button
          title={hasConflict ? 'tenants.messaging.reapply_limit' : 'general.save'}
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

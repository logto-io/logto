import { ServiceConnector } from '@logto/connector-kit';
import { onKeyDownHandler } from '@logto/shared/a11y';
import { trySafe } from '@silverhand/essentials';
import { HTTPError } from 'ky';
import { useContext, useEffect, useState } from 'react';
import { useForm } from 'react-hook-form';
import { useTranslation } from 'react-i18next';
import { useParams } from 'react-router-dom';

import {
  useHostedSmsAvailability,
  useMessagingCountries,
  useMessagingWallet,
} from '@/cloud/hooks/use-messaging';
import { type MessagingCountries } from '@/cloud/types/messaging';
import Button from '@/ds-components/Button';
import FormField from '@/ds-components/FormField';
import InlineNotification from '@/ds-components/InlineNotification';
import TextInput from '@/ds-components/TextInput';
import useApi, { useGlobalRequestErrorHandler } from '@/hooks/use-api';
import useCurrentTenantScopes from '@/hooks/use-current-tenant-scopes';
import { SmsDestinationsContext } from '@/pages/ConnectorDetails/SmsSummary/SmsDestinationsContext';
import { trySubmitSafe } from '@/utils/form';
import { formatMicroUsd, getLimitTooLowValues, getLowestSmsPrice } from '@/utils/messaging';

import {
  DraftSmsCountriesContext,
  getDestination,
  getServerBlocker,
  getSmsBlocker,
} from './hosted-sms';
import styles from './index.module.scss';

type Props = {
  readonly className?: string;
  readonly updateUsage?: () => void;
};

type TestResult = 'accepted' | ReturnType<typeof getServerBlocker>;

const getBlockingReason = (result: TestResult) =>
  result === 'accepted' || result === 'rejected' ? undefined : result;

const actions = {
  no_countries: { action: 'connectors.sms.enable' },
  disabled: { action: 'connectors.sms.enable' },
  unsaved: {},
  unsupported: { action: 'connectors.sms.coverage' },
  balance: {
    action: 'tenants.messaging.top_up',
    href: '/tenant-settings/subscription?action=top-up#messaging-credits',
  },
  paused: {
    action: 'connectors.sms.edit_limit',
    href: '/tenant-settings/subscription?action=limit#messaging-credits',
  },
  limit: {
    action: 'connectors.sms.edit_limit',
    href: '/tenant-settings/subscription?action=limit#messaging-credits',
  },
  limit_too_low: {
    action: 'connectors.sms.edit_limit',
    href: '/tenant-settings/subscription?action=limit#messaging-credits',
  },
  plan: { action: 'upsell.upgrade_plan', href: '/tenant-settings/subscription' },
} as const;

function BlockedNotice({
  reason,
  country,
  countryCode,
  rate,
  countries,
}: {
  readonly reason: keyof typeof actions;
  readonly country?: string;
  readonly countryCode?: string;
  readonly rate?: MessagingCountries['supportedCountries'][number];
  readonly countries?: MessagingCountries;
}) {
  const { t } = useTranslation(undefined, { keyPrefix: 'admin_console' });
  const {
    access: { canManageTenant },
  } = useCurrentTenantScopes();
  const showDestinations = useContext(SmsDestinationsContext);
  const price = rate?.priceMicroUsd ?? (countries && getLowestSmsPrice(countries));
  const needsAdmin = !canManageTenant && reason !== 'unsupported';
  const action = actions[reason];
  return (
    <InlineNotification
      severity="alert"
      {...(!needsAdmin && action)}
      onClick={
        'href' in action
          ? undefined
          : () => {
              showDestinations(reason === 'disabled' ? countryCode : undefined);
            }
      }
    >
      {reason === 'no_countries' || reason === 'limit_too_low'
        ? t(`tenants.messaging.${reason}`, price === undefined ? {} : getLimitTooLowValues(price))
        : t(`connectors.sms.${reason}`, { country })}
      {needsAdmin && ` ${t('connectors.sms.admin')}`}
    </InlineNotification>
  );
}

function HostedSmsTester({ className, updateUsage }: Props) {
  const { t, i18n } = useTranslation(undefined, { keyPrefix: 'admin_console' });
  const { connectorId } = useParams();
  const { isEligible } = useHostedSmsAvailability();
  const wallet = useMessagingWallet();
  const countries = useMessagingCountries();
  const draftCountries = useContext(DraftSmsCountriesContext);
  const api = useApi({ hideErrorToast: true });
  const { handleError } = useGlobalRequestErrorHandler();
  const [result, setResult] = useState<TestResult>();
  const {
    register,
    watch,
    handleSubmit,
    formState: { isSubmitting, touchedFields },
  } = useForm<{ phone: string }>({ defaultValues: { phone: '' } });
  const phone = watch('phone');
  const destination = getDestination(phone);
  const country =
    destination &&
    new Intl.DisplayNames([i18n.language], { type: 'region' }).of(destination.countryCode);
  const rate = countries.data?.supportedCountries.find(
    ({ countryCode }) => countryCode === destination?.countryCode
  );
  const error = wallet.error ?? countries.error;
  const blocker = isEligible
    ? wallet.data &&
      countries.data &&
      getSmsBlocker(countries.data, wallet.data, destination?.countryCode, draftCountries)
    : 'plan';
  const reason = blocker ?? getBlockingReason(result);
  const canSend = Boolean(!isSubmitting && !error && !reason && wallet.data && rate);
  const invalid = Boolean(touchedFields.phone && phone && !destination);

  useEffect(() => {
    setResult((previous) => (getBlockingReason(previous) ? undefined : previous));
  }, [wallet.data, countries.data, isEligible]);

  const { mutate: refreshWallet } = wallet;
  useEffect(() => {
    if (reason !== 'limit') {
      return;
    }
    const now = new Date();
    const midnight = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() + 1);
    const timer = window.setTimeout(() => {
      void refreshWallet();
    }, midnight - now.getTime());
    return () => {
      window.clearTimeout(timer);
    };
  }, [reason, refreshWallet, wallet.data?.usageDate]);

  const refresh = () => {
    void wallet.mutate();
    void countries.mutate();
  };

  const send = handleSubmit(
    trySubmitSafe(async () => {
      if (!canSend || !destination) {
        return;
      }
      setResult(undefined);
      try {
        await api.post(`api/connectors/${ServiceConnector.Sms}/test`, {
          json: { config: {}, phone: destination.phone },
        });
        setResult('accepted');
        updateUsage?.();
      } catch (error: unknown) {
        if (!(error instanceof HTTPError)) {
          throw error;
        }
        const body = await trySafe(async () =>
          error.response.clone().json<{ data?: { reason?: unknown } }>()
        );
        const blocked = getServerBlocker(body?.data?.reason);
        if (blocked) {
          setResult(blocked);
        } else {
          await handleError(error.response);
        }
        refresh();
      }
    })
  );

  return (
    <div className={className}>
      <div className={styles.fields}>
        <FormField title="connector_details.test_sms_sender" className={styles.textField}>
          <TextInput
            type="tel"
            aria-label={t('connector_details.test_sms_sender')}
            placeholder={t('connector_details.test_sms_placeholder')}
            disabled={isSubmitting}
            error={invalid}
            onKeyDown={onKeyDownHandler({ Enter: send })}
            {...register('phone', {
              onChange: () => {
                setResult(undefined);
              },
            })}
          />
        </FormField>
        <Button
          className={styles.send}
          disabled={!canSend}
          isLoading={isSubmitting}
          title="connector_details.send"
          type="outline"
          onClick={send}
        />
      </div>
      <div className={styles.feedback} aria-live="polite">
        {invalid && (
          <div className={styles.error}>{t('connector_details.send_error_invalid_format')}</div>
        )}
        {rate && !error && reason !== 'unsupported' && (
          <strong>
            {t('connectors.sms.rate', { country, price: formatMicroUsd(rate.priceMicroUsd) })}
          </strong>
        )}
        <div className={styles.description}>{t('connectors.sms.charge')}</div>
        {result === 'accepted' && (
          <InlineNotification
            severity="success"
            action="tenants.messaging.logs"
            href={`/connectors/passwordless/${connectorId}/delivery-logs`}
          >
            {t('connectors.sms.test_success')}
          </InlineNotification>
        )}
        {result === 'rejected' && (
          <InlineNotification severity="error">
            {t('connectors.sms.test_rejected')}
          </InlineNotification>
        )}
        {error && (
          <InlineNotification severity="error" action="general.retry" onClick={refresh}>
            {error.message}
          </InlineNotification>
        )}
        {reason && (
          <BlockedNotice
            reason={reason}
            country={country}
            countryCode={destination?.countryCode}
            rate={rate}
            countries={countries.data}
          />
        )}
      </div>
    </div>
  );
}

export default HostedSmsTester;

import { HTTPError } from 'ky';
import { type ReactNode, useCallback, useContext, useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import { toast } from 'react-hot-toast';
import { useTranslation } from 'react-i18next';

import {
  getMessagingCountriesKey,
  useHostedSmsAvailability,
  useMessagingApi,
  useMessagingCountries,
  useMessagingWallet,
} from '@/cloud/hooks/use-messaging';
import { type MessagingCountries, type MessagingWallet } from '@/cloud/types/messaging';
import { DraftSmsCountriesContext } from '@/components/ConnectorTester/hosted-sms';
import SmsUpsell from '@/components/CreateConnectorForm/SmsUpsell';
import DetailsForm from '@/components/DetailsForm';
import FormCard, { FormCardSkeleton } from '@/components/FormCard';
import UnsavedChangesAlertModal from '@/components/UnsavedChangesAlertModal';
import { TenantsContext } from '@/contexts/TenantsProvider';
import InlineNotification from '@/ds-components/InlineNotification';
import Tag from '@/ds-components/Tag';
import TextLink from '@/ds-components/TextLink';
import useCurrentTenantScopes from '@/hooks/use-current-tenant-scopes';
import { formatMicroUsd, getLimitTooLowValues, getLowestSmsPrice } from '@/utils/messaging';

import Countries from './Countries';
import { SmsDestinationsContext } from './SmsDestinationsContext';
import styles from './index.module.scss';

type Props = {
  readonly isDeleted?: boolean;
  readonly verificationLimits?: ReactNode;
  readonly children?: ReactNode;
};

const getWarning = (wallet: MessagingWallet, lowestPrice?: number) => {
  const { smsDailySpendLimitMicroUsd: limit, smsDailySpendMicroUsd, paidBalanceMicroUsd } = wallet;
  if (limit === 0) {
    return 'paused';
  }
  if (lowestPrice === undefined) {
    return 'no_countries';
  }
  if (limit !== null && limit < lowestPrice) {
    return 'limit_too_low';
  }
  if (limit !== null && limit - smsDailySpendMicroUsd < lowestPrice) {
    return 'limit_reached';
  }
  if (paidBalanceMicroUsd === 0) {
    return 'empty_balance';
  }
  if (paidBalanceMicroUsd < 5_000_000) {
    return 'low_balance';
  }
};

const getWalletLink = (warning: ReturnType<typeof getWarning>, canManageTenant: boolean) => {
  if (!canManageTenant) {
    return { to: '/tenant-settings/messaging', label: 'tenants.messaging.title' } as const;
  }
  if (warning === 'paused' || warning === 'limit_too_low' || warning === 'limit_reached') {
    return {
      to: '/tenant-settings/subscription?action=limit#messaging-credits',
      label: 'tenants.messaging.edit_limit',
    } as const;
  }
  if (warning === 'low_balance' || warning === 'empty_balance') {
    return {
      to: '/tenant-settings/subscription?action=top-up#messaging-credits',
      label: 'tenants.messaging.top_up',
    } as const;
  }
  return {
    to: '/tenant-settings/subscription#messaging-credits',
    label: 'tenants.messaging.title',
  } as const;
};

function SmsSummary({ isDeleted = false, verificationLimits, children }: Props) {
  const { t } = useTranslation(undefined, { keyPrefix: 'admin_console' });
  const { currentTenantId } = useContext(TenantsContext);
  const { isEligible } = useHostedSmsAvailability();
  const {
    access: { canManageTenant },
  } = useCurrentTenantScopes();
  const api = useMessagingApi();
  const wallet = useMessagingWallet();
  const countries = useMessagingCountries();
  const [draftAllowed, setDraftAllowed] = useState<string[]>();
  const [isSaving, setIsSaving] = useState(false);
  const [search, setSearch] = useState('');
  const destinationsRef = useRef<HTMLDivElement>(null);

  const showDestinations = useCallback((countryCode?: string) => {
    // Render the unfiltered list first, so the row exists when it is looked up.
    flushSync(() => {
      setSearch('');
    });
    const destinations = destinationsRef.current;
    const checkbox =
      countryCode &&
      destinations?.querySelector<HTMLElement>(`[data-country="${countryCode}"] [role="checkbox"]`);
    if (checkbox) {
      checkbox.scrollIntoView({ block: 'center' });
      checkbox.focus({ preventScroll: true });
      return;
    }
    destinations?.scrollIntoView();
    destinations?.querySelector('input')?.focus({ preventScroll: true });
  }, []);

  if (!isEligible) {
    return (
      <div className={styles.upsell}>
        <SmsUpsell />
        {children}
      </div>
    );
  }

  const error = wallet.error ?? countries.error;
  const lowestPrice = countries.data && getLowestSmsPrice(countries.data);
  const warning = wallet.data && countries.data && getWarning(wallet.data, lowestPrice);
  const link = getWalletLink(warning, canManageTenant);
  const savedAllowed = countries.data?.smsAllowedCountries ?? [];
  const allowed = draftAllowed ?? savedAllowed;
  const supportedCodes = new Set(
    countries.data?.supportedCountries.map(({ countryCode }) => countryCode)
  );
  const excludedCodes = new Set(countries.data?.excludedCountries);
  const hasUnavailableAllowed = Boolean(
    countries.data && allowed.some((code) => excludedCodes.has(code) || !supportedCodes.has(code))
  );
  const isDirty =
    Boolean(countries.data) &&
    draftAllowed !== undefined &&
    draftAllowed.slice().sort().join(',') !== savedAllowed.slice().sort().join(',');

  const save = async () => {
    if (!canManageTenant || !countries.data || isSaving || hasUnavailableAllowed) {
      return;
    }
    setIsSaving(true);
    try {
      const updated = await api
        .patch(`${getMessagingCountriesKey(currentTenantId)}/settings`, {
          json: { smsAllowedCountries: allowed },
        })
        .json<MessagingCountries>();
      await countries.mutate(updated, false);
      setDraftAllowed(undefined);
      toast.success(t('general.saved'));
    } catch (saveError: unknown) {
      // HTTPError is already handled by useStaticApi's global error handler.
      if (!(saveError instanceof HTTPError)) {
        toast.error(saveError instanceof Error ? saveError.message : t('general.unknown_error'));
      }
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <>
      <DetailsForm
        autoComplete="off"
        isDirty={isDirty}
        isSubmitting={isSaving}
        isSubmitDisabled={hasUnavailableAllowed}
        onDiscard={() => {
          setDraftAllowed(undefined);
        }}
        onSubmit={save}
      >
        {error && (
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
        )}
        {wallet.data && countries.data ? (
          <FormCard
            title="tenants.messaging.upsell_title"
            tag={
              !warning &&
              !error && (
                <Tag type="state" status="success">
                  {t('tenants.messaging.ready')}
                </Tag>
              )
            }
          >
            <div className={styles.fields}>
              <div className={styles.row}>
                <span>
                  {t('tenants.messaging.balance')}:{' '}
                  <strong>{formatMicroUsd(wallet.data.paidBalanceMicroUsd)}</strong>
                </span>
                <TextLink to={link.to}>{t(link.label)}</TextLink>
              </div>
              {verificationLimits}
              {warning && (
                <InlineNotification severity="alert">
                  {t(
                    `tenants.messaging.${warning}`,
                    lowestPrice === undefined ? {} : getLimitTooLowValues(lowestPrice)
                  )}
                </InlineNotification>
              )}
            </div>
          </FormCard>
        ) : (
          !error && <FormCardSkeleton />
        )}
        {countries.data && (
          <div ref={destinationsRef}>
            <Countries
              countries={countries.data}
              allowed={allowed}
              isManageable={canManageTenant}
              isSaving={isSaving}
              search={search}
              onSearch={setSearch}
              onChange={setDraftAllowed}
            />
          </div>
        )}
        <DraftSmsCountriesContext.Provider value={draftAllowed}>
          <SmsDestinationsContext.Provider value={showDestinations}>
            {children}
          </SmsDestinationsContext.Provider>
        </DraftSmsCountriesContext.Provider>
      </DetailsForm>
      <UnsavedChangesAlertModal hasUnsavedChanges={!isDeleted && isDirty} />
    </>
  );
}

export default SmsSummary;

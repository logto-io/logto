import { HTTPError } from 'ky';
import { getCountries, getCountryCallingCode, isSupportedCountry } from 'libphonenumber-js';
import { type ReactNode, useContext, useEffect, useMemo, useState } from 'react';
import { toast } from 'react-hot-toast';
import { useTranslation } from 'react-i18next';

import { getMessagingCountriesKey, useMessagingApi } from '@/cloud/hooks/use-messaging';
import { type MessagingCountries } from '@/cloud/types/messaging';
import FormCard from '@/components/FormCard';
import { EditableFieldScope } from '@/contexts/ReadOnlyFieldScope';
import { TenantsContext } from '@/contexts/TenantsProvider';
import Button from '@/ds-components/Button';
import Checkbox from '@/ds-components/Checkbox';
import InlineNotification from '@/ds-components/InlineNotification';
import TextInput from '@/ds-components/TextInput';

import styles from './index.module.scss';
import { formatMicroUsd } from './utils';

type Props = {
  readonly countries: MessagingCountries;
  readonly isManageable: boolean;
  readonly onSaved: (countries: MessagingCountries) => void;
  readonly onDirtyChange: (isDirty: boolean) => void;
};

const useCountryRows = (countries: MessagingCountries) => {
  const { i18n } = useTranslation();
  return useMemo(() => {
    const names = new Intl.DisplayNames([i18n.language], { type: 'region' });
    const prices = new Map(
      countries.supportedCountries.map(({ countryCode, priceMicroUsd }) => [
        countryCode,
        priceMicroUsd,
      ])
    );
    return [
      ...new Set([
        ...getCountries(),
        ...countries.excludedCountries,
        ...countries.smsAllowedCountries,
        ...prices.keys(),
      ]),
    ]
      .map((code) => ({
        code,
        label: `${names.of(code) ?? code} (${code})`,
        callingCode: isSupportedCountry(code) ? getCountryCallingCode(code) : undefined,
        wasEnabled: countries.smsAllowedCountries.includes(code),
        price: countries.excludedCountries.includes(code) ? undefined : prices.get(code),
      }))
      .slice()
      .sort(
        (first, second) =>
          Number(second.price !== undefined) - Number(first.price !== undefined) ||
          Number(second.wasEnabled) - Number(first.wasEnabled) ||
          first.label.localeCompare(second.label, i18n.language)
      );
  }, [countries, i18n.language]);
};

function Countries({ countries, isManageable, onSaved, onDirtyChange }: Props) {
  const { t } = useTranslation(undefined, { keyPrefix: 'admin_console' });
  const { currentTenantId } = useContext(TenantsContext);
  const api = useMessagingApi();
  const [allowed, setAllowed] = useState(countries.smsAllowedCountries);
  const [isSaving, setIsSaving] = useState(false);
  const isDirty =
    allowed.slice().sort().join(',') !== countries.smsAllowedCountries.slice().sort().join(',');
  useEffect(() => {
    onDirtyChange(isDirty);
  }, [isDirty, onDirtyChange]);
  useEffect(
    () => () => {
      onDirtyChange(false);
    },
    [onDirtyChange]
  );
  const countryRows = useCountryRows(countries);
  const unavailable = countryRows.filter(
    ({ code, price }) => price === undefined && allowed.includes(code)
  );

  const save = async () => {
    if (!isManageable || isSaving) {
      return;
    }
    setIsSaving(true);
    try {
      const updated = await api
        .patch(`${getMessagingCountriesKey(currentTenantId)}/settings`, {
          json: { smsAllowedCountries: allowed },
        })
        .json<MessagingCountries>();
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
      title="tenants.messaging.countries"
      description="tenants.messaging.countries_description"
    >
      <div className={styles.fields}>
        {unavailable.map(({ code, label }) => (
          <InlineNotification
            key={code}
            severity="alert"
            action={isManageable && !isSaving ? 'general.remove' : undefined}
            onClick={() => {
              setAllowed(allowed.filter((value) => value !== code));
            }}
          >
            {t('tenants.messaging.no_longer_supported', { country: label })}
          </InlineNotification>
        ))}
        <CountryList
          countryRows={countryRows}
          enabledCount={allowed.length - unavailable.length}
          renderLabel={(code, label) => (
            <Checkbox
              checked={allowed.includes(code)}
              disabled={!isManageable || isSaving}
              label={label}
              onChange={(checked) => {
                setAllowed(
                  checked ? [...allowed, code] : allowed.filter((value) => value !== code)
                );
              }}
            />
          )}
        />
        {isManageable && (
          <div>
            <Button
              title="general.save"
              type="primary"
              disabled={!isDirty || unavailable.length > 0}
              isLoading={isSaving}
              onClick={save}
            />
          </div>
        )}
      </div>
    </FormCard>
  );
}

type CountryListProps = {
  readonly countryRows: ReturnType<typeof useCountryRows>;
  readonly enabledCount?: number;
  readonly renderLabel?: (code: string, label: string) => ReactNode;
};

export function CountryRates({ countries }: { readonly countries: MessagingCountries }) {
  const countryRows = useCountryRows(countries);
  return <CountryList countryRows={countryRows} />;
}

function CountryList({ countryRows, enabledCount, renderLabel }: CountryListProps) {
  const { t } = useTranslation(undefined, { keyPrefix: 'admin_console' });
  const [search, setSearch] = useState('');
  const query = search.trim().toLowerCase();
  const callingCodeQuery = query.replace(/^\+/, '');
  const results = countryRows.filter(({ label, callingCode, price }) =>
    query
      ? label.toLowerCase().includes(query) || callingCode === callingCodeQuery
      : price !== undefined
  );

  return (
    <>
      <EditableFieldScope>
        <TextInput
          aria-label={t('tenants.messaging.search_countries')}
          placeholder={t('tenants.messaging.search_countries')}
          value={search}
          onChange={({ currentTarget }) => {
            setSearch(currentTarget.value);
          }}
        />
      </EditableFieldScope>
      <div className={renderLabel ? styles.countryList : styles.rateList}>
        <div className={styles.countryHeader}>
          <span className={renderLabel && styles.selection}>
            {t('tenants.messaging.country')}
            {enabledCount !== undefined &&
              ` · ${t('tenants.messaging.enabled_count', { total: enabledCount })}`}
          </span>
          <span>{t('tenants.messaging.rate')}</span>
        </div>
        {results.length === 0 && (
          <div className={styles.country}>
            <span className={styles.muted}>
              {t(query ? 'tenants.messaging.no_matching_country' : 'tenants.messaging.unsupported')}
            </span>
            {query && (
              <EditableFieldScope>
                <Button
                  type="text"
                  title="general.clear"
                  onClick={() => {
                    setSearch('');
                  }}
                />
              </EditableFieldScope>
            )}
          </div>
        )}
        {results.map(({ code, label, callingCode, price }) => (
          <div key={code} className={styles.country}>
            <div className={styles.row}>
              {price === undefined ? (
                <span className={styles.muted}>{label}</span>
              ) : (
                (renderLabel?.(code, label) ?? label)
              )}
              {callingCode && (
                <bdi className={styles.muted} dir="ltr">
                  +{callingCode}
                </bdi>
              )}
            </div>
            <span className={styles.muted}>
              {price === undefined ? t('tenants.messaging.unsupported') : formatMicroUsd(price)}
            </span>
          </div>
        ))}
      </div>
    </>
  );
}

export default Countries;

import { getCountries, getCountryCallingCode, isSupportedCountry } from 'libphonenumber-js';
import { type ReactNode, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';

import { type MessagingCountries } from '@/cloud/types/messaging';
import FormCard from '@/components/FormCard';
import { EditableFieldScope } from '@/contexts/ReadOnlyFieldScope';
import Button from '@/ds-components/Button';
import Checkbox from '@/ds-components/Checkbox';
import InlineNotification from '@/ds-components/InlineNotification';
import TextInput from '@/ds-components/TextInput';
import { formatMicroUsd } from '@/utils/messaging';

import styles from './index.module.scss';

type Props = {
  readonly countries: MessagingCountries;
  readonly allowed: string[];
  readonly isManageable: boolean;
  readonly isSaving: boolean;
  readonly search: string;
  readonly onSearch: (search: string) => void;
  readonly onChange: (allowed: string[]) => void;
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

function Countries({
  countries,
  allowed,
  isManageable,
  isSaving,
  search,
  onSearch,
  onChange,
}: Props) {
  const { t } = useTranslation(undefined, { keyPrefix: 'admin_console' });
  const countryRows = useCountryRows(countries);
  const unavailable = countryRows.filter(
    ({ code, price }) => price === undefined && allowed.includes(code)
  );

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
              onChange(allowed.filter((value) => value !== code));
            }}
          >
            {t('tenants.messaging.no_longer_supported', { country: label })}
          </InlineNotification>
        ))}
        <CountryList
          countryRows={countryRows}
          search={search}
          enabledCount={allowed.length - unavailable.length}
          hasUnsavedCount={countryRows.some(
            ({ code, price, wasEnabled }) =>
              price !== undefined && wasEnabled !== allowed.includes(code)
          )}
          renderLabel={(code, label) => (
            <Checkbox
              checked={allowed.includes(code)}
              disabled={!isManageable || isSaving}
              label={label}
              onChange={(checked) => {
                onChange(checked ? [...allowed, code] : allowed.filter((value) => value !== code));
              }}
            />
          )}
          onSearch={onSearch}
        />
      </div>
    </FormCard>
  );
}

type CountryListProps = {
  readonly countryRows: ReturnType<typeof useCountryRows>;
  readonly search: string;
  readonly onSearch: (search: string) => void;
  readonly enabledCount?: number;
  readonly hasUnsavedCount?: boolean;
  readonly renderLabel?: (code: string, label: string) => ReactNode;
};

export function CountryRates({ countries }: { readonly countries: MessagingCountries }) {
  const countryRows = useCountryRows(countries);
  const [search, setSearch] = useState('');
  return <CountryList countryRows={countryRows} search={search} onSearch={setSearch} />;
}

function CountryList({
  countryRows,
  search,
  onSearch,
  enabledCount,
  hasUnsavedCount,
  renderLabel,
}: CountryListProps) {
  const { t } = useTranslation(undefined, { keyPrefix: 'admin_console' });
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
            onSearch(currentTarget.value);
          }}
        />
      </EditableFieldScope>
      <div className={renderLabel ? styles.countryList : styles.rateList}>
        <div className={styles.countryHeader}>
          <span className={renderLabel && styles.selection}>
            {t('tenants.messaging.country')}
            {enabledCount !== undefined &&
              ` · ${
                hasUnsavedCount
                  ? t('tenants.messaging.enabled_count_unsaved', { total: enabledCount })
                  : t('tenants.messaging.enabled_count', { total: enabledCount })
              }`}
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
                    onSearch('');
                  }}
                />
              </EditableFieldScope>
            )}
          </div>
        )}
        {results.map(({ code, label, callingCode, price }) => (
          <div key={code} className={styles.country} data-country={code}>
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

import { getCountries } from 'libphonenumber-js';
import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';

import { type MessagingCountries } from '@/cloud/types/messaging';
import FormCard from '@/components/FormCard';
import { EditableFieldScope } from '@/contexts/ReadOnlyFieldScope';
import Checkbox from '@/ds-components/Checkbox';
import TextInput from '@/ds-components/TextInput';
import { formatMicroUsd } from '@/utils/messaging';

import styles from './index.module.scss';

type Props = {
  readonly countries: MessagingCountries;
  readonly allowed: string[];
  readonly isManageable: boolean;
  readonly isSaving: boolean;
  readonly onChange: (allowed: string[]) => void;
};

function Countries({ countries, allowed, isManageable, isSaving, onChange }: Props) {
  const { t, i18n } = useTranslation(undefined, { keyPrefix: 'admin_console' });
  const [search, setSearch] = useState('');

  const countryRows = useMemo(() => {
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
        name: names.of(code) ?? code,
        price: countries.excludedCountries.includes(code) ? undefined : prices.get(code),
      }))
      .slice()
      .sort(
        (first, second) =>
          Number(second.price !== undefined) - Number(first.price !== undefined) ||
          first.name.localeCompare(second.name, i18n.language)
      );
  }, [countries, i18n.language]);

  return (
    <FormCard
      title="tenants.messaging.countries"
      description="tenants.messaging.countries_description"
    >
      <div className={styles.fields}>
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
        <div className={styles.countryList}>
          <div className={styles.countryHeader}>
            <span>{t('tenants.messaging.country')}</span>
            <span>{t('tenants.messaging.rate')}</span>
          </div>
          {countryRows
            .filter(({ name, code }) =>
              `${name} ${code}`.toLocaleLowerCase().includes(search.trim().toLocaleLowerCase())
            )
            .map(({ code, name, price }) => (
              <div key={code} className={styles.country}>
                <Checkbox
                  checked={allowed.includes(code)}
                  disabled={
                    !isManageable || isSaving || (price === undefined && !allowed.includes(code))
                  }
                  label={`${name} (${code})`}
                  onChange={(checked) => {
                    onChange(
                      checked ? [...allowed, code] : allowed.filter((value) => value !== code)
                    );
                  }}
                />
                <span className={styles.muted}>
                  {price === undefined ? t('tenants.messaging.unsupported') : formatMicroUsd(price)}
                </span>
              </div>
            ))}
        </div>
      </div>
    </FormCard>
  );
}

export default Countries;

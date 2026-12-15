import { HTTPError } from 'ky';
import { getCountries } from 'libphonenumber-js';
import { useContext, useEffect, useMemo, useState } from 'react';
import { toast } from 'react-hot-toast';
import { useTranslation } from 'react-i18next';

import { getMessagingCountriesKey, useMessagingApi } from '@/cloud/hooks/use-messaging';
import { type MessagingCountries } from '@/cloud/types/messaging';
import FormCard from '@/components/FormCard';
import { EditableFieldScope } from '@/contexts/ReadOnlyFieldScope';
import { TenantsContext } from '@/contexts/TenantsProvider';
import Button from '@/ds-components/Button';
import Checkbox from '@/ds-components/Checkbox';
import TextInput from '@/ds-components/TextInput';

import styles from './index.module.scss';
import { formatMicroUsd } from './utils';

type Props = {
  readonly countries: MessagingCountries;
  readonly isManageable: boolean;
  readonly onSaved: (countries: MessagingCountries) => void;
  readonly onDirtyChange: (isDirty: boolean) => void;
};

function Countries({ countries, isManageable, onSaved, onDirtyChange }: Props) {
  const { t, i18n } = useTranslation(undefined, { keyPrefix: 'admin_console' });
  const { currentTenantId } = useContext(TenantsContext);
  const api = useMessagingApi();
  const [allowed, setAllowed] = useState(countries.smsAllowedCountries);
  const [search, setSearch] = useState('');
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
                    setAllowed(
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
        {isManageable && (
          <div>
            <Button
              title="general.save"
              type="primary"
              disabled={!isDirty}
              isLoading={isSaving}
              onClick={save}
            />
          </div>
        )}
      </div>
    </FormCard>
  );
}

export default Countries;

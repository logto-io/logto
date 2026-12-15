import { type ApplicationType } from '@logto/schemas';
import { useTranslation } from 'react-i18next';

import Search from '@/ds-components/Search';
import Select from '@/ds-components/Select';
import { applicationTypeI18nKey } from '@/types/applications';

import styles from '../index.module.scss';

type Props = {
  readonly keyword: string;
  readonly types: ApplicationType[];
  readonly type?: ApplicationType;
  readonly onChange: (filters: { keyword?: string; type?: ApplicationType }) => void;
};

function ApplicationFilters({ keyword, types, type, onChange }: Props) {
  const { t } = useTranslation(undefined, { keyPrefix: 'admin_console' });

  return (
    <div className={styles.filters}>
      <Search
        defaultValue={keyword}
        placeholder={t('general.search_placeholder')}
        isClearable={Boolean(keyword)}
        onSearch={(keyword) => {
          onChange({ keyword });
        }}
        onClearSearch={() => {
          onChange({ keyword: '' });
        }}
      />
      <Select
        isClearable
        className={styles.typeFilter}
        value={type}
        placeholder={t('applications.select_application_type')}
        options={types.map((value) => ({
          value,
          title: t(`${applicationTypeI18nKey[value]}.title`),
        }))}
        onChange={(type) => {
          onChange({ type });
        }}
      />
    </div>
  );
}

export default ApplicationFilters;

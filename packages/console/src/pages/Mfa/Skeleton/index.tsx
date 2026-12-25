import { useTranslation } from 'react-i18next';

import { FormCardSkeleton } from '@/components/FormCard';

import styles from './index.module.scss';

function Skeleton() {
  const { t } = useTranslation(undefined, { keyPrefix: 'admin_console' });

  return (
    <div role="status" aria-label={t('general.loading')} className={styles.container}>
      <FormCardSkeleton formFieldCount={1} />
      <FormCardSkeleton formFieldCount={1} />
    </div>
  );
}

export default Skeleton;

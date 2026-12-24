import type { AdminConsoleKey } from '@logto/phrases';
import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';

import CardTitle from '@/ds-components/CardTitle';
import TableRows from '@/ds-components/Table/Skeleton';
import pageLayout from '@/scss/page-layout.module.scss';

import styles from './index.module.scss';

type HeadingProps = {
  readonly title: AdminConsoleKey;
  readonly subtitle: AdminConsoleKey;
};

type Props = HeadingProps & {
  readonly children: ReactNode;
};

function PageSkeleton({ title, subtitle, children }: Props) {
  const { t } = useTranslation(undefined, { keyPrefix: 'admin_console' });

  return (
    <div className={pageLayout.container}>
      <CardTitle title={title} subtitle={subtitle} />
      <div role="status" aria-label={t('general.loading')}>
        <div aria-hidden="true" className={styles.content}>
          {children}
        </div>
      </div>
    </div>
  );
}

type TablePageProps = HeadingProps & {
  readonly columnSpans: number[];
  readonly hasTabs?: boolean;
  readonly hasFilter?: boolean;
};

export function TablePageSkeleton({
  title,
  subtitle,
  columnSpans,
  hasTabs,
  hasFilter,
}: TablePageProps) {
  return (
    <PageSkeleton title={title} subtitle={subtitle}>
      {hasTabs && <div className={styles.tabs} />}
      <div className={styles.table}>
        {hasFilter && <div className={styles.filter} />}
        <table>
          <thead>
            <tr>
              {columnSpans.map((span, index) => (
                // eslint-disable-next-line react/no-array-index-key -- Static placeholders have no state or identity.
                <th key={index} colSpan={span}>
                  <div className={styles.heading} />
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            <TableRows columnSpans={columnSpans} />
          </tbody>
        </table>
      </div>
    </PageSkeleton>
  );
}

export default PageSkeleton;

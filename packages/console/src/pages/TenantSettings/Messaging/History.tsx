import { useContext, useState } from 'react';
import { useTranslation } from 'react-i18next';
import useSWR from 'swr';

import { getMessagingWalletKey, useMessagingApi } from '@/cloud/hooks/use-messaging';
import { type WalletLedger } from '@/cloud/types/messaging';
import EmptyDataPlaceholder from '@/components/EmptyDataPlaceholder';
import { defaultPageSize } from '@/consts';
import { TenantsContext } from '@/contexts/TenantsProvider';
import Button from '@/ds-components/Button';
import Table from '@/ds-components/Table';

import styles from './index.module.scss';
import { formatMicroUsd } from './utils';

type Props = {
  readonly isManageable: boolean;
  readonly onBeforeLeave: () => Promise<boolean>;
};

function History({ isManageable, onBeforeLeave }: Props) {
  const { t } = useTranslation(undefined, { keyPrefix: 'admin_console' });
  const { currentTenantId } = useContext(TenantsContext);
  const api = useMessagingApi();
  const [page, setPage] = useState(1);
  const base = `${getMessagingWalletKey(currentTenantId)}/ledger`;
  const { data, error, isLoading, mutate } = useSWR<WalletLedger, Error>([base, page], async () =>
    api
      .get(base, { searchParams: { type: 'top_up', page, page_size: defaultPageSize } })
      .json<WalletLedger>()
  );
  const openInvoice = async (id: string) => {
    try {
      if (!(await onBeforeLeave())) {
        return;
      }

      const { hostedInvoiceUrl } = await api
        .get(`${base}/${id}/hosted-invoice-url`)
        .json<{ hostedInvoiceUrl: string }>();
      window.location.assign(hostedInvoiceUrl);
    } catch {
      // The API hook displays the request error.
    }
  };

  return (
    <section>
      <h2 className={styles.sectionTitle}>{t('tenants.messaging.history')}</h2>
      <Table
        className={data?.entries.length ? undefined : styles.table}
        rowGroups={[{ key: 'top-ups', data: data?.entries }]}
        rowIndexKey="id"
        columns={[
          {
            title: t('connector_details.email_logs.time'),
            dataIndex: 'createdAt',
            render: ({ createdAt }) => new Date(createdAt).toLocaleString(),
          },
          {
            title: t('tenants.messaging.credited'),
            dataIndex: 'amountMicroUsd',
            render: ({ amountMicroUsd }) => formatMicroUsd(amountMicroUsd),
          },
          {
            title: t('tenants.messaging.platform_fee'),
            dataIndex: 'feeMicroUsd',
            render: ({ feeMicroUsd }) => formatMicroUsd(feeMicroUsd),
          },
          {
            title: '',
            dataIndex: 'invoice',
            render: ({ id, stripeInvoiceId }) =>
              isManageable && stripeInvoiceId ? (
                <Button
                  title="tenants.messaging.invoice"
                  type="text"
                  onClick={async () => openInvoice(id)}
                />
              ) : null,
          },
        ]}
        isLoading={isLoading}
        errorMessage={error?.message}
        placeholder={<EmptyDataPlaceholder />}
        pagination={{
          page,
          pageSize: defaultPageSize,
          totalCount: data?.totalCount,
          onChange: setPage,
        }}
        onRetry={async () => mutate()}
      />
    </section>
  );
}

export default History;

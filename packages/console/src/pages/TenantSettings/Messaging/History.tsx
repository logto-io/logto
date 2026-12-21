import { useContext, useState } from 'react';
import { useTranslation } from 'react-i18next';
import useSWR from 'swr';

import { getMessagingWalletKey, useMessagingApi } from '@/cloud/hooks/use-messaging';
import { type WalletLedger } from '@/cloud/types/messaging';
import EmptyDataPlaceholder from '@/components/EmptyDataPlaceholder';
import { defaultPageSize } from '@/consts';
import { TenantsContext } from '@/contexts/TenantsProvider';
import Table from '@/ds-components/Table';
import { formatMicroUsd } from '@/utils/messaging';

import InvoiceButton from './InvoiceButton';
import styles from './index.module.scss';

type Props = {
  readonly isManageable: boolean;
};

export const useTopUps = (page: number, refreshInterval = 0) => {
  const { currentTenantId } = useContext(TenantsContext);
  const api = useMessagingApi();
  const base = `${getMessagingWalletKey(currentTenantId)}/ledger`;
  return useSWR<WalletLedger, Error>(
    [base, page],
    async () =>
      api
        .get(base, { searchParams: { type: 'top_up', page, page_size: defaultPageSize } })
        .json<WalletLedger>(),
    { refreshInterval }
  );
};

function History({ isManageable }: Props) {
  const { t } = useTranslation(undefined, { keyPrefix: 'admin_console' });
  const [page, setPage] = useState(1);
  const { data, error, isLoading, mutate } = useTopUps(page);

  return (
    <section>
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
            render: ({ id }) => (isManageable ? <InvoiceButton entryId={id} /> : null),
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

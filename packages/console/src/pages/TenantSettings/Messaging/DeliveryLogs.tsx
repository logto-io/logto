import { useContext, useState } from 'react';
import { useTranslation } from 'react-i18next';
import useSWR from 'swr';

import { getMessagingCountriesKey, useMessagingApi } from '@/cloud/hooks/use-messaging';
import { type MessagingLogs } from '@/cloud/types/messaging';
import EmptyDataPlaceholder from '@/components/EmptyDataPlaceholder';
import { defaultPageSize } from '@/consts';
import { TenantsContext } from '@/contexts/TenantsProvider';
import Search from '@/ds-components/Search';
import Select from '@/ds-components/Select';
import Table from '@/ds-components/Table';
import Tag from '@/ds-components/Tag';

import styles from './index.module.scss';
import { formatMicroUsd } from './utils';

function DeliveryLogs() {
  const { t } = useTranslation(undefined, { keyPrefix: 'admin_console' });
  const { currentTenantId } = useContext(TenantsContext);
  const api = useMessagingApi();
  const [page, setPage] = useState(1);
  const [recipient, setRecipient] = useState('');
  const [status, setStatus] = useState<string>();
  const statusLabels = {
    sent: t('connectors.sms.accepted'),
    failed: t('connector_details.email_logs.status_failed'),
  };
  const base = `${getMessagingCountriesKey(currentTenantId)}/logs`;
  const { data, error, isLoading, mutate } = useSWR<MessagingLogs, Error>(
    [base, page, recipient, status],
    async () =>
      api
        .get(base, {
          searchParams: {
            page,
            page_size: defaultPageSize,
            channel: 'sms',
            ...(recipient && { recipient }),
            ...(status && { status }),
          },
        })
        .json<MessagingLogs>()
  );

  return (
    <section>
      <h2 className={styles.sectionTitle}>{t('tenants.messaging.logs')}</h2>
      <p className={styles.muted}>{t('connectors.sms.acceptance')}</p>
      <Table
        className={data?.logs.length ? undefined : styles.table}
        rowGroups={[{ key: 'logs', data: data?.logs }]}
        rowIndexKey="id"
        filter={
          <div className={styles.filter}>
            <Search
              placeholder={t('connector_details.email_logs.recipient')}
              defaultValue={recipient}
              isClearable={Boolean(recipient)}
              onSearch={(value) => {
                setRecipient(value.trim());
                setPage(1);
              }}
              onClearSearch={() => {
                setRecipient('');
                setPage(1);
              }}
            />
            <Select
              isClearable
              value={status}
              placeholder={t('connector_details.email_logs.status')}
              options={(['sent', 'failed'] as const).map((value) => ({
                value,
                title: statusLabels[value],
              }))}
              onChange={(value) => {
                setStatus(value);
                setPage(1);
              }}
            />
          </div>
        }
        columns={[
          {
            title: t('connector_details.email_logs.time'),
            dataIndex: 'createdAt',
            colSpan: 3,
            render: ({ createdAt }) => new Date(createdAt).toLocaleString(),
          },
          {
            title: t('connector_details.email_logs.recipient'),
            dataIndex: 'recipient',
            colSpan: 3,
            render: ({ recipient }) => recipient,
          },
          {
            title: t('tenants.messaging.country'),
            dataIndex: 'countryCode',
            colSpan: 2,
            render: ({ countryCode }) => countryCode ?? '—',
          },
          {
            title: t('connector_details.email_logs.template_type'),
            dataIndex: 'templateType',
            colSpan: 2,
            render: ({ templateType }) => templateType,
          },
          {
            title: t('connector_details.email_logs.status'),
            dataIndex: 'status',
            colSpan: 4,
            render: ({ status }) => (
              <Tag
                className={styles.deliveryStatus}
                type="result"
                status={status === 'sent' ? 'success' : 'error'}
              >
                {statusLabels[status]}
              </Tag>
            ),
          },
          {
            title: t('tenants.messaging.cost'),
            dataIndex: 'paidCostMicroUsd',
            colSpan: 2,
            render: ({ paidCostMicroUsd }) => formatMicroUsd(paidCostMicroUsd),
          },
          {
            title: t('tenants.messaging.error'),
            dataIndex: 'errorMessage',
            colSpan: 3,
            render: ({ errorMessage }) => (
              <div className={styles.ellipsis} title={errorMessage ?? undefined}>
                {errorMessage ?? '—'}
              </div>
            ),
          },
        ]}
        isLoading={isLoading}
        errorMessage={error?.message}
        placeholder={<EmptyDataPlaceholder />}
        pagination={{
          page,
          pageSize: defaultPageSize,
          totalCount: data?.totalCount,
          isTotalCountCapped: data?.isTotalCountCapped,
          onChange: setPage,
        }}
        onRetry={async () => mutate()}
      />
    </section>
  );
}

export default DeliveryLogs;

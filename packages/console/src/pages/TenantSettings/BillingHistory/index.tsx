import { conditional } from '@silverhand/essentials';
import classNames from 'classnames';
import dayjs from 'dayjs';
import { useCallback, useContext, useEffect, useMemo } from 'react';
import { useSearchParams } from 'react-router-dom';

import { useCloudApi } from '@/cloud/hooks/use-cloud-api';
import { useHostedSmsAvailability } from '@/cloud/hooks/use-messaging';
import EmptyDataPlaceholder from '@/components/EmptyDataPlaceholder';
import ItemPreview from '@/components/ItemPreview';
import PageMeta from '@/components/PageMeta';
import SkuName from '@/components/SkuName';
import { TenantsContext } from '@/contexts/TenantsProvider';
import Button from '@/ds-components/Button';
import DynamicT from '@/ds-components/DynamicT';
import Table from '@/ds-components/Table';
import useInvoices from '@/hooks/use-invoices';
import { formatInvoicePeriod } from '@/utils/subscription';

import History from '../Messaging/History';

import InvoiceStatusTag from './InvoiceStatusTag';
import styles from './index.module.scss';

function BillingHistory() {
  const { isEnabled } = useHostedSmsAvailability();
  const { currentTenantId } = useContext(TenantsContext);
  const [params, setParams] = useSearchParams();
  const showTopUps = isEnabled && params.get('type') === 'top-ups';
  return (
    <div className={styles.container}>
      <PageMeta titleKey={['tenants.tabs.billing_history', 'tenants.title']} />
      {isEnabled && (
        <div className={styles.tabButtons}>
          <Button
            className={classNames(styles.button, !showTopUps && styles.active)}
            title="topbar.subscription"
            onClick={() => {
              setParams({});
            }}
          />
          <Button
            className={classNames(styles.button, showTopUps && styles.active)}
            title="tenants.messaging.history"
            onClick={() => {
              setParams({ type: 'top-ups' });
            }}
          />
        </div>
      )}
      {showTopUps ? <History key={currentTenantId} isManageable /> : <SubscriptionInvoices />}
    </div>
  );
}

function SubscriptionInvoices() {
  const cloudApi = useCloudApi();
  const { currentTenantId, updateTenant } = useContext(TenantsContext);
  const { data: invoices, error } = useInvoices(currentTenantId);
  const isLoadingInvoices = !invoices && !error;

  const displayInvoices = useMemo(
    // Don't show draft invoices
    () => invoices?.filter(({ status }) => status !== 'draft'),
    [invoices]
  );

  const openInvoices = useMemo(
    () => invoices?.filter(({ status }) => status === 'open'),
    [invoices]
  );

  const openStripeHostedInvoicePage = useCallback(
    async (invoiceId: string) => {
      const { hostedInvoiceUrl } = await cloudApi.get(
        '/api/tenants/:tenantId/invoices/:invoiceId/hosted-invoice-url',
        {
          params: { tenantId: currentTenantId, invoiceId },
        }
      );

      window.open(hostedInvoiceUrl, '_blank');
    },
    [cloudApi, currentTenantId]
  );

  useEffect(() => {
    if (openInvoices) {
      updateTenant(currentTenantId, {
        openInvoices,
      });
    }
  }, [currentTenantId, openInvoices, updateTenant]);

  return (
    <div>
      <Table
        rowGroups={[{ key: 'invoices', data: displayInvoices }]}
        rowIndexKey="id"
        columns={[
          {
            title: <DynamicT forKey="subscription.billing_history.invoice_column" />,
            dataIndex: 'planName',
            render: (invoice) => {
              return (
                <ItemPreview
                  title={formatInvoicePeriod(invoice)}
                  subtitle={conditional(invoice.skuId && <SkuName skuId={invoice.skuId} />)}
                />
              );
            },
          },
          {
            title: <DynamicT forKey="subscription.billing_history.status_column" />,
            dataIndex: 'status',
            render: ({ status }) => {
              return <InvoiceStatusTag status={status} />;
            },
          },
          {
            title: <DynamicT forKey="subscription.billing_history.amount_column" />,
            dataIndex: 'amountDue',
            render: ({ amountDue }) => {
              return `$${(amountDue / 100).toFixed(2)}`;
            },
          },
          {
            title: <DynamicT forKey="subscription.billing_history.invoice_created_date_column" />,
            dataIndex: 'created',
            render: ({ createdAt }) => {
              return dayjs(createdAt).format('MMMM DD, YYYY');
            },
          },
        ]}
        isLoading={isLoadingInvoices}
        placeholder={<EmptyDataPlaceholder />}
        rowClickHandler={({ id }) => {
          void openStripeHostedInvoicePage(id);
        }}
      />
    </div>
  );
}

export default BillingHistory;

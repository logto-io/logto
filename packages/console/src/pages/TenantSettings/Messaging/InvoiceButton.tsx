import { useContext } from 'react';

import { getMessagingWalletKey, useMessagingApi } from '@/cloud/hooks/use-messaging';
import { TenantsContext } from '@/contexts/TenantsProvider';
import Button from '@/ds-components/Button';

function InvoiceButton({ entryId }: { readonly entryId: string }) {
  const { currentTenantId } = useContext(TenantsContext);
  const api = useMessagingApi();
  const openInvoice = async () => {
    try {
      const { hostedInvoiceUrl } = await api
        .get(`${getMessagingWalletKey(currentTenantId)}/ledger/${entryId}/hosted-invoice-url`)
        .json<{ hostedInvoiceUrl: string }>();
      window.location.assign(hostedInvoiceUrl);
    } catch {
      // The API hook displays the request error.
    }
  };

  return <Button title="tenants.messaging.invoice" type="text" onClick={openInvoice} />;
}

export default InvoiceButton;

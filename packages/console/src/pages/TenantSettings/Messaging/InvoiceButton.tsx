import { useContext, useState } from 'react';

import ExternalLinkIcon from '@/assets/icons/external-link.svg?react';
import { getMessagingWalletKey, useMessagingApi } from '@/cloud/hooks/use-messaging';
import { TenantsContext } from '@/contexts/TenantsProvider';
import Button from '@/ds-components/Button';
import DynamicT from '@/ds-components/DynamicT';
import TextLink from '@/ds-components/TextLink';

function InvoiceButton({ entryId }: { readonly entryId: string }) {
  const { currentTenantId } = useContext(TenantsContext);
  const api = useMessagingApi();
  const [fallback, setFallback] = useState<{ entryId: string; url: string }>();
  const openInvoice = async () => {
    const tab = window.open('about:blank', '_blank');
    if (tab) {
      // eslint-disable-next-line @silverhand/fp/no-mutation -- Detach the opener before navigating the new tab to Stripe.
      tab.opener = null;
    }
    try {
      const { hostedInvoiceUrl } = await api
        .get(`${getMessagingWalletKey(currentTenantId)}/ledger/${entryId}/hosted-invoice-url`)
        .json<{ hostedInvoiceUrl: string }>();
      if (tab) {
        tab.location.replace(hostedInvoiceUrl);
      } else {
        setFallback({ entryId, url: hostedInvoiceUrl });
      }
    } catch {
      tab?.close();
    }
  };

  return fallback?.entryId === entryId ? (
    <TextLink targetBlank isTrailingIcon href={fallback.url} icon={<ExternalLinkIcon />}>
      <DynamicT forKey="tenants.messaging.invoice" />
    </TextLink>
  ) : (
    <Button
      title="tenants.messaging.invoice"
      type="text"
      size="small"
      trailingIcon={<ExternalLinkIcon />}
      onClick={openInvoice}
    />
  );
}

export default InvoiceButton;

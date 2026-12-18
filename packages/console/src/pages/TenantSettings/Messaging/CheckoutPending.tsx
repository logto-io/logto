import { useContext } from 'react';
import { useTranslation } from 'react-i18next';
import { useSearchParams } from 'react-router-dom';
import { useSWRConfig } from 'swr';

import { getMessagingWalletKey } from '@/cloud/hooks/use-messaging';
import { TenantsContext } from '@/contexts/TenantsProvider';
import InlineNotification from '@/ds-components/InlineNotification';

function CheckoutPending({ refreshWallet }: { readonly refreshWallet: () => Promise<unknown> }) {
  const { currentTenantId } = useContext(TenantsContext);
  const { t } = useTranslation(undefined, { keyPrefix: 'admin_console' });
  const [searchParams] = useSearchParams();
  const { mutate } = useSWRConfig();

  if (searchParams.get('checkout') !== 'success') {
    return null;
  }

  return (
    <InlineNotification
      action="general.retry"
      onClick={() => {
        void refreshWallet();
        const ledgerKeyPrefix = `${getMessagingWalletKey(currentTenantId)}/ledger`;
        void mutate((key) => Array.isArray(key) && key[0] === ledgerKeyPrefix);
      }}
    >
      {t('tenants.messaging.checkout_pending')}
    </InlineNotification>
  );
}

export default CheckoutPending;

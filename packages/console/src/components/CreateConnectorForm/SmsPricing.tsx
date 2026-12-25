import { useContext } from 'react';
import { useTranslation } from 'react-i18next';
import Modal from 'react-modal';
import useSWR from 'swr';

import {
  getMessagingCountriesKey,
  getMessagingWalletKey,
  useMessagingApi,
} from '@/cloud/hooks/use-messaging';
import { type MessagingCountries, type MessagingWallet } from '@/cloud/types/messaging';
import { TenantsContext } from '@/contexts/TenantsProvider';
import InlineNotification from '@/ds-components/InlineNotification';
import ModalLayout from '@/ds-components/ModalLayout';
import { Daisy } from '@/ds-components/Spinner';
import { CountryRates } from '@/pages/ConnectorDetails/SmsSummary/Countries';
import modalStyles from '@/scss/modal.module.scss';

import styles from './index.module.scss';

const usd = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' });

function MinimumTopUp({ limits }: { readonly limits: MessagingWallet['topUpLimits'] }) {
  const { t } = useTranslation(undefined, { keyPrefix: 'admin_console' });

  return (
    <div className={styles.upsellDescription}>
      {t('tenants.messaging.minimum_top_up', {
        minimum: usd.format(limits.topUpMinAmountCents / 100),
      })}
    </div>
  );
}

function SmsPricing({ onClose }: { readonly onClose: () => void }) {
  const { currentTenantId } = useContext(TenantsContext);
  const api = useMessagingApi();
  const countriesKey = getMessagingCountriesKey(currentTenantId);
  const walletKey = getMessagingWalletKey(currentTenantId);
  const countries = useSWR<MessagingCountries, Error>(currentTenantId && countriesKey, async () =>
    api.get(countriesKey).json<MessagingCountries>()
  );
  const wallet = useSWR<MessagingWallet, Error>(currentTenantId && walletKey, async () =>
    api.get(walletKey).json<MessagingWallet>()
  );
  const error = countries.error ?? wallet.error;

  return (
    <Modal
      isOpen
      className={modalStyles.content}
      overlayClassName={modalStyles.overlay}
      onRequestClose={onClose}
    >
      <ModalLayout
        title="tenants.messaging.pricing"
        subtitle="tenants.messaging.pricing_description"
        className={styles.pricing}
        onClose={onClose}
      >
        {error && (
          <InlineNotification
            severity="error"
            action="general.retry"
            onClick={() => {
              void countries.mutate();
              void wallet.mutate();
            }}
          >
            {error.message}
          </InlineNotification>
        )}
        {countries.data && <CountryRates countries={countries.data} />}
        {!error && (!countries.data || !wallet.data) && <Daisy />}
        {wallet.data && <MinimumTopUp limits={wallet.data.topUpLimits} />}
      </ModalLayout>
    </Modal>
  );
}

export default SmsPricing;

import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useLocation, useNavigate, useSearchParams } from 'react-router-dom';

import InlineNotification from '@/ds-components/InlineNotification';

import { useTopUps } from './History';
import styles from './index.module.scss';

function CheckoutPending({ refreshWallet }: { readonly refreshWallet: () => Promise<unknown> }) {
  const { t } = useTranslation(undefined, { keyPrefix: 'admin_console' });
  const [searchParams] = useSearchParams();
  const { hash } = useLocation();
  const navigate = useNavigate();
  const sessionId =
    searchParams.get('checkout') === 'success' ? searchParams.get('sessionId') : null;
  const [isPolling, setIsPolling] = useState(false);
  const { data, isLoading, isValidating, mutate } = useTopUps(1, isPolling ? 2000 : 0);
  const isCredited = data?.entries.some((entry) => entry.stripeCheckoutSessionId === sessionId);
  const pendingSession = !isLoading && !isCredited && sessionId;

  useEffect(() => {
    if (!pendingSession) {
      setIsPolling(false);
      return;
    }

    setIsPolling(true);
    const timeout = setTimeout(() => {
      setIsPolling(false);
    }, 30_000);
    return () => {
      clearTimeout(timeout);
    };
  }, [pendingSession]);

  useEffect(() => {
    if (!sessionId || !isCredited) {
      return;
    }

    void refreshWallet();
    const params = new URLSearchParams(searchParams);
    params.delete('checkout');
    params.delete('sessionId');
    void navigate({ search: params.toString(), hash }, { replace: true });
  }, [hash, isCredited, navigate, refreshWallet, searchParams, sessionId]);

  if (!pendingSession) {
    return null;
  }

  return (
    <InlineNotification
      className={styles.checkoutPending}
      action="general.retry"
      isActionLoading={isValidating}
      onClick={() => {
        void mutate();
      }}
    >
      {t('tenants.messaging.checkout_pending')}
    </InlineNotification>
  );
}

export default CheckoutPending;

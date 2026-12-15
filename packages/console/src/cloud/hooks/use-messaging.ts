import { useContext } from 'react';
import useSWR from 'swr';

import { cloudApi } from '@/consts';
import { isCloud, isDevFeaturesEnabled } from '@/consts/env';
import { SubscriptionDataContext } from '@/contexts/SubscriptionDataProvider';
import { TenantsContext } from '@/contexts/TenantsProvider';
import { useStaticApi } from '@/hooks/use-api';
import { isPaidPlan } from '@/utils/subscription';

import { type MessagingCountries, type MessagingWallet } from '../types/messaging';

export const getMessagingWalletKey = (tenantId: string) => `/api/tenants/${tenantId}/wallet`;
export const getMessagingCountriesKey = (tenantId: string) => `/api/tenants/${tenantId}/messaging`;

export const useHostedSmsAvailability = () => {
  const { isDevTenant } = useContext(TenantsContext);
  const { currentSubscription } = useContext(SubscriptionDataContext);
  // Built-in SMS and prepaid messaging billing.
  const isEnabled = isCloud && isDevFeaturesEnabled;
  const isEligible =
    currentSubscription.isEnterprisePlan ||
    (!isDevTenant && isPaidPlan(currentSubscription.planId, false));

  return { isEnabled, isEligible };
};

export const useMessagingApi = () => useStaticApi({ resourceIndicator: cloudApi.indicator });

const useMessaging = () => {
  const { currentTenantId } = useContext(TenantsContext);
  const { isEnabled, isEligible } = useHostedSmsAvailability();
  const api = useMessagingApi();
  const walletKey = getMessagingWalletKey(currentTenantId);
  const countriesKey = getMessagingCountriesKey(currentTenantId);
  const canFetch = isEnabled && isEligible && Boolean(currentTenantId);
  const wallet = useSWR<MessagingWallet, Error>(canFetch && walletKey, async () =>
    api.get(walletKey).json<MessagingWallet>()
  );
  const countries = useSWR<MessagingCountries, Error>(canFetch && countriesKey, async () =>
    api.get(countriesKey).json<MessagingCountries>()
  );

  return { wallet, countries };
};

export default useMessaging;

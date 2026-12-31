import { useContext } from 'react';
import useSWR from 'swr';

import { cloudApi } from '@/consts';
import { isCloud } from '@/consts/env';
import { SubscriptionDataContext } from '@/contexts/SubscriptionDataProvider';
import { TenantsContext } from '@/contexts/TenantsProvider';
import { useStaticApi } from '@/hooks/use-api';
import useCurrentTenantScopes from '@/hooks/use-current-tenant-scopes';
import { isPaidPlan } from '@/utils/subscription';

import { type MessagingCountries, type MessagingWallet } from '../types/messaging';

export const getMessagingWalletKey = (tenantId: string) => `/api/tenants/${tenantId}/wallet`;
export const getMessagingCountriesKey = (tenantId: string) => `/api/tenants/${tenantId}/messaging`;

export const useHostedSmsAvailability = () => {
  const { isDevTenant } = useContext(TenantsContext);
  const { currentSubscription } = useContext(SubscriptionDataContext);
  const isEligible =
    currentSubscription.isEnterprisePlan ||
    (!isDevTenant && isPaidPlan(currentSubscription.planId, false));

  return { isEnabled: isCloud, isEligible };
};

export const useMessagingApi = () => useStaticApi({ resourceIndicator: cloudApi.indicator });

export const useMessagingWallet = () => {
  const { currentTenantId, isDevTenant } = useContext(TenantsContext);
  const { isEnabled, isEligible } = useHostedSmsAvailability();
  const {
    access: { canManageTenant },
  } = useCurrentTenantScopes();
  const api = useMessagingApi();
  const walletKey = getMessagingWalletKey(currentTenantId);
  const canFetch = isEnabled && (isEligible || (!isDevTenant && canManageTenant));
  return useSWR<MessagingWallet, Error>(canFetch && currentTenantId && walletKey, async () =>
    api.get(walletKey).json<MessagingWallet>()
  );
};

export const useMessagingCountries = () => {
  const { currentTenantId } = useContext(TenantsContext);
  const { isEnabled, isEligible } = useHostedSmsAvailability();
  const api = useMessagingApi();
  const countriesKey = getMessagingCountriesKey(currentTenantId);
  const canFetch = isEnabled && isEligible && Boolean(currentTenantId);
  return useSWR<MessagingCountries, Error>(canFetch && countriesKey, async () =>
    api.get(countriesKey).json<MessagingCountries>()
  );
};

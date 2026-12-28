import { TenantTag } from '@logto/schemas';
import { useContext } from 'react';
import useSWR from 'swr';

import { useCloudApi } from '@/cloud/hooks/use-cloud-api';
import { isTenantLinkingEnabled } from '@/consts/env';
import { TenantsContext } from '@/contexts/TenantsProvider';
import useApi, { type RequestError } from '@/hooks/use-api';
import useAvailableRegions from '@/hooks/use-available-regions';
import useSwrFetcher from '@/hooks/use-swr-fetcher';

export const retainedUserLimit = 10;
export const retainedUsersPath = 'api/dev-retained-users';

type RetainedUsers = { userIds: string[] };

export default function useDevRetainedUsers() {
  const { currentTenant, isDevTenant, resetTenants } = useContext(TenantsContext);
  // Cloud owns link eligibility. Dev-only members may not see the production tenant's plan.
  const isLinked = isTenantLinkingEnabled && isDevTenant && Boolean(currentTenant?.linkedTenant);
  const { regions, regionsError, mutateRegions, getRegionByName } = useAvailableRegions(isLinked);
  const enabled =
    isLinked && currentTenant && getRegionByName(currentTenant.regionName)?.isPrivate === false;
  const cloudApi = useCloudApi({ hideErrorToast: true });
  const api = useApi({ hideErrorToast: true });
  const fetcher = useSwrFetcher<RetainedUsers>(api);

  // Another admin can unlink the tenant without changing the retained IDs in Core.
  const refreshLink = async () => {
    const tenants = await cloudApi.get('/api/tenants');
    const tenant = tenants.find(({ id }) => id === currentTenant?.id);
    if (
      tenant?.linkedTenant?.id !== currentTenant?.linkedTenant?.id ||
      tenant?.tag !== currentTenant?.tag
    ) {
      resetTenants(tenants);
    }
    return tenant?.tag === TenantTag.Development && Boolean(tenant.linkedTenant);
  };

  const {
    data,
    error: usersError,
    isLoading,
    mutate,
  } = useSWR<RetainedUsers | undefined, RequestError>(enabled && retainedUsersPath, async () =>
    (await refreshLink()) ? fetcher(retainedUsersPath) : undefined
  );
  const error: RequestError | undefined = regionsError ?? usersError;

  return {
    userIds: error ? undefined : data?.userIds,
    isLoading: (isLinked && !regions && !regionsError) || isLoading,
    error,
    retry: regionsError ? mutateRegions : mutate,
    refreshLink,
    mutate,
  };
}

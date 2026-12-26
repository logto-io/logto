import { useContext } from 'react';
import useSWR from 'swr';

import { isTenantLinkingEnabled } from '@/consts/env';
import { TenantsContext } from '@/contexts/TenantsProvider';
import useApi, { type RequestError } from '@/hooks/use-api';
import useAvailableRegions from '@/hooks/use-available-regions';
import useSwrFetcher from '@/hooks/use-swr-fetcher';

export const retainedUserLimit = 10;
export const retainedUsersPath = 'api/dev-retained-users';

type RetainedUsers = { userIds: string[] };

export default function useDevRetainedUsers() {
  const { currentTenant, isDevTenant } = useContext(TenantsContext);
  // Cloud owns link eligibility. Dev-only members may not see the production tenant's plan.
  const isLinked = isTenantLinkingEnabled && isDevTenant && Boolean(currentTenant?.linkedTenant);
  const { regions, regionsError, mutateRegions, getRegionByName } = useAvailableRegions(isLinked);
  const enabled =
    isLinked && currentTenant && getRegionByName(currentTenant.regionName)?.isPrivate === false;
  const api = useApi({ hideErrorToast: true });
  const fetcher = useSwrFetcher<RetainedUsers>(api);
  const { data, error, isLoading, mutate } = useSWR<RetainedUsers, RequestError>(
    enabled && retainedUsersPath,
    fetcher
  );

  return {
    userIds: data?.userIds,
    isAtLimit: (data?.userIds.length ?? 0) >= retainedUserLimit,
    isLoading: (isLinked && !regions && !regionsError) || isLoading,
    error: data ? undefined : (regionsError ?? error),
    retry: regionsError ? mutateRegions : mutate,
    mutate,
  };
}

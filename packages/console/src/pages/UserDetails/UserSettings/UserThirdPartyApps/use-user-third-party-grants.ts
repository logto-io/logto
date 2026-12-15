import type { GetUserApplicationGrantsResponse } from '@logto/schemas';
import {
  normalizeUserApplicationGrantGroups,
  type UserApplicationGrantGroup,
} from '@logto/shared/universal';
import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import useSWR from 'swr';

import { isDevFeaturesEnabled } from '@/consts/env';
import useApi, { type RequestError } from '@/hooks/use-api';
import useSwrFetcher from '@/hooks/use-swr-fetcher';

export type GrantedThirdPartyAppRow = UserApplicationGrantGroup & {
  readonly createdAt?: string;
};

function useUserThirdPartyGrants(userId: string) {
  const { i18n } = useTranslation();
  // DEV: Incremental organization consent handles read errors with a retry toast.
  const api = useApi({ hideErrorToast: isDevFeaturesEnabled });
  const fetcher = useSwrFetcher<GetUserApplicationGrantsResponse>(api);
  const { data, isLoading, error, mutate } = useSWR<GetUserApplicationGrantsResponse, RequestError>(
    `api/users/${userId}/grants?appType=thirdParty`,
    fetcher
  );

  const rowData = useMemo<GrantedThirdPartyAppRow[]>(() => {
    // DEV: Incremental organization consent
    const consents = isDevFeaturesEnabled ? data?.applicationConsents : undefined;
    return normalizeUserApplicationGrantGroups(data?.grants ?? [], consents).map((group) => ({
      ...group,
      createdAt:
        group.iat === undefined
          ? undefined
          : new Date(group.iat * 1000).toLocaleString(i18n.language),
    }));
  }, [data, i18n.language]);

  return {
    api,
    rowData,
    hasRows: rowData.length > 0,
    isLoading,
    error,
    mutate,
  };
}

export default useUserThirdPartyGrants;

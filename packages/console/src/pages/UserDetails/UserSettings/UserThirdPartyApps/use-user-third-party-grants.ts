import type { GetUserApplicationGrantsResponse } from '@logto/schemas';
import {
  normalizeUserApplicationGrantGroups,
  type UserApplicationGrantGroup,
} from '@logto/shared/universal';
import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import useSWR from 'swr';

import { isDevFeaturesEnabled } from '@/consts/env';
import type { RequestError } from '@/hooks/use-api';

export type GrantedThirdPartyAppRow = UserApplicationGrantGroup & {
  readonly createdAt?: string;
};

function useUserThirdPartyGrants(userId: string) {
  const { i18n } = useTranslation();
  const { data, isLoading, error, mutate } = useSWR<GetUserApplicationGrantsResponse, RequestError>(
    `api/users/${userId}/grants?appType=thirdParty`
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
    rowData,
    hasRows: rowData.length > 0,
    isLoading,
    error,
    mutate,
  };
}

export default useUserThirdPartyGrants;

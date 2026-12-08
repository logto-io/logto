import { type GetUserApplicationGrantsResponse, isCimdClientId } from '@logto/schemas';
import {
  normalizeUserApplicationGrantGroups,
  type UserApplicationGrantOrganization,
} from '@logto/shared/universal';
import { useCallback, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import useSWR from 'swr';

import { isDevFeaturesEnabled } from '@/consts/env';
import useApi, { type RequestError } from '@/hooks/use-api';

export type GrantedThirdPartyAppRow = {
  id: string;
  applicationId: string;
  /**
   * The name carried in the grants response. For a CIMD grant this is the consent-time
   * snapshot name (the identifier URL when the metadata document has no `client_name`),
   * and there is no application to fetch it from afterwards.
   */
  applicationName: string;
  createdAt: string;
  grantIds: string[];
  organizations?: UserApplicationGrantOrganization[];
};

type RemovingOrganization = {
  applicationId: string;
  organizationId: string;
};

function useUserThirdPartyGrants(userId: string) {
  const { i18n } = useTranslation();
  const api = useApi();
  const [removingApplicationId, setRemovingApplicationId] = useState<string>();
  const [removingOrganization, setRemovingOrganization] = useState<RemovingOrganization>();
  const { data, isLoading, error, mutate } = useSWR<GetUserApplicationGrantsResponse, RequestError>(
    `api/users/${userId}/grants?appType=thirdParty`
  );

  const rowData = useMemo<GrantedThirdPartyAppRow[]>(() => {
    return normalizeUserApplicationGrantGroups(data?.grants ?? []).map(
      ({ id, applicationId, applicationName, iat, grantIds, organizations }) => ({
        id,
        applicationId,
        applicationName,
        createdAt: new Date(iat * 1000).toLocaleString(i18n.language),
        grantIds,
        // DEV: Incremental organization consent
        ...(isDevFeaturesEnabled && !isCimdClientId(applicationId) && organizations?.length
          ? { organizations }
          : undefined),
      })
    );
  }, [data?.grants, i18n.language]);

  const removeByApplication = useCallback(
    async (app: GrantedThirdPartyAppRow) => {
      setRemovingApplicationId(app.applicationId);

      try {
        const requests = [
          ...app.grantIds.map(async (grantId) =>
            api.delete(`api/users/${userId}/grants/${grantId}`)
          ),
          // DEV: Incremental organization consent
          ...(isDevFeaturesEnabled && !isCimdClientId(app.applicationId)
            ? [
                api.put(
                  `api/applications/${encodeURIComponent(app.applicationId)}/users/${encodeURIComponent(userId)}/consent-organizations`,
                  { json: { organizationIds: [] } }
                ),
              ]
            : []),
        ];

        await Promise.allSettled(requests);
        await mutate();
      } finally {
        setRemovingApplicationId(undefined);
      }
    },
    [api, mutate, userId]
  );

  const removeOrganizationConsent = useCallback(
    async (applicationId: string, organizationId: string) => {
      // DEV: Incremental organization consent
      if (!isDevFeaturesEnabled || isCimdClientId(applicationId)) {
        return false;
      }

      setRemovingOrganization({ applicationId, organizationId });

      try {
        await api.delete(
          `api/applications/${encodeURIComponent(applicationId)}/users/${encodeURIComponent(userId)}/consent-organizations/${encodeURIComponent(organizationId)}`
        );
        await mutate();
        return true;
      } catch {
        // Request errors are surfaced by useApi's global error handler.
        return false;
      } finally {
        setRemovingOrganization(undefined);
      }
    },
    [api, mutate, userId]
  );

  return {
    rowData,
    hasRows: rowData.length > 0,
    isLoading,
    error,
    mutate,
    removingApplicationId,
    removingOrganization,
    removeByApplication,
    removeOrganizationConsent,
  };
}

export default useUserThirdPartyGrants;

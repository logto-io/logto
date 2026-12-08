import { type ConsentInfoResponse, type OrganizationConsentScopesResponse } from '@logto/schemas';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';

import { getOrganizationConsentScopes } from '@/apis/consent';
import useApi from '@/hooks/use-api';

import { type Organization } from './OrganizationSelector';
import { buildInitialOrganizationScopesCache, sortOrganizationsUnconnectedFirst } from './util';

type UseOrganizationConsentParams = {
  consentData: ConsentInfoResponse | undefined;
  isIncrementalOrgConsentEnabled: boolean;
  onError: (error: unknown) => Promise<void>;
};

const useOrganizationConsent = ({
  consentData,
  isIncrementalOrgConsentEnabled,
  onError,
}: UseOrganizationConsentParams) => {
  const asyncGetOrganizationConsentScopes = useApi(getOrganizationConsentScopes, { silent: true });

  const [selectedOrganization, setSelectedOrganization] = useState<Organization>();
  const [organizationScopesCache, setOrganizationScopesCache] = useState<
    Record<string, OrganizationConsentScopesResponse>
  >({});
  const [loadingOrganizationId, setLoadingOrganizationId] = useState<string>();
  const [failedOrganizationId, setFailedOrganizationId] = useState<string>();

  const organizationScopesCacheRef = useRef<Record<string, OrganizationConsentScopesResponse>>({});
  const scopeRequestSeqRef = useRef(0);

  const isBoundOrganization =
    isIncrementalOrgConsentEnabled && Boolean(consentData?.organizationId);
  const isOrganizationScopesLoading =
    isIncrementalOrgConsentEnabled &&
    Boolean(loadingOrganizationId && loadingOrganizationId === selectedOrganization?.id);
  const hasOrganizationScopesError =
    isIncrementalOrgConsentEnabled &&
    Boolean(failedOrganizationId && failedOrganizationId === selectedOrganization?.id);

  const fetchOrganizationScopes = useCallback(
    async (organizationId: string) => {
      // eslint-disable-next-line @silverhand/fp/no-mutation -- bump sequence id to ignore stale responses after rapid org switches
      scopeRequestSeqRef.current += 1;
      const requestSeq = scopeRequestSeqRef.current;

      setLoadingOrganizationId(organizationId);
      setFailedOrganizationId(undefined);

      const [error, result] = await asyncGetOrganizationConsentScopes(organizationId);

      if (error) {
        if (requestSeq !== scopeRequestSeqRef.current) {
          return;
        }

        setLoadingOrganizationId(undefined);
        setFailedOrganizationId(organizationId);
        await onError(error);
        return;
      }

      if (result) {
        const nextCache = {
          ...organizationScopesCacheRef.current,
          [organizationId]: result,
        };
        // eslint-disable-next-line @silverhand/fp/no-mutation -- keep synchronous cache ref aligned with React state
        organizationScopesCacheRef.current = nextCache;
        setOrganizationScopesCache(nextCache);
      }

      if (requestSeq === scopeRequestSeqRef.current) {
        setLoadingOrganizationId(undefined);
        setFailedOrganizationId(undefined);
      }
    },
    [asyncGetOrganizationConsentScopes, onError]
  );

  useEffect(
    () => () => {
      // eslint-disable-next-line @silverhand/fp/no-mutation -- invalidate in-flight requests on unmount
      scopeRequestSeqRef.current += 1;
    },
    []
  );

  const initializeOrganizations = useCallback(
    (result: ConsentInfoResponse, isIncrementalEnabled: boolean) => {
      if (!result.organizations?.length) {
        return;
      }

      if (!isIncrementalEnabled) {
        setSelectedOrganization(result.organizations[0]);
        return;
      }

      const initialCache = buildInitialOrganizationScopesCache(result.organizations);
      // eslint-disable-next-line @silverhand/fp/no-mutation -- seed synchronous cache ref from initial consent payload
      organizationScopesCacheRef.current = initialCache;
      setOrganizationScopesCache(initialCache);

      if (result.organizationId) {
        const boundOrganization =
          result.organizations.find(({ id }) => id === result.organizationId) ??
          result.organizations[0];
        setSelectedOrganization(boundOrganization);
        return;
      }

      const sortedOrganizations = sortOrganizationsUnconnectedFirst(result.organizations);
      const initialOrganization = sortedOrganizations[0];
      setSelectedOrganization(initialOrganization);

      if (initialOrganization && !initialCache[initialOrganization.id]) {
        void fetchOrganizationScopes(initialOrganization.id);
      }
    },
    [fetchOrganizationScopes]
  );

  const handleOrganizationSelect = useCallback(
    (organization: Organization) => {
      if (isBoundOrganization) {
        return;
      }

      setSelectedOrganization(organization);

      if (!isIncrementalOrgConsentEnabled) {
        return;
      }

      if (organizationScopesCacheRef.current[organization.id]) {
        // eslint-disable-next-line @silverhand/fp/no-mutation -- invalidate in-flight request when switching to a cached org
        scopeRequestSeqRef.current += 1;
        setLoadingOrganizationId(undefined);
        setFailedOrganizationId(undefined);
        return;
      }

      if (loadingOrganizationId === organization.id) {
        return;
      }

      void fetchOrganizationScopes(organization.id);
    },
    [
      fetchOrganizationScopes,
      isBoundOrganization,
      isIncrementalOrgConsentEnabled,
      loadingOrganizationId,
    ]
  );

  const retryLoadOrganizationScopes = useCallback(() => {
    if (!selectedOrganization || !isIncrementalOrgConsentEnabled) {
      return;
    }

    void fetchOrganizationScopes(selectedOrganization.id);
  }, [fetchOrganizationScopes, isIncrementalOrgConsentEnabled, selectedOrganization]);

  const displayedOrganizations = useMemo(() => {
    if (!consentData?.organizations) {
      return;
    }

    if (!isIncrementalOrgConsentEnabled) {
      return consentData.organizations;
    }

    const baseOrganizations = consentData.organizationId
      ? consentData.organizations.filter(({ id }) => id === consentData.organizationId)
      : sortOrganizationsUnconnectedFirst(consentData.organizations);

    const organizationsToDisplay =
      baseOrganizations.length > 0 ? baseOrganizations : consentData.organizations;

    return organizationsToDisplay.map((organization) => {
      const cachedScopes = organizationScopesCache[organization.id];

      if (!cachedScopes) {
        return organization;
      }

      return {
        ...organization,
        isConnected: cachedScopes.isConnected,
        missingResourceScopes: cachedScopes.missingResourceScopes,
        consentedResourceScopes: cachedScopes.consentedResourceScopes,
      };
    });
  }, [consentData, isIncrementalOrgConsentEnabled, organizationScopesCache]);

  const resolvedSelectedOrganization = useMemo(() => {
    if (!selectedOrganization) {
      return;
    }

    return (
      displayedOrganizations?.find(({ id }) => id === selectedOrganization.id) ??
      selectedOrganization
    );
  }, [displayedOrganizations, selectedOrganization]);

  return {
    selectedOrganization,
    displayedOrganizations,
    resolvedSelectedOrganization,
    isBoundOrganization,
    isOrganizationScopesLoading,
    hasOrganizationScopesError,
    initializeOrganizations,
    handleOrganizationSelect,
    retryLoadOrganizationScopes,
  };
};

export default useOrganizationConsent;

import { ServiceConnector } from '@logto/connector-kit';
import { type ConnectorResponse, ReservedPlanId } from '@logto/schemas';
import { useContext } from 'react';
import useSWR from 'swr';

import { useCloudApi } from '@/cloud/hooks/use-cloud-api';
import { type HostedEmailUsage } from '@/cloud/types/router';
import { isCloud, isDevFeaturesEnabled } from '@/consts/env';
import { SubscriptionDataContext } from '@/contexts/SubscriptionDataProvider';
import { TenantsContext } from '@/contexts/TenantsProvider';
import { isProPlan } from '@/utils/subscription';

/**
 * SWR cache key for the per-tenant hosted-email usage endpoint. Exported so the connector test
 * can revalidate it after a send consumes quota.
 */
export const getHostedEmailUsageKey = (tenantId: string) =>
  `/api/tenants/${tenantId}/subscription/hosted-email-usage`;

const useHostedEmailUsage = (surface: 'connector' | 'messaging' = 'connector') => {
  const { currentTenantId, currentTenant } = useContext(TenantsContext);
  const { currentSubscription } = useContext(SubscriptionDataContext);
  const cloudApi = useCloudApi({ hideErrorToast: true });

  const isEnabled = isCloud;
  // Phase 2 email allowance. Messaging retains the period's charges after a provider switch.
  const isPro = isDevFeaturesEnabled && isProPlan(currentSubscription.planId);
  const { data: connectors } = useSWR<ConnectorResponse[]>(
    isEnabled && surface === 'connector' && 'api/connectors'
  );
  const shouldFetch =
    surface === 'messaging'
      ? isPro
      : connectors?.some((connector) => connector.connectorId === ServiceConnector.Email);

  const { data } = useSWR<HostedEmailUsage>(
    isEnabled && shouldFetch && currentTenantId && getHostedEmailUsageKey(currentTenantId),
    async () =>
      cloudApi.get('/api/tenants/:tenantId/subscription/hosted-email-usage', {
        params: { tenantId: currentTenantId },
      })
  );

  // Only Development was enforced on Cloud versions without a mode.
  const isHardCap =
    data?.mode === 'hard-cap' ||
    (data?.mode === undefined && currentTenant?.subscription.planId === ReservedPlanId.Development);
  const hasAllowance =
    isPro &&
    data?.periodLimit !== null &&
    (data?.mode === 'count-only' || data?.mode === 'billing');

  return { isEnabled, data, isHardCap, hasAllowance };
};

export default useHostedEmailUsage;

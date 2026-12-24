import { type ResponseError } from '@withtyped/client';
import { useContext, useEffect, useMemo } from 'react';
import useSWR from 'swr';

import { useCloudApi } from '@/cloud/hooks/use-cloud-api';
import { useHostedSmsAvailability } from '@/cloud/hooks/use-messaging';
import { type TenantUsageAddOnSkus, type SubscriptionPeriodicUsage } from '@/cloud/types/router';
import { FormCardsSkeleton } from '@/components/FormCard/Skeleton';
import PageMeta from '@/components/PageMeta';
import { isCloud } from '@/consts/env';
import { SubscriptionDataContext } from '@/contexts/SubscriptionDataProvider';
import { TenantsContext } from '@/contexts/TenantsProvider';
import useAvailableRegions from '@/hooks/use-available-regions';

import { MessagingCredits } from '../Messaging';

import ConsoleEmbeddedPricing from './ConsoleEmbeddedPricing';
import CurrentPlan from './CurrentPlan';
import styles from './index.module.scss';

function Subscription() {
  const cloudApi = useCloudApi();
  const { isEnabled } = useHostedSmsAvailability();
  const { onCurrentSubscriptionUpdated } = useContext(SubscriptionDataContext);

  const { currentTenant, currentTenantId, updateTenant } = useContext(TenantsContext);

  const regions = useAvailableRegions();

  const { data: periodicUsage, error: periodicUsageError } = useSWR<
    SubscriptionPeriodicUsage,
    ResponseError
  >(isCloud && `/api/tenants/${currentTenantId}/subscription/periodic-usage`, async () =>
    cloudApi.get(`/api/tenants/:tenantId/subscription/periodic-usage`, {
      params: { tenantId: currentTenantId },
    })
  );

  const { data: usageAddOnSkus, error: usageAddOnSkusError } = useSWR<
    TenantUsageAddOnSkus,
    ResponseError
  >(isCloud && `/api/tenants/${currentTenantId}/add-on-skus`, async () =>
    cloudApi.get(`/api/tenants/:tenantId/subscription/add-on-skus`, {
      params: { tenantId: currentTenantId },
    })
  );

  const isPrivateRegionTenant = useMemo(() => {
    if (!currentTenant) {
      return false;
    }

    const region = regions.getRegionByName(currentTenant.regionName);
    return region ? region.isPrivate : false;
  }, [currentTenant, regions]);

  const isLoading =
    (!periodicUsage && !periodicUsageError) || (!usageAddOnSkus && !usageAddOnSkusError);

  useEffect(() => {
    if (isCloud) {
      onCurrentSubscriptionUpdated();
    }
  }, [onCurrentSubscriptionUpdated]);

  useEffect(() => {
    if (isCloud && periodicUsage) {
      updateTenant(currentTenantId, {
        usage: {
          activeUsers: periodicUsage.mauLimit,
          tokenUsage: periodicUsage.tokenLimit,
          userTokenUsage: periodicUsage.userTokenLimit,
          m2mTokenUsage: periodicUsage.m2mTokenLimit,
        },
      });
    }
  }, [currentTenantId, periodicUsage, updateTenant]);

  if (isLoading) {
    return <FormCardsSkeleton fieldCounts={[1, 1]} />;
  }

  return (
    <div className={styles.container}>
      <PageMeta titleKey={['tenants.tabs.subscription', 'tenants.title']} />
      <CurrentPlan
        periodicUsage={periodicUsage}
        usageAddOnSkus={usageAddOnSkus}
        isComparisonVisible={!isPrivateRegionTenant}
      />
      {isEnabled && <MessagingCredits key={currentTenantId} />}
      {!isPrivateRegionTenant && <ConsoleEmbeddedPricing />}
    </div>
  );
}

export default Subscription;

import { useContext } from 'react';

import { isCloud } from '@/consts/env';
import { SubscriptionDataContext } from '@/contexts/SubscriptionDataProvider';
import { isFeatureEnabled, isPaidPlan } from '@/utils/subscription';

const useOrganizationFeature = () => {
  const {
    currentSubscription: { planId, isEnterprisePlan },
    currentSubscriptionQuota,
  } = useContext(SubscriptionDataContext);
  const isPaidTenant = isPaidPlan(planId, isEnterprisePlan);
  // Paid tenants can add organizations to their subscription.
  const isOrganizationsDisabled =
    isCloud && !isFeatureEnabled(currentSubscriptionQuota.organizationsLimit) && !isPaidTenant;

  return { isPaidTenant, isOrganizationsDisabled };
};

export default useOrganizationFeature;

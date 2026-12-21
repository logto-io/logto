import { ReservedPlanId } from '@logto/schemas';
import { renderHook } from '@testing-library/react';
import { createElement, useContext, useMemo, type ReactNode } from 'react';

import { defaultTenantResponse } from '@/consts';
import { SubscriptionDataContext } from '@/contexts/SubscriptionDataProvider';
import { TenantsContext } from '@/contexts/TenantsProvider';
import { type EnvTestUtils, mockEnv, resetMockEnv } from '@/test-utils/env';

import { useHostedSmsAvailability } from './use-messaging';

jest.mock('@withtyped/client', () => ({ ResponseError: class extends Error {} }), {
  virtual: true,
});
jest.mock('./use-cloud-api', () => ({ tryReadResponseErrorBody: jest.fn() }));
jest.mock('@/consts/env', () => jest.requireActual<EnvTestUtils>('@/test-utils/env').mockEnvModule);
jest.mock('@/hooks/use-api', () => ({ useStaticApi: jest.fn() }));
jest.mock('@/hooks/use-current-tenant-scopes', () => jest.fn());
jest.mock('@/components/Region', () => ({ defaultRegionName: 'EU' }));

const renderAvailability = ({
  isDevTenant,
  planId,
  isEnterprisePlan,
}: {
  isDevTenant: boolean;
  planId: string;
  isEnterprisePlan: boolean;
}) => {
  function Wrapper({ children }: { readonly children: ReactNode }) {
    const tenantsDefaults = useContext(TenantsContext);
    const subscriptionDefaults = useContext(SubscriptionDataContext);
    const tenantsValue = useMemo(() => ({ ...tenantsDefaults, isDevTenant }), [tenantsDefaults]);
    const subscriptionValue = useMemo(
      () => ({
        ...subscriptionDefaults,
        currentSubscription: {
          ...defaultTenantResponse.subscription,
          planId,
          isEnterprisePlan,
        },
      }),
      [subscriptionDefaults]
    );

    return createElement(
      TenantsContext.Provider,
      { value: tenantsValue },
      createElement(SubscriptionDataContext.Provider, { value: subscriptionValue }, children)
    );
  }

  return renderHook(() => useHostedSmsAvailability(), { wrapper: Wrapper });
};

describe('useHostedSmsAvailability', () => {
  beforeEach(() => {
    resetMockEnv();
    mockEnv({ isCloud: true, isDevFeaturesEnabled: true });
  });

  it.each([
    {
      name: 'enterprise dev tenant',
      isDevTenant: true,
      planId: 'custom-enterprise',
      isEnterprisePlan: true,
      expected: true,
    },
    {
      name: 'enterprise production tenant',
      isDevTenant: false,
      planId: 'custom-enterprise',
      isEnterprisePlan: true,
      expected: true,
    },
    {
      name: 'pro production tenant',
      isDevTenant: false,
      planId: ReservedPlanId.Pro202509,
      isEnterprisePlan: false,
      expected: true,
    },
    {
      name: 'pro-plan dev tenant',
      isDevTenant: true,
      planId: ReservedPlanId.Pro202509,
      isEnterprisePlan: false,
      expected: false,
    },
    {
      name: 'development plan tenant',
      isDevTenant: true,
      planId: ReservedPlanId.Development,
      isEnterprisePlan: false,
      expected: false,
    },
    {
      name: 'free production tenant',
      isDevTenant: false,
      planId: ReservedPlanId.Free,
      isEnterprisePlan: false,
      expected: false,
    },
  ])(
    'returns isEligible=$expected for $name',
    ({ isDevTenant, planId, isEnterprisePlan, expected }) => {
      const { result } = renderAvailability({ isDevTenant, planId, isEnterprisePlan });
      expect(result.current).toEqual({ isEnabled: true, isEligible: expected });
    }
  );

  it('disables hosted SMS when not in Cloud or dev features are off', () => {
    mockEnv({ isCloud: false, isDevFeaturesEnabled: true });
    expect(
      renderAvailability({
        isDevTenant: false,
        planId: ReservedPlanId.Pro202509,
        isEnterprisePlan: false,
      }).result.current.isEnabled
    ).toBe(false);

    mockEnv({ isCloud: true, isDevFeaturesEnabled: false });
    expect(
      renderAvailability({
        isDevTenant: false,
        planId: ReservedPlanId.Pro202509,
        isEnterprisePlan: false,
      }).result.current.isEnabled
    ).toBe(false);
  });
});

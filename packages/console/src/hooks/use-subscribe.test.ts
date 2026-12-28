import { ReservedPlanId, TenantTag } from '@logto/schemas';
import { act, renderHook } from '@testing-library/react';
import type * as React from 'react';
import { createElement, useContext } from 'react';
import { MemoryRouter } from 'react-router-dom';

import { defaultTenantResponse } from '@/consts';
import TenantsProvider, { TenantsContext } from '@/contexts/TenantsProvider';
import { type EnvTestUtils, mockEnv, resetMockEnv } from '@/test-utils/env';

import useSubscribe from './use-subscribe';

const mockPost = jest.fn();
const mockGet = jest.fn();
const mockChooseBillingCustomer = jest.fn();
const mockLocationAssign = jest.fn();

jest.mock('@/consts/env', () => jest.requireActual<EnvTestUtils>('@/test-utils/env').mockEnvModule);
jest.mock('@/cloud/hooks/use-cloud-api', () => ({
  useCloudApi: () => ({ post: mockPost, delete: jest.fn(), get: mockGet }),
}));

jest.mock('./use-billing-customer-choice', () => ({
  useBillingCustomerChoice: () => ({ chooseBillingCustomer: mockChooseBillingCustomer }),
}));

jest.mock('./use-tenant-pathname', () => ({
  __esModule: true,
  default: () => ({ getUrl: () => new URL('https://console.test/callback') }),
}));

jest.mock('@/components/Region', () => ({ defaultRegionName: 'EU' }));

jest.mock('@/contexts/SubscriptionDataProvider', () => {
  const { createContext } = jest.requireActual<typeof React>('react');

  return {
    SubscriptionDataContext: createContext({
      currentSubscription: { hasBillingCustomer: false },
      mutateSubscriptionQuotaAndUsages: jest.fn(),
      onCurrentSubscriptionUpdated: jest.fn(),
    }),
  };
});

jest.mock('@/utils/checkout', () => ({
  createLocalCheckoutSession: jest.fn(),
}));

const subscribe = async () => {
  const { result } = renderHook(() => useSubscribe());
  return act(async () =>
    result.current.subscribe({ skuId: 'pro', planId: 'pro', tenantId: 'tenant-1' })
  );
};

describe('useSubscribe', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    resetMockEnv();
    jest.spyOn(window, 'location', 'get').mockReturnValue({
      ...window.location,
      assign: mockLocationAssign,
    });
    mockPost.mockResolvedValue({ redirectUri: 'https://checkout.stripe.test', sessionId: 'cs_1' });
  });

  it.each([
    { planId: ReservedPlanId.Free, linked: false },
    { planId: ReservedPlanId.Pro202509, linked: true },
  ])(
    'updates both sides locally when cancellation leaves the tenant on $planId',
    async ({ planId, linked }) => {
      mockEnv({ isCloud: true, isDevFeaturesEnabled: true });
      mockGet.mockImplementation(async (path: string) => {
        if (path === '/api/tenants') {
          throw new Error('Tenant list unavailable');
        }
        return { id: 'subscription', planId };
      });
      const { result } = renderHook(() => ({ ...useSubscribe(), ...useContext(TenantsContext) }), {
        wrapper: ({ children }) =>
          createElement(
            MemoryRouter,
            { initialEntries: ['/prod'] },
            createElement(TenantsProvider, null, children)
          ),
      });
      const dev = { ...defaultTenantResponse, id: 'dev' };
      const production = {
        ...defaultTenantResponse,
        id: 'prod',
        tag: TenantTag.Production,
        subscription: { ...defaultTenantResponse.subscription, planId: ReservedPlanId.Pro202411 },
      };
      act(() => {
        result.current.resetTenants([
          { ...production, linkedTenant: dev },
          { ...dev, linkedTenant: production },
        ]);
      });
      await act(async () => result.current.cancelSubscription(production.id));
      expect(result.current.currentTenant?.subscription.planId).toBe(planId);
      expect(result.current.tenants.map(({ linkedTenant }) => linkedTenant?.id)).toEqual(
        linked ? [dev.id, production.id] : [undefined, undefined]
      );
    }
  );

  it('does not open Checkout when the billing Customer dialog is cancelled', async () => {
    // eslint-disable-next-line unicorn/no-useless-undefined -- jest requires the resolved value
    mockChooseBillingCustomer.mockResolvedValue(undefined);

    await expect(subscribe()).resolves.toBe(false);
    expect(mockPost).not.toHaveBeenCalled();
    expect(mockLocationAssign).not.toHaveBeenCalled();
  });

  it('sends the billing Customer choice with the Checkout request', async () => {
    mockChooseBillingCustomer.mockResolvedValue({ customerId: 'cus_other' });

    await expect(subscribe()).resolves.toBe(true);
    expect(mockChooseBillingCustomer).toHaveBeenCalledWith({ hasBillingCustomer: false });
    const [path, { body }] = mockPost.mock.lastCall as [string, { body: Record<string, unknown> }];
    expect(path).toBe('/api/checkout-session');
    expect(body).toMatchObject({ customerId: 'cus_other', skuId: 'pro', tenantId: 'tenant-1' });
    expect(mockLocationAssign).toHaveBeenCalledWith('https://checkout.stripe.test');
  });
});

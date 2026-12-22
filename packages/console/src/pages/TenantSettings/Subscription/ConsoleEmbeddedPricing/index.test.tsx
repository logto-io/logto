import { render, screen, within } from '@testing-library/react';
import type * as React from 'react';

import { contactEmailLink } from '@/consts';
import type * as subscriptions from '@/consts/subscriptions';

import ConsoleEmbeddedPricing from '.';

jest.mock('@/scss/modal.module.scss', () => ({}));
jest.mock('@/consts/env', () => ({
  consoleEmbeddedPricingUrl: 'https://logto.io/console-embedded-pricing',
}));
jest.mock('@/hooks/use-theme', () => ({ __esModule: true, default: () => 'light' }));
jest.mock('@/hooks/use-user-preferences', () => ({
  __esModule: true,
  default: () => ({ data: { language: 'en' } }),
}));
jest.mock('@/hooks/use-tenant-pathname', () => ({ __esModule: true, default: () => ({}) }));
jest.mock('@/hooks/use-subscribe', () => ({ __esModule: true, default: () => ({}) }));
jest.mock('@/cloud/hooks/use-messaging', () => ({ useMessagingWallet: () => ({}) }));
jest.mock('@/cloud/hooks/use-cloud-api', () => ({}));
jest.mock('@/components/Region', () => ({ defaultRegionName: 'EU' }));
jest.mock('@/contexts/TenantsProvider', () => ({
  TenantsContext: jest
    .requireActual<typeof React>('react')
    .createContext({ currentTenantId: 'id' }),
}));
jest.mock('@/contexts/SubscriptionDataProvider', () => {
  const { latestProPlanId } = jest.requireActual<typeof subscriptions>('@/consts/subscriptions');
  const pro = { id: latestProPlanId };

  return {
    SubscriptionDataContext: jest.requireActual<typeof React>('react').createContext({
      currentSku: pro,
      currentSubscription: { isEnterprisePlan: false },
      logtoSkus: [pro],
    }),
  };
});
// Jest's CommonJS resolver cannot load this ESM-only dependency.
jest.mock('@withtyped/client', () => ({ ResponseError: jest.fn() }), { virtual: true });

it('keeps the Pro and Enterprise actions in their columns when Free is unavailable', () => {
  render(<ConsoleEmbeddedPricing />);

  const iframe = screen.getByTitle<HTMLIFrameElement>('Console embed pricing table');
  expect(new URL(iframe.src).searchParams.get('hidePlanHeaders')).toBe('true');
  const free = screen.getByRole('group', { name: 'admin_console.subscription.comparison.free' });
  const pro = screen.getByRole('group', { name: 'admin_console.subscription.comparison.pro' });
  const enterprise = screen.getByRole('group', {
    name: 'admin_console.subscription.comparison.enterprise',
  });
  expect(screen.getAllByRole('group')).toEqual([free, pro, enterprise]);
  expect(within(free).queryByRole('button')).toBeNull();
  expect(within(pro).getByRole<HTMLButtonElement>('button').disabled).toBe(true);
  expect(within(enterprise).getByRole('link').getAttribute('href')).toBe(contactEmailLink);
});

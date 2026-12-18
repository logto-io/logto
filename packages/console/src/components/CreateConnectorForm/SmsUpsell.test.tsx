import { fireEvent, render, screen } from '@testing-library/react';
import i18next from 'i18next';
import type * as React from 'react';
import Modal from 'react-modal';
import { SWRConfig } from 'swr';

import type { EnvTestUtils } from '@/test-utils/env';

import SmsUpsell from './SmsUpsell';

const mockGet = jest.fn();

jest.mock('@/consts/env', () => jest.requireActual<EnvTestUtils>('@/test-utils/env').mockEnvModule);
jest.mock('@/cloud/hooks/use-messaging', () => ({
  useMessagingApi: () => ({ get: mockGet }),
  getMessagingCountriesKey: () => '/messaging',
  getMessagingWalletKey: () => '/wallet',
}));
jest.mock('@/contexts/TenantsProvider', () => ({
  TenantsContext: jest
    .requireActual<typeof React>('react')
    .createContext({ currentTenantId: 'free' }),
}));
jest.mock('@/hooks/use-current-tenant-scopes', () => ({
  __esModule: true,
  default: () => ({ access: { canManageTenant: false } }),
}));
jest.mock('@/hooks/use-tenant-pathname', () => ({ __esModule: true, default: () => ({}) }));
jest.mock('@/components/ConvertToProductionModal', () => ({
  __esModule: true,
  default: () => null,
}));
jest.mock('@/components/FeatureTag', () => ({ CombinedAddOnAndFeatureTag: () => null }));
jest.mock('@/scss/modal.module.scss', () => ({}));

it('previews rates and configured fees on demand without upgrade or editing access', async () => {
  i18next.addResource(
    'en',
    'translation',
    'admin_console.tenants.messaging.pricing_example',
    '{{minimum}} / {{credit}} / {{fee}} / {{total}}'
  );
  mockGet.mockImplementation((key: string) => ({
    json: async () =>
      key === '/wallet'
        ? {
            topUpFee: {
              topUpMinAmountCents: 2500,
              topUpMaxAmountCents: 5000,
              platformFeeRateBps: 400,
              platformFeeMinCents: 120,
            },
          }
        : {
            smsAllowedCountries: [],
            supportedCountries: [{ countryCode: 'US', priceMicroUsd: 58_300 }],
            excludedCountries: ['CA'],
          },
  }));
  const { container } = render(
    <SWRConfig value={{ provider: () => new Map() }}>
      <SmsUpsell />
    </SWRConfig>
  );
  Modal.setAppElement(container);
  expect(mockGet).not.toHaveBeenCalled();
  expect(screen.queryByText('admin_console.upsell.upgrade_plan')).toBeNull();
  fireEvent.click(screen.getByText('admin_console.tenants.messaging.view_pricing'));
  expect(await screen.findByText('$25.00 / $25.00 / $1.20 / $26.20')).not.toBeNull();
  fireEvent.change(await screen.findByRole('textbox'), { target: { value: '+1' } });
  expect(screen.getByText('$0.0583')).not.toBeNull();
  expect(screen.getByText('Canada (CA)')).not.toBeNull();
  expect(screen.getAllByText('admin_console.tenants.messaging.unsupported').length).toBeGreaterThan(
    0
  );
  expect(screen.queryByRole('checkbox')).toBeNull();
  expect(screen.queryByText('admin_console.general.save')).toBeNull();
});

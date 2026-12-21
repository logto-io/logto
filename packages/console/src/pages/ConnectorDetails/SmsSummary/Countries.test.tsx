import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import type * as React from 'react';
import { MemoryRouter } from 'react-router-dom';

import type { EnvTestUtils } from '@/test-utils/env';

import SmsSummary from '.';

const mockPatch = jest.fn();
const mockCountries = jest.fn();

jest.mock('@/consts/env', () => jest.requireActual<EnvTestUtils>('@/test-utils/env').mockEnvModule);
jest.mock('@/cloud/hooks/use-messaging', () => ({
  useHostedSmsAvailability: () => ({ isEnabled: true, isEligible: true }),
  useMessagingWallet: () => ({
    data: {
      hasOwnBillingCustomer: true,
      paidBalanceMicroUsd: 20_000_000,
      smsDailySpendMicroUsd: 0,
      smsDailySpendLimitMicroUsd: 50_000_000,
      emailDailySpendMicroUsd: 0,
      emailDailySpendLimitMicroUsd: null,
      usageDate: '2026-12-14',
      topUpFee: {
        topUpMinAmountCents: 1000,
        topUpMaxAmountCents: 500_000,
        platformFeeRateBps: 550,
        platformFeeMinCents: 80,
      },
    },
    mutate: jest.fn(),
  }),
  useMessagingCountries: () => mockCountries(),
  useMessagingApi: () => ({ patch: mockPatch }),
  getMessagingCountriesKey: () => '/messaging',
}));
jest.mock('@/contexts/TenantsProvider', () => ({
  TenantsContext: jest
    .requireActual<typeof React>('react')
    .createContext({ currentTenantId: 'tenant' }),
}));
jest.mock('@/hooks/use-current-tenant-scopes', () => ({
  __esModule: true,
  default: () => ({ access: { isReadOnly: false, canManageTenant: true } }),
}));
jest.mock('@/components/CreateConnectorForm/SmsUpsell', () => ({
  __esModule: true,
  default: () => null,
}));
jest.mock('@/components/FeatureTag', () => ({ CombinedAddOnAndFeatureTag: () => null }));
jest.mock('@/components/Region', () => ({ defaultRegionName: 'EU' }));
jest.mock('@/components/UnsavedChangesAlertModal', () => ({
  __esModule: true,
  default: () => null,
}));
jest.mock('@/pages/ConnectorDetails/SmsSummary/index.module.scss', () => ({}));
jest.mock('@/components/DetailsForm/index.module.scss', () => ({}));
jest.mock('@/components/SubmitFormChangesActionBar/index.module.scss', () => ({}));
jest.mock('@/scss/modal.module.scss', () => ({}));
jest.mock('react-hot-toast', () => ({ toast: { success: jest.fn() } }));

const renderCountries = (smsAllowedCountries = ['US']) => {
  const countries = {
    smsAllowedCountries,
    supportedCountries: [
      { countryCode: 'US', priceMicroUsd: 58_300 },
      { countryCode: 'CA', priceMicroUsd: 65_000 },
    ],
    excludedCountries: ['GB'],
  };
  mockCountries.mockReturnValue({ data: countries, mutate: jest.fn() });
  mockPatch.mockReturnValue({ json: async () => countries });
  render(
    <MemoryRouter>
      <SmsSummary />
    </MemoryRouter>
  );
};

const search = (value: string) => {
  fireEvent.change(
    screen.getByRole('textbox', { name: 'admin_console.tenants.messaging.search_countries' }),
    { target: { value } }
  );
};

it('keeps saved destinations first and preserves edits across label and shared calling code searches', () => {
  renderCountries();
  const destinations = () => screen.getAllByRole('checkbox').map((item) => item.textContent);
  expect(destinations()).toEqual(['United States (US)', 'Canada (CA)']);
  expect(screen.queryByText('admin_console.tenants.messaging.unsupported')).toBeNull();
  fireEvent.click(screen.getByRole('checkbox', { name: 'Canada (CA)' }));
  search('United States (US)');
  expect(destinations()).toEqual(['United States (US)']);
  search('+1');
  expect(destinations()).toEqual(['United States (US)', 'Canada (CA)']);
  expect(screen.getByRole('checkbox', { name: 'Canada (CA)' }).getAttribute('aria-checked')).toBe(
    'true'
  );
});

it('distinguishes unsupported destinations from unmatched searches', () => {
  renderCountries();
  for (const value of ['+852', '852', '  hk  ']) {
    search(value);
    expect(screen.getByText(/Hong Kong.*\(HK\)/)).not.toBeNull();
    expect(screen.getByText('admin_console.tenants.messaging.unsupported')).not.toBeNull();
    expect(screen.queryByRole('checkbox')).toBeNull();
  }
  search('typo');
  expect(screen.getByText('admin_console.tenants.messaging.no_matching_country')).not.toBeNull();
  fireEvent.click(screen.getByRole('button', { name: 'admin_console.general.clear' }));
  expect(screen.getByRole('checkbox', { name: 'United States (US)' })).not.toBeNull();
});

it('requires explicit removal of a previously enabled destination that lost coverage', async () => {
  renderCountries(['GB']);
  fireEvent.click(screen.getByRole('checkbox', { name: 'Canada (CA)' }));
  const save = screen.getByRole<HTMLButtonElement>('button', {
    name: 'admin_console.general.save_changes',
  });
  expect(save.disabled).toBe(true);
  fireEvent.click(screen.getByRole('button', { name: 'admin_console.general.remove' }));
  expect(save.disabled).toBe(false);
  fireEvent.click(save);
  await waitFor(() => {
    expect(mockPatch).toHaveBeenCalledWith('/messaging/settings', {
      json: { smsAllowedCountries: ['CA'] },
    });
  });
});

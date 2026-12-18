import { noop } from '@silverhand/essentials';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import type * as React from 'react';

import type { EnvTestUtils } from '@/test-utils/env';

import Countries from './Countries';

const mockPatch = jest.fn();

jest.mock('@/consts/env', () => jest.requireActual<EnvTestUtils>('@/test-utils/env').mockEnvModule);
jest.mock('@/cloud/hooks/use-messaging', () => ({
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
  default: () => ({ access: { isReadOnly: false } }),
}));
jest.mock('@/components/FeatureTag', () => ({ CombinedAddOnAndFeatureTag: () => null }));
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
  mockPatch.mockReturnValue({ json: async () => countries });
  render(<Countries isManageable countries={countries} onDirtyChange={noop} onSaved={noop} />);
};

const search = (value: string) => {
  fireEvent.change(screen.getByRole('textbox'), { target: { value } });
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
    name: 'admin_console.general.save',
  });
  expect(save.disabled).toBe(true);
  fireEvent.click(screen.getByRole('button', { name: 'admin_console.general.remove' }));
  fireEvent.click(save);
  await waitFor(() => {
    expect(mockPatch).toHaveBeenCalledWith('/messaging/settings', {
      json: { smsAllowedCountries: ['CA'] },
    });
  });
});

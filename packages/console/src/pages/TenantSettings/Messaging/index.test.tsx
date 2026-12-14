import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import type * as React from 'react';
import ReactModal from 'react-modal';
import { createMemoryRouter, RouterProvider } from 'react-router-dom';
import { SWRConfig } from 'swr';

import useMessaging from '@/cloud/hooks/use-messaging';
import AppConfirmModalProvider from '@/contexts/AppConfirmModalProvider';
import type { EnvTestUtils } from '@/test-utils/env';

import Messaging from '.';

const mockIsReadOnly = jest.fn(() => false);

jest.mock('@/consts/env', () => jest.requireActual<EnvTestUtils>('@/test-utils/env').mockEnvModule);
jest.mock('@/hooks/use-current-tenant-scopes', () => ({
  __esModule: true,
  default: () => ({
    access: { isReadOnly: mockIsReadOnly(), canManageTenant: !mockIsReadOnly() },
  }),
}));
jest.mock('@/cloud/hooks/use-messaging', () => ({
  __esModule: true,
  default: jest.fn(),
  useHostedSmsAvailability: () => ({ isEnabled: true, isEligible: true }),
  getMessagingWalletKey: () => '/wallet',
  getMessagingCountriesKey: () => '/messaging',
  useMessagingApi: () => ({
    post: () => ({ json: async () => ({ redirectUri: 'https://payment.example.com' }) }),
    get: (path: string) => ({
      json: async () => {
        if (path.endsWith('/hosted-invoice-url')) {
          return { hostedInvoiceUrl: 'https://invoice.example.com' };
        }
        return {
          logs: [],
          entries: [
            {
              id: 'top-up',
              amountMicroUsd: 20_000_000,
              feeMicroUsd: 1_100_000,
              stripeInvoiceId: 'invoice',
              createdAt: '2026-12-10T08:30:00Z',
            },
          ],
          totalCount: 1,
        };
      },
    }),
  }),
}));
jest.mock('@/contexts/TenantsProvider', () => ({
  TenantsContext: jest.requireActual<typeof React>('react').createContext({
    currentTenantId: 'tenant-id',
  }),
}));
jest.mock('@/hooks/use-tenant-pathname', () => ({
  __esModule: true,
  default: () => ({ getUrl: (path: string) => new URL(path, window.location.origin) }),
}));
jest.mock('@/hooks/use-theme', () => ({ __esModule: true, default: () => 'light' }));
jest.mock('@/components/FeatureTag', () => ({ CombinedAddOnAndFeatureTag: () => null }));
jest.mock('@/components/Region', () => ({ defaultRegionName: 'EU' }));
jest.mock('@/scss/modal.module.scss', () => ({}));
jest.mock('@/ds-components/OverlayScrollbar', () => ({
  __esModule: true,
  default: ({ children }: { readonly children: React.ReactNode }) => <div>{children}</div>,
}));

const renderMessaging = () => {
  const router = createMemoryRouter([{ path: '/', element: <Messaging /> }]);
  const result = render(
    <SWRConfig value={{ provider: () => new Map() }}>
      <AppConfirmModalProvider>
        <RouterProvider router={router} />
      </AppConfirmModalProvider>
    </SWRConfig>
  );
  ReactModal.setAppElement(result.container);
};

const clickButton = async (name: string) => {
  const button = await screen.findByRole<HTMLButtonElement>('button', {
    name: `admin_console.${name}`,
  });
  await waitFor(() => {
    expect(button.disabled).toBe(false);
  });
  fireEvent.click(button);
};

beforeEach(() => {
  mockIsReadOnly.mockReturnValue(false);
  jest.mocked(useMessaging).mockReturnValue({
    wallet: {
      data: {
        paidBalanceMicroUsd: 20_000_000,
        smsDailySpendMicroUsd: 0,
        smsDailySpendLimitMicroUsd: 50_000_000,
        emailDailySpendMicroUsd: 0,
        emailDailySpendLimitMicroUsd: null,
        usageDate: '2026-12-14',
        topUpFee: { topUpMinAmountCents: 1000, platformFeeRateBps: 550, platformFeeMinCents: 80 },
      },
      error: undefined,
      isLoading: false,
      isValidating: false,
      mutate: jest.fn(),
    },
    countries: {
      data: {
        smsAllowedCountries: ['US'],
        supportedCountries: [
          { countryCode: 'US', priceMicroUsd: 58_300 },
          { countryCode: 'CA', priceMicroUsd: 65_000 },
        ],
        excludedCountries: [],
      },
      error: undefined,
      isLoading: false,
      isValidating: false,
      mutate: jest.fn(),
    },
  });
});

afterEach(() => {
  jest.restoreAllMocks();
});

it('lets read-only members search countries without enabling country changes', () => {
  mockIsReadOnly.mockReturnValue(true);
  renderMessaging();
  const search = screen.getByRole<HTMLInputElement>('textbox', {
    name: 'admin_console.tenants.messaging.search_countries',
  });
  expect(search.readOnly).toBe(false);
  fireEvent.change(search, { target: { value: 'Canada' } });
  const country = screen.getByRole('checkbox', { name: 'Canada (CA)' });
  expect(country.getAttribute('aria-disabled')).toBe('true');
  expect(screen.queryByRole('checkbox', { name: 'United States (US)' })).toBeNull();
  fireEvent.click(country);
  expect(country.getAttribute('aria-checked')).toBe('false');
});

it.each(['checkout', 'invoice'] as const)(
  'keeps unsaved settings when canceling %s and leaves only after confirmation',
  async (destination) => {
    const assign = jest.fn();
    jest.spyOn(window, 'location', 'get').mockReturnValue({ ...window.location, assign });
    renderMessaging();
    if (destination === 'checkout') {
      fireEvent.change(
        screen.getByRole('textbox', { name: 'admin_console.tenants.messaging.sms_limit' }),
        {
          target: { value: '12' },
        }
      );
      await clickButton('tenants.messaging.top_up');
    } else {
      fireEvent.change(
        screen.getByRole('textbox', { name: 'admin_console.tenants.messaging.search_countries' }),
        { target: { value: 'Canada' } }
      );
      fireEvent.click(screen.getByRole('checkbox', { name: 'Canada (CA)' }));
    }
    await clickButton(`tenants.messaging.${destination}`);
    await clickButton('general.stay_on_page');
    expect(assign).not.toHaveBeenCalled();
    if (destination === 'checkout') {
      expect(document.querySelector<HTMLInputElement>('#sms-limit')?.value).toBe('12');
    } else {
      expect(
        screen.getByRole('checkbox', { name: 'Canada (CA)' }).getAttribute('aria-checked')
      ).toBe('true');
    }
    await clickButton(`tenants.messaging.${destination}`);
    await clickButton('general.leave_page');
    await waitFor(() => {
      expect(assign).toHaveBeenCalledWith(
        destination === 'checkout' ? 'https://payment.example.com' : 'https://invoice.example.com'
      );
    });
  }
);

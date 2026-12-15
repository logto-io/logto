import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { HTTPError, type NormalizedOptions } from 'ky';
import * as React from 'react';
import { toast } from 'react-hot-toast';
import ReactModal from 'react-modal';
import { createMemoryRouter, RouterProvider } from 'react-router-dom';
import { SWRConfig } from 'swr';

import useMessaging from '@/cloud/hooks/use-messaging';
import { type MessagingWallet } from '@/cloud/types/messaging';
import AppConfirmModalProvider from '@/contexts/AppConfirmModalProvider';
import type { EnvTestUtils } from '@/test-utils/env';

import Messaging from '.';

const mockIsReadOnly = jest.fn(() => false);
const mockApiPost = jest.fn();
const mockApiPatch = jest.fn();
const mockApiGet = jest.fn();

jest.mock('libphonenumber-js', () => ({ getCountries: () => ['US', 'CA', 'GB'] }));
jest.mock('react-hot-toast', () => ({
  toast: { success: jest.fn(), error: jest.fn() },
}));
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
    post: mockApiPost,
    patch: mockApiPatch,
    get: mockApiGet,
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

const renderMessaging = (initialEntries = ['/']) => {
  const listeners = new Set<() => void>();
  function MessagingHarness() {
    const [, forceUpdate] = React.useReducer((count: number) => count + 1, 0);
    React.useEffect(() => {
      const listener = () => {
        forceUpdate();
      };
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    }, []);
    return <Messaging />;
  }
  const router = createMemoryRouter([{ path: '/', element: <MessagingHarness /> }], {
    initialEntries,
  });
  const result = render(
    <SWRConfig value={{ provider: () => new Map() }}>
      <AppConfirmModalProvider>
        <RouterProvider router={router} />
      </AppConfirmModalProvider>
    </SWRConfig>
  );
  ReactModal.setAppElement(result.container);
  return {
    ...result,
    rerenderApp: () => {
      act(() => {
        for (const listener of listeners) {
          listener();
        }
      });
    },
  };
};

const defaultWallet: MessagingWallet = {
  paidBalanceMicroUsd: 20_000_000,
  smsDailySpendMicroUsd: 0,
  smsDailySpendLimitMicroUsd: 50_000_000,
  emailDailySpendMicroUsd: 0,
  emailDailySpendLimitMicroUsd: null,
  usageDate: '2026-12-14',
  topUpFee: { topUpMinAmountCents: 1000, platformFeeRateBps: 550, platformFeeMinCents: 80 },
};

const defaultCountries = {
  smsAllowedCountries: ['US'],
  supportedCountries: [
    { countryCode: 'US', priceMicroUsd: 58_300 },
    { countryCode: 'CA', priceMicroUsd: 65_000 },
  ],
  excludedCountries: [],
};

const createMessagingState = (overrides?: {
  walletData?: MessagingWallet;
  walletError?: Error;
  walletMutate?: jest.Mock;
}) => ({
  wallet: {
    data: overrides?.walletData ?? defaultWallet,
    error: overrides?.walletError,
    isLoading: false,
    isValidating: false,
    mutate: overrides?.walletMutate ?? jest.fn(),
  },
  countries: {
    data: defaultCountries,
    error: undefined,
    isLoading: false,
    isValidating: false,
    mutate: jest.fn(),
  },
});

const createHttpError = () =>
  new HTTPError(
    { status: 400, statusText: 'Bad Request' } as Response,
    {} as Request,
    {} as NormalizedOptions
  );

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
  jest.clearAllMocks();
  mockIsReadOnly.mockReturnValue(false);
  mockApiPost.mockReturnValue({
    json: async () => ({ redirectUri: 'https://payment.example.com' }),
  });
  mockApiPatch.mockReturnValue({
    json: async () => defaultWallet,
  });
  mockApiGet.mockImplementation((path: string) => ({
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
  }));
  jest.mocked(useMessaging).mockReturnValue(createMessagingState());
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

it('ignores equivalent formatting changes and preserves sub-cent spend limits', async () => {
  const updatedWallet: MessagingWallet = {
    ...defaultWallet,
    smsDailySpendLimitMicroUsd: 15_000,
    emailDailySpendLimitMicroUsd: 20_000_000,
  };
  const triggerRerender = new Set<() => void>();
  const walletMutate = jest.fn((nextWallet?: MessagingWallet) => {
    if (nextWallet) {
      jest
        .mocked(useMessaging)
        .mockReturnValue(createMessagingState({ walletData: nextWallet, walletMutate }));
      for (const callback of triggerRerender) {
        callback();
      }
    }
  });
  jest.mocked(useMessaging).mockReturnValue(
    createMessagingState({
      walletData: { ...defaultWallet, smsDailySpendLimitMicroUsd: 15_000 },
      walletMutate,
    })
  );
  mockApiPatch.mockReturnValue({ json: async () => updatedWallet });

  const { rerenderApp } = renderMessaging();
  triggerRerender.add(rerenderApp);

  const smsInput = screen.getByRole<HTMLInputElement>('textbox', {
    name: 'admin_console.tenants.messaging.sms_limit',
  });
  const [saveLimitsButton] = screen.getAllByRole<HTMLButtonElement>('button', {
    name: 'admin_console.general.save',
  });

  expect(smsInput.value).toBe('0.015');
  expect(screen.queryByText('admin_console.tenants.messaging.limit_error')).toBeNull();
  expect(saveLimitsButton?.disabled).toBe(true);

  const emailCheckboxes = screen.getAllByRole('checkbox', {
    name: 'admin_console.tenants.messaging.unlimited',
  });
  fireEvent.click(emailCheckboxes[1]!);

  const emailInput = screen.getByRole<HTMLInputElement>('textbox', {
    name: 'admin_console.tenants.messaging.email_limit',
  });
  fireEvent.change(emailInput, { target: { value: '20.00' } });
  expect(saveLimitsButton?.disabled).toBe(false);

  fireEvent.click(saveLimitsButton!);

  await waitFor(() => {
    expect(mockApiPatch).toHaveBeenCalledWith('/wallet/settings', {
      json: {
        smsDailySpendLimitMicroUsd: 15_000,
        emailDailySpendLimitMicroUsd: 20_000_000,
      },
    });
    expect(
      screen.getByRole<HTMLInputElement>('textbox', {
        name: 'admin_console.tenants.messaging.email_limit',
      }).value
    ).toBe('20');
  });
  const [updatedSaveLimitsButton] = screen.getAllByRole<HTMLButtonElement>('button', {
    name: 'admin_console.general.save',
  });
  expect(updatedSaveLimitsButton?.disabled).toBe(true);

  fireEvent.change(
    screen.getByRole('textbox', {
      name: 'admin_console.tenants.messaging.email_limit',
    }),
    { target: { value: '20.0' } }
  );
  expect(updatedSaveLimitsButton?.disabled).toBe(true);
});

it('clears dirty state when SpendLimits and Countries unmount', async () => {
  const assign = jest.fn();
  jest.spyOn(window, 'location', 'get').mockReturnValue({ ...window.location, assign });
  const { rerenderApp } = renderMessaging();

  fireEvent.change(
    screen.getByRole('textbox', { name: 'admin_console.tenants.messaging.sms_limit' }),
    { target: { value: '12' } }
  );
  fireEvent.change(
    screen.getByRole('textbox', { name: 'admin_console.tenants.messaging.search_countries' }),
    { target: { value: 'Canada' } }
  );
  fireEvent.click(screen.getByRole('checkbox', { name: 'Canada (CA)' }));

  jest
    .mocked(useMessaging)
    .mockReturnValue(createMessagingState({ walletError: new Error('Temporary error') }));
  rerenderApp();
  expect(screen.getByText('Temporary error')).not.toBeNull();

  jest.mocked(useMessaging).mockReturnValue(createMessagingState());
  rerenderApp();

  await clickButton('tenants.messaging.invoice');
  expect(screen.queryByText('admin_console.general.unsaved_changes_warning')).toBeNull();

  await waitFor(() => {
    expect(assign).toHaveBeenCalledWith('https://invoice.example.com');
  });
});

it('relies on global toast for HTTPError and toasts unexpected mutation failures', async () => {
  renderMessaging();

  mockApiPatch.mockReturnValueOnce({
    json: async () => {
      throw createHttpError();
    },
  });
  fireEvent.change(
    screen.getByRole('textbox', { name: 'admin_console.tenants.messaging.sms_limit' }),
    { target: { value: '12' } }
  );
  const [saveLimitsButton, saveCountriesButton] = screen.getAllByRole<HTMLButtonElement>('button', {
    name: 'admin_console.general.save',
  });
  fireEvent.click(saveLimitsButton!);
  await waitFor(() => {
    expect(mockApiPatch).toHaveBeenCalledTimes(1);
  });
  expect(toast.error).not.toHaveBeenCalled();

  mockApiPatch.mockReturnValueOnce({
    json: async () => {
      throw new Error('Network offline');
    },
  });
  fireEvent.click(screen.getByRole('checkbox', { name: 'Canada (CA)' }));
  fireEvent.click(saveCountriesButton!);
  await waitFor(() => {
    expect(toast.error).toHaveBeenCalledWith('Network offline');
  });

  jest.mocked(toast.error).mockClear();
  mockApiPost.mockReturnValueOnce({
    json: async () => {
      throw createHttpError();
    },
  });
  await clickButton('tenants.messaging.top_up');
  await clickButton('tenants.messaging.checkout');
  await clickButton('general.leave_page');
  await waitFor(() => {
    expect(mockApiPost).toHaveBeenCalledTimes(1);
  });
  expect(toast.error).not.toHaveBeenCalled();

  mockApiPost.mockReturnValueOnce({
    json: async () => ({ redirectUri: null }),
  });
  await clickButton('tenants.messaging.checkout');
  await clickButton('general.leave_page');
  await waitFor(() => {
    expect(toast.error).toHaveBeenCalledWith('admin_console.general.unknown_error');
  });
});

it('revalidates wallet and ledger queries when retrying after checkout return', async () => {
  const walletMutate = jest.fn();
  jest.mocked(useMessaging).mockReturnValue(createMessagingState({ walletMutate }));

  renderMessaging(['/?checkout=returned']);

  await waitFor(() => {
    expect(mockApiGet).toHaveBeenCalledWith('/wallet/ledger', expect.anything());
  });
  const initialLedgerCalls = mockApiGet.mock.calls.filter(
    ([path]) => path === '/wallet/ledger'
  ).length;

  await clickButton('general.retry');

  expect(walletMutate).toHaveBeenCalledTimes(1);
  await waitFor(() => {
    expect(
      mockApiGet.mock.calls.filter(([path]) => path === '/wallet/ledger').length
    ).toBeGreaterThan(initialLedgerCalls);
  });
});

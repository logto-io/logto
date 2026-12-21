import { runInThisContext } from 'node:vm';

import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { HTTPError, type NormalizedOptions } from 'ky';
import type * as React from 'react';
import { toast } from 'react-hot-toast';
import ReactModal from 'react-modal';
import { createMemoryRouter, RouterProvider } from 'react-router-dom';
import { SWRConfig } from 'swr';

import { type MessagingWallet } from '@/cloud/types/messaging';
import AppConfirmModalProvider from '@/contexts/AppConfirmModalProvider';
import SmsSummary from '@/pages/ConnectorDetails/SmsSummary';
import type { EnvTestUtils } from '@/test-utils/env';

import Messaging, { MessagingCredits } from '.';
import SpendLimits from './SpendLimits';
import { getAvailableSmsSpend } from './utils';

const mockIsReadOnly = jest.fn(() => false);
const mockEligible = jest.fn(() => true);
const mockWallet = jest.fn();
const mockCountries = jest.fn();
const mockApiPost = jest.fn();
const mockApiPatch = jest.fn();
const mockApiGet = jest.fn();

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
  useMessagingWallet: () => mockWallet(),
  useMessagingCountries: () => mockCountries(),
  useHostedSmsAvailability: () => ({ isEnabled: true, isEligible: mockEligible() }),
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
jest.mock('@/components/CreateConnectorForm/SmsUpsell', () => ({
  __esModule: true,
  default: jest.fn(),
}));
jest.mock('@/contexts/SubscriptionDataProvider', () => ({
  SubscriptionDataContext: jest
    .requireActual<typeof React>('react')
    .createContext({ currentSubscription: { quotaScope: 'dedicated' } }),
}));
jest.mock('@/hooks/use-theme', () => ({ __esModule: true, default: () => 'light' }));
jest.mock('@/components/FeatureTag', () => ({ CombinedAddOnAndFeatureTag: () => null }));
jest.mock('@/components/Region', () => ({ defaultRegionName: 'EU' }));
jest.mock('@/cloud/hooks/use-cloud-api', () => ({ useCloudApi: () => ({}) }));
jest.mock('@/pages/ConnectorDetails/SmsSummary/index.module.scss', () => ({}));
jest.mock('@/pages/TenantSettings/Messaging/index.module.scss', () => ({}));
jest.mock('@/components/DetailsForm/index.module.scss', () => ({}));
jest.mock('@/components/SubmitFormChangesActionBar/index.module.scss', () => ({}));
jest.mock('@/scss/modal.module.scss', () => ({}));
jest.mock('@/ds-components/OverlayScrollbar', () => ({
  __esModule: true,
  default: ({ children }: { readonly children: React.ReactNode }) => <div>{children}</div>,
}));

const renderMessaging = (path = '/subscription') => {
  const router = createMemoryRouter(
    [
      {
        path: '/',
        children: [
          { path: 'subscription', element: <MessagingCredits /> },
          { path: 'messaging', element: <Messaging /> },
          { path: 'sms', element: <SmsSummary /> },
        ],
      },
    ],
    { initialEntries: [path] }
  );
  const result = render(
    <SWRConfig value={{ provider: () => new Map() }}>
      <AppConfirmModalProvider>
        <RouterProvider router={router} />
      </AppConfirmModalProvider>
    </SWRConfig>
  );
  ReactModal.setAppElement(result.container);
  return router;
};

const defaultWallet: MessagingWallet = {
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
};

const defaultCountries = {
  smsAllowedCountries: ['US'],
  supportedCountries: [
    { countryCode: 'US', priceMicroUsd: 58_300 },
    { countryCode: 'CA', priceMicroUsd: 65_000 },
  ],
  excludedCountries: [],
};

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

const originalRequest = globalThis.Request;
const originalScrollIntoView = HTMLElement.prototype.scrollIntoView;

beforeAll(() => {
  Reflect.set(globalThis, 'Request', runInThisContext('Request'));
});

afterAll(() => {
  Reflect.set(globalThis, 'Request', originalRequest);
  Reflect.set(HTMLElement.prototype, 'scrollIntoView', originalScrollIntoView);
});

beforeEach(() => {
  jest.clearAllMocks();
  mockIsReadOnly.mockReturnValue(false);
  mockEligible.mockReturnValue(true);
  mockWallet.mockReturnValue({ data: defaultWallet, mutate: jest.fn() });
  mockCountries.mockReturnValue({ data: defaultCountries, mutate: jest.fn() });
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
            stripeCheckoutSessionId: 'cs_1',
            amountMicroUsd: 20_000_000,
            feeMicroUsd: 1_100_000,
            stripeInvoiceId: null,
            createdAt: '2026-12-10T08:30:00Z',
          },
        ],
        totalCount: 1,
      };
    },
  }));
});

afterEach(() => {
  jest.restoreAllMocks();
});

it('lets read-only members search countries without enabling country changes', () => {
  mockIsReadOnly.mockReturnValue(true);
  renderMessaging('/sms');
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

it('keeps invoices readable after downgrade without fetching destinations or enabling writes', async () => {
  mockEligible.mockReturnValue(false);
  mockWallet.mockReturnValue({ data: { ...defaultWallet, paidBalanceMicroUsd: 0 } });
  renderMessaging();
  await screen.findByRole('button', { name: 'admin_console.tenants.messaging.invoice' });
  expect(screen.queryByText('admin_console.tenants.messaging.top_up')).toBeNull();
  expect(screen.queryByText('admin_console.tenants.messaging.edit_limit')).toBeNull();
  expect(mockCountries).not.toHaveBeenCalled();
  expect(mockApiGet).toHaveBeenCalledTimes(1);
});

it('offers a direct invoice link when the browser blocks the new tab', async () => {
  jest.spyOn(window, 'open').mockReturnValue(null);
  renderMessaging();
  await clickButton('tenants.messaging.invoice');
  const link = await screen.findByRole('link', { name: 'admin_console.tenants.messaging.invoice' });
  expect(link.getAttribute('href')).toBe('https://invoice.example.com');
  expect(link.getAttribute('target')).toBe('_blank');
  expect(link.getAttribute('rel')).toBe('noopener noreferrer');
});

it('keeps the wallet and top-up records read-only for members without billing access', async () => {
  mockIsReadOnly.mockReturnValue(true);
  renderMessaging('/messaging');
  await screen.findByText('admin_console.tenants.messaging.last_top_up');
  expect(screen.queryByText('admin_console.tenants.messaging.invoice')).toBeNull();
  expect(screen.queryByText('admin_console.tenants.messaging.top_up')).toBeNull();
});

it.each([
  [50_000_000, 19_941_700],
  [1_000_000, 941_700],
  [10_000, 0],
  [0, 0],
  [null, 19_941_700],
] as const)('bounds available SMS spend by the balance and daily limit %s', (limit, expected) => {
  expect(
    getAvailableSmsSpend({
      ...defaultWallet,
      paidBalanceMicroUsd: 19_941_700,
      smsDailySpendMicroUsd: 58_300,
      smsDailySpendLimitMicroUsd: limit,
    })
  ).toBe(expected);
});

it('follows wallet changes until the user edits the limit', () => {
  const props = { isManageable: true, onSaved: jest.fn(), onDirtyChange: jest.fn() };
  const editor = (limit: MessagingWallet['smsDailySpendLimitMicroUsd']) => (
    <SpendLimits {...props} wallet={{ ...defaultWallet, smsDailySpendLimitMicroUsd: limit }} />
  );
  const { rerender } = render(editor(null));
  const input = screen.getByRole<HTMLInputElement>('textbox');
  const save = screen.getByRole<HTMLButtonElement>('button', {
    name: 'admin_console.general.save',
  });
  rerender(editor(0));
  const toggle = screen.getByRole('checkbox');
  fireEvent.click(toggle);
  fireEvent.click(toggle);
  expect(input.value).toBe('0');
  expect(save.disabled).toBe(true);

  fireEvent.change(input, { target: { value: '3.21' } });
  rerender(editor(50_000_000));
  expect(input.value).toBe('3.21');
  expect(save.disabled).toBe(false);
  rerender(editor(3_210_000));
  expect(save.disabled).toBe(true);
});

it('preserves a zero draft across unlimited toggles and saves only the SMS limit', async () => {
  renderMessaging();
  await clickButton('tenants.messaging.edit_limit');
  const input = screen.getByRole<HTMLInputElement>('textbox');
  fireEvent.change(input, { target: { value: '50.00' } });
  expect(
    screen.getByRole<HTMLButtonElement>('button', { name: 'admin_console.general.save' }).disabled
  ).toBe(true);
  fireEvent.change(input, { target: { value: '0' } });
  const toggle = screen.getByRole('checkbox');
  fireEvent.click(toggle);
  fireEvent.click(toggle);
  expect(input.value).toBe('0');
  await clickButton('general.save');
  await waitFor(() => {
    expect(mockApiPatch).toHaveBeenCalledWith('/wallet/settings', {
      json: { smsDailySpendLimitMicroUsd: 0 },
    });
  });
});

it('keeps the limit editor open without duplicating the global HTTP error toast', async () => {
  renderMessaging();
  await clickButton('tenants.messaging.edit_limit');
  mockApiPatch.mockReturnValueOnce({
    json: async () => {
      throw createHttpError();
    },
  });
  fireEvent.change(screen.getByRole('textbox'), { target: { value: '12' } });
  await clickButton('general.save');
  await waitFor(() => {
    expect(mockApiPatch).toHaveBeenCalledTimes(1);
  });
  expect(screen.getByRole<HTMLInputElement>('textbox').value).toBe('12');
  expect(toast.error).not.toHaveBeenCalled();
});

it('redirects old checkout links to credits without dropping the session or result', async () => {
  const scrollIntoView = jest.fn();
  Reflect.set(HTMLElement.prototype, 'scrollIntoView', scrollIntoView);
  const router = renderMessaging('/messaging?sessionId=cs_1&checkout=cancel');
  await waitFor(() => {
    expect(router.state.location).toMatchObject({
      pathname: '/subscription',
      search: '?sessionId=cs_1&checkout=cancel',
      hash: '#messaging-credits',
    });
  });
  expect(scrollIntoView).toHaveBeenCalled();
  expect(screen.queryByText('admin_console.tenants.messaging.checkout_pending')).toBeNull();
});

it('clears only the credited checkout parameters on the old return link', async () => {
  const walletMutate = jest.fn();
  mockWallet.mockReturnValue({ data: defaultWallet, mutate: walletMutate });
  Reflect.set(HTMLElement.prototype, 'scrollIntoView', jest.fn());
  const router = renderMessaging('/messaging?sessionId=cs_1&checkout=success&keep=1');

  await waitFor(() => {
    expect(router.state.location).toMatchObject({
      pathname: '/subscription',
      search: '?keep=1',
      hash: '#messaging-credits',
    });
  });
  expect(router.state.historyAction).toBe('REPLACE');
  expect(walletMutate).toHaveBeenCalledTimes(1);
  expect(screen.queryByText('admin_console.tenants.messaging.checkout_pending')).toBeNull();
});

it('ignores success without a checkout session', async () => {
  renderMessaging('/subscription?checkout=success');
  await screen.findByRole('button', { name: 'admin_console.tenants.messaging.invoice' });
  expect(screen.queryByText('admin_console.tenants.messaging.checkout_pending')).toBeNull();
});

it('stops polling once a delayed top-up appears', async () => {
  jest.useFakeTimers();
  try {
    mockApiGet.mockReturnValueOnce({ json: async () => ({ entries: [], totalCount: 0 }) });
    const router = renderMessaging('/subscription?sessionId=cs_1&checkout=success');
    await screen.findByText('admin_console.tenants.messaging.checkout_pending');
    await act(async () => {
      jest.advanceTimersByTime(2000);
    });
    await act(async () => {
      jest.advanceTimersByTime(2000);
    });
    expect(router.state.location.search).toBe('');
    expect(screen.queryByText('admin_console.tenants.messaging.checkout_pending')).toBeNull();
    mockApiGet.mockClear();
    await act(async () => {
      jest.advanceTimersByTime(6000);
    });
    expect(mockApiGet).not.toHaveBeenCalled();
  } finally {
    jest.useRealTimers();
  }
});

it('keeps another session pending until retry finds its own credit', async () => {
  const walletMutate = jest.fn();
  mockWallet.mockReturnValue({ data: defaultWallet, mutate: walletMutate });

  const router = renderMessaging('/subscription?sessionId=cs_2&checkout=success');

  await screen.findByText('admin_console.tenants.messaging.checkout_pending');
  expect(walletMutate).not.toHaveBeenCalled();
  mockApiGet.mockReturnValueOnce({
    json: async () => ({
      entries: [
        { id: 'newer', stripeCheckoutSessionId: 'cs_1', createdAt: '2026-12-10T08:30:00Z' },
        { id: 'matching', stripeCheckoutSessionId: 'cs_2' },
      ],
      totalCount: 2,
    }),
  });

  await clickButton('general.retry');

  await waitFor(() => {
    expect(router.state.location.search).toBe('');
  });
  expect(walletMutate).toHaveBeenCalledTimes(1);
  expect(screen.queryByText('admin_console.tenants.messaging.checkout_pending')).toBeNull();
});

it('saves and discards SMS destination changes through the bottom action bar', async () => {
  const countriesMutate = jest.fn();
  mockCountries.mockReturnValue({ data: defaultCountries, mutate: countriesMutate });
  const updatedCountries = { ...defaultCountries, smsAllowedCountries: ['US', 'CA'] };
  mockApiPatch.mockReturnValue({ json: async () => updatedCountries });

  renderMessaging('/sms');
  const canada = screen.getByRole('checkbox', { name: 'Canada (CA)' });
  fireEvent.click(canada);
  expect(canada.getAttribute('aria-checked')).toBe('true');

  await clickButton('general.discard');
  expect(canada.getAttribute('aria-checked')).toBe('false');

  fireEvent.click(canada);
  await clickButton('general.save_changes');

  await waitFor(() => {
    expect(mockApiPatch).toHaveBeenCalledWith('/messaging/settings', {
      json: { smsAllowedCountries: ['US', 'CA'] },
    });
    expect(countriesMutate).toHaveBeenCalledWith(updatedCountries, false);
  });
});

it('opens top-up invoice links in a new tab', async () => {
  const replace = jest.fn();
  const tab = { opener: window, location: { replace }, close: jest.fn() };
  const open = jest.spyOn(window, 'open').mockReturnValue(tab as unknown as Window);
  renderMessaging();

  await clickButton('tenants.messaging.invoice');

  expect(open).toHaveBeenCalledWith('about:blank', '_blank');
  expect(tab.opener).toBeNull();
  await waitFor(() => {
    expect(replace).toHaveBeenCalledWith('https://invoice.example.com');
  });
});

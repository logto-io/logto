import { ServiceConnector } from '@logto/connector-kit';
import { ConnectorType } from '@logto/schemas';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { HTTPError, type NormalizedOptions } from 'ky';
import type * as React from 'react';
import { FormProvider, useForm } from 'react-hook-form';
import ReactModal from 'react-modal';
import { createMemoryRouter, RouterProvider } from 'react-router-dom';
import { SWRConfig } from 'swr';

import ConnectorTester from '@/components/ConnectorTester';
import HostedEmailCapBanner from '@/components/HostedEmailCapBanner';
import AppConfirmModalProvider from '@/contexts/AppConfirmModalProvider';
import { MessagingCredits } from '@/pages/TenantSettings/Messaging';
import { type EnvTestUtils, mockEnv, resetMockEnv } from '@/test-utils/env';

import EmailUsage from '.';

const mockCanManageTenant = jest.fn(() => true);
const mockWallet = jest.fn<unknown, unknown[]>();
const mockPatch = jest.fn();
const mockEmailUsage = jest.fn();
const mockTestSend = jest.fn();

jest.mock('@/hooks/use-api', () => ({
  __esModule: true,
  default: () => ({ post: () => ({ json: mockTestSend }) }),
}));
jest.mock('@withtyped/client', () => ({ ResponseError: jest.fn() }), { virtual: true });
jest.mock('react-hot-toast', () => ({ toast: { success: jest.fn(), error: jest.fn() } }));
jest.mock('@/consts/env', () => jest.requireActual<EnvTestUtils>('@/test-utils/env').mockEnvModule);
jest.mock('@/hooks/use-current-tenant-scopes', () => ({
  __esModule: true,
  default: () => ({ access: { canManageTenant: mockCanManageTenant() } }),
}));
jest.mock('@/cloud/hooks/use-messaging', () => ({
  useMessagingWallet: () => ({ data: mockWallet(), mutate: jest.fn() }),
  useHostedSmsAvailability: () => ({ isEnabled: true, isEligible: true }),
  getMessagingWalletKey: () => '/wallet',
  useMessagingApi: () => ({
    get: () => ({ json: async () => ({ entries: [], totalCount: 0 }) }),
    patch: mockPatch,
  }),
}));
jest.mock('@/contexts/TenantsProvider', () => ({
  TenantsContext: jest
    .requireActual<typeof React>('react')
    .createContext({ currentTenantId: 'tenant-id' }),
}));
jest.mock('@/contexts/SubscriptionDataProvider', () => ({
  SubscriptionDataContext: jest.requireActual<typeof React>('react').createContext({
    currentSubscription: { quotaScope: 'dedicated', planId: 'pro' },
  }),
}));
jest.mock('@/hooks/use-theme', () => ({ __esModule: true, default: () => 'light' }));
jest.mock('@/components/Region', () => ({ defaultRegionName: 'EU' }));
jest.mock('@/cloud/hooks/use-cloud-api', () => ({ useCloudApi: () => ({ get: mockEmailUsage }) }));
jest.mock('@/scss/modal.module.scss', () => ({}));
jest.mock('@/ds-components/OverlayScrollbar', () => ({
  __esModule: true,
  default: ({ children }: { readonly children: React.ReactNode }) => <div>{children}</div>,
}));

const usage = { dailyLimit: null, dailyUsage: 250, periodLimit: 10_000, overageRateMicroUsd: 900 };
const wallet = {
  paidBalanceMicroUsd: 0,
  emailDailySpendMicroUsd: 1000,
  emailDailySpendLimitMicroUsd: null,
  smsDailySpendMicroUsd: 0,
  smsDailySpendLimitMicroUsd: 50_000_000,
  usageDate: '2026-12-14',
};
const prefix = 'admin_console.connector_details.logto_email.hosted_email_usage';

const renderUsage = (
  element = (
    <>
      <HostedEmailCapBanner />
      <EmailUsage />
    </>
  )
) => {
  const router = createMemoryRouter([{ path: '/', element }]);
  const { container } = render(
    <SWRConfig
      value={{
        provider: () => new Map(),
        fallback: { 'api/connectors': [{ connectorId: ServiceConnector.Email }] },
      }}
    >
      <AppConfirmModalProvider>
        <RouterProvider router={router} />
      </AppConfirmModalProvider>
    </SWRConfig>
  );
  ReactModal.setAppElement(container);
};

beforeEach(() => {
  mockEnv({ isCloud: true, isDevFeaturesEnabled: false });
  mockCanManageTenant.mockReturnValue(true);
  mockWallet.mockReturnValue(wallet);
});
afterEach(resetMockEnv);

it.each([
  { mode: undefined, periodUsage: 10_001, banner: undefined },
  { mode: 'count-only', periodUsage: 10_001, banner: undefined },
  { mode: 'hard-cap', periodUsage: 10_000, banner: 'reached' },
  { mode: 'billing', periodUsage: 7999, banner: undefined },
  { mode: 'billing', periodUsage: 8000, banner: 'low_balance' },
  { mode: 'billing', periodUsage: 8000, limit: 0, banner: 'approaching_both' },
  { mode: 'billing', periodUsage: 10_000, balance: 899, limit: 1899, banner: 'blocked_by_both' },
  {
    mode: 'billing',
    periodUsage: 10_000,
    balance: 899,
    limit: 1900,
    banner: 'insufficient_balance',
  },
  { mode: 'billing', periodUsage: 10_000, balance: 899, banner: 'insufficient_balance' },
  { mode: 'billing', periodUsage: 10_500, balance: 900, limit: 1900, banner: undefined },
  { mode: 'billing', periodUsage: 10_500, balance: 900, limit: 1899, banner: 'spend_limit' },
])(
  'checks $mode at $periodUsage sends for $banner',
  async ({ mode, periodUsage, balance, limit, banner }) => {
    mockEmailUsage.mockResolvedValue({ ...usage, mode, periodUsage });
    mockWallet.mockReturnValue({
      ...wallet,
      paidBalanceMicroUsd: balance ?? 0,
      emailDailySpendLimitMicroUsd: limit ?? null,
    });
    renderUsage();
    await screen.findByText(`${prefix}.monthly`);
    expect(screen.queryByText(/hosted_email_usage.banner/u)?.textContent).toBe(
      banner && `${prefix}.banner.${banner}`
    );
  }
);

it('refreshes usage without showing success when a built-in email test hits a limit', async () => {
  const updateUsage = jest.fn();
  mockTestSend.mockRejectedValueOnce(
    new HTTPError({ status: 429 } as Response, {} as Request, {} as NormalizedOptions)
  );
  function TestForm() {
    const methods = useForm();
    return (
      <FormProvider {...methods}>
        <ConnectorTester
          connectorFactoryId={ServiceConnector.Email}
          connectorType={ConnectorType.Email}
          parse={() => ({})}
          updateUsage={updateUsage}
        />
      </FormProvider>
    );
  }
  renderUsage(<TestForm />);
  fireEvent.change(screen.getByRole('textbox'), { target: { value: 'test@example.com' } });
  fireEvent.click(screen.getByRole('button', { name: 'admin_console.connector_details.send' }));
  await waitFor(() => {
    expect(updateUsage).toHaveBeenCalledTimes(1);
  });
  expect(screen.queryByText('admin_console.connector_details.test_message_sent')).toBeNull();
});

it('does not prompt a read-only member to top up an empty wallet', async () => {
  mockCanManageTenant.mockReturnValue(false);
  mockEmailUsage.mockResolvedValue({ ...usage, mode: 'billing', periodUsage: 10_000 });
  renderUsage();
  await screen.findByText(`${prefix}.monthly`);
  expect(screen.queryByText(/hosted_email_usage.banner/u)).toBeNull();
});

it('shows the announced date without email charges or spend controls in count-only mode', async () => {
  mockEmailUsage.mockResolvedValue({
    ...usage,
    mode: 'count-only',
    periodUsage: 10_001,
    billingStartsAt: '2027-02-22T00:00:00Z',
    overageCostMicroUsd: 0,
  });
  renderUsage(<MessagingCredits />);
  await screen.findByText(`${prefix}.billing_starts`);
  expect(screen.queryByText(`${prefix}.overage`)).toBeNull();
  expect(
    screen.getAllByRole('button', { name: 'admin_console.tenants.messaging.edit_limit' })
  ).toHaveLength(1);
});

it('saves only the email spending limit from the billing row', async () => {
  mockEmailUsage.mockResolvedValue({ ...usage, mode: 'billing', periodUsage: 5000 });
  mockPatch.mockReturnValue({ json: async () => wallet });
  renderUsage(<MessagingCredits />);
  await screen.findByText(`${prefix}.email`);
  const [, editEmail] = screen.getAllByRole('button', {
    name: 'admin_console.tenants.messaging.edit_limit',
  });
  expect(editEmail).toBeDefined();
  if (editEmail) {
    fireEvent.click(editEmail);
  }
  fireEvent.click(screen.getByRole('checkbox'));
  fireEvent.change(screen.getByLabelText('admin_console.tenants.messaging.email_limit'), {
    target: { value: '3.21' },
  });
  fireEvent.click(screen.getByRole('button', { name: 'admin_console.general.save' }));
  await waitFor(() => {
    expect(mockPatch).toHaveBeenCalledWith('/wallet/settings', {
      json: { emailDailySpendLimitMicroUsd: 3_210_000 },
    });
  });
});

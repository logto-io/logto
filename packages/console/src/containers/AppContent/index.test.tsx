import resources from '@logto/phrases';
import { useLogto } from '@logto/react';
import { consoleUserPreferenceKey, TenantTag, type JsonObject } from '@logto/schemas';
import { noop } from '@silverhand/essentials';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import i18next from 'i18next';
import { usePostHog } from 'posthog-js/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';

import { type TenantResponse } from '@/cloud/types/router';
import AppLoading from '@/components/AppLoading';
import useSubscriptionData from '@/contexts/SubscriptionDataProvider/use-subscription-data';
import { TenantsContext } from '@/contexts/TenantsProvider';
import useCurrentUser from '@/hooks/use-current-user';
import { type ProductUpdateFeedItem } from '@/hooks/use-product-updates';
import { mockEnv, resetMockEnv, type EnvTestUtils } from '@/test-utils/env';

import AppContent from '.';

jest.mock('@/consts/env', () => jest.requireActual<EnvTestUtils>('@/test-utils/env').mockEnvModule);
jest.mock('@/components/Region', () => ({ defaultRegionName: 'US' }));
jest.mock('@logto/react', () => ({ useLogto: jest.fn() }));
jest.mock('@/hooks/use-current-user', () => ({ __esModule: true, default: jest.fn() }));
jest.mock('@/contexts/SubscriptionDataProvider/use-subscription-data', () => ({
  __esModule: true,
  default: jest.fn(),
}));
jest.mock('posthog-js/react', () => ({ usePostHog: jest.fn() }));
jest.mock('@/components/AppLoading', () => ({
  __esModule: true,
  default: () => <div data-testid="app-loading">Loading</div>,
}));
jest.mock('@/components/Topbar', () => ({
  __esModule: true,
  default: () => <div data-testid="topbar">Topbar</div>,
}));
jest.mock('./TenantNotificationContainer', () => ({
  __esModule: true,
  default: () => <div data-testid="tenant-notifications" />,
}));
jest.mock('./TenantSuspendedPage', () => ({
  __esModule: true,
  default: () => <div data-testid="tenant-suspended">Suspended</div>,
}));

const nowIso = '2026-11-23T12:00:00.000Z';
const nowMs = Date.parse(nowIso);

const makeTenant = (id: string, isSuspended = false): TenantResponse => {
  const tenant = {
    id,
    name: `Tenant ${id}`,
    tag: TenantTag.Development,
    isSuspended,
  };

  return tenant as TenantResponse;
};

const makeItem = (id: string, publishedDate: string): ProductUpdateFeedItem => ({
  id,
  title: `Title ${id}`,
  summary: `Summary ${id}`,
  publishedDate,
});

const mockSubscription = (isLoading = false) => {
  const subscriptionData = {
    isLoading,
    logtoSkus: [],
    currentSku: {},
    currentSubscription: {},
    onCurrentSubscriptionUpdated: jest.fn(),
    mutateSubscriptionQuotaAndUsages: jest.fn(),
    currentSubscriptionQuota: {},
    currentSubscriptionBasicQuota: {},
    currentSubscriptionUsage: {},
    currentSubscriptionResourceScopeUsage: {},
    currentSubscriptionRoleScopeUsage: {},
    license: undefined,
    licenseQuota: undefined,
    mutateLicense: jest.fn(),
  };

  jest
    .mocked(useSubscriptionData)
    .mockReturnValue(subscriptionData as unknown as ReturnType<typeof useSubscriptionData>);
};

const renderAppContent = (tenant: TenantResponse) => {
  const buildTree = (currentTenant: TenantResponse, hasTenantEndpoint = true) => (
    <MemoryRouter
      future={{ v7_startTransition: true, v7_relativeSplatPath: true }}
      initialEntries={[`/${currentTenant.id}/dashboard`]}
    >
      <TenantsContext.Provider
        value={{
          tenants: [currentTenant],
          isInitComplete: true,
          resetTenants: noop,
          prependTenant: noop,
          removeTenant: noop,
          updateTenant: noop,
          currentTenantId: currentTenant.id,
          currentTenant,
          isDevTenant: true,
          navigateTenant: noop,
        }}
      >
        {hasTenantEndpoint ? (
          <Routes>
            <Route element={<AppContent />}>
              <Route path="*" element={<div data-testid="outlet-page">Page</div>} />
            </Route>
          </Routes>
        ) : (
          <AppLoading />
        )}
      </TenantsContext.Provider>
    </MemoryRouter>
  );

  const rendered = render(buildTree(tenant));
  return {
    ...rendered,
    rerenderTenant: (nextTenant: TenantResponse, hasTenantEndpoint = true) => {
      rendered.rerender(buildTree(nextTenant, hasTenantEndpoint));
    },
  };
};

describe('AppContent product updates mount', () => {
  const originalFetch = global.fetch;
  const mockFetch = jest.fn();
  const mockUpdateCustomData = jest.fn();
  const mockCapture = jest.fn();

  const mockUser = (customData: JsonObject = {}) => {
    const logtoValue = { isAuthenticated: true };
    jest.mocked(useLogto).mockReturnValue(logtoValue as ReturnType<typeof useLogto>);

    const userValue = {
      id: 'user-1',
      createdAt: Date.parse('2026-11-01T00:00:00.000Z'),
      customData,
    };

    jest.mocked(useCurrentUser).mockReturnValue({
      user: userValue as ReturnType<typeof useCurrentUser>['user'],
      isLoading: false,
      isLoaded: true,
      error: undefined,
      reload: jest.fn(),
      customData,
      updateCustomData: mockUpdateCustomData,
    });
  };

  beforeAll(() => {
    i18next.addResourceBundle('en', 'translation', resources.en.translation, true);
  });

  beforeEach(() => {
    jest.spyOn(Date, 'now').mockReturnValue(nowMs);
    jest.clearAllMocks();
    localStorage.clear();
    resetMockEnv();
    mockUpdateCustomData.mockResolvedValue(undefined);
    jest.mocked(usePostHog).mockReturnValue({
      capture: mockCapture,
    } as unknown as ReturnType<typeof usePostHog>);
    // eslint-disable-next-line @silverhand/fp/no-mutation -- replace global fetch for root layout integration test
    global.fetch = mockFetch as unknown as typeof fetch;
    mockUser();
    mockSubscription(false);
  });

  afterEach(() => {
    localStorage.clear();
    jest.restoreAllMocks();
    // eslint-disable-next-line @silverhand/fp/no-mutation -- restore global fetch after root layout integration test
    global.fetch = originalFetch;
  });

  it('does not mount product updates or fetch in OSS builds', () => {
    mockEnv({ isCloud: false });

    renderAppContent(makeTenant('default'));

    expect(screen.getByTestId('outlet-page')).not.toBeNull();
    expect(screen.queryByRole('region', { name: 'Product updates' })).toBeNull();
    expect(mockFetch).not.toHaveBeenCalled();
    expect(mockCapture).not.toHaveBeenCalled();
  });

  it('persists dismissals across tenant switches and hides over loading and suspended states', async () => {
    mockEnv({
      isCloud: true,
      productUpdatesBaseUrl: 'https://logto.io',
    });

    const item1 = makeItem('update-1', '2026-11-18T00:00:00.000Z');
    const item2 = makeItem('update-2', '2026-11-22T00:00:00.000Z');
    mockFetch.mockResolvedValue({ ok: true, json: async () => [item1, item2] });

    const tenantA = makeTenant('tenant-a', false);
    const tenantB = makeTenant('tenant-b', false);
    const suspendedTenant = makeTenant('tenant-c', true);

    const { rerenderTenant } = renderAppContent(tenantA);

    // Top item appears in Cloud Console
    expect(await screen.findByText(item2.title)).not.toBeNull();
    expect(mockFetch).toHaveBeenCalledTimes(1);
    expect(mockCapture).toHaveBeenCalledTimes(1);
    expect(mockCapture).toHaveBeenLastCalledWith('console:update_card_shown', {
      update_id: item2.id,
      language: 'en',
    });

    // Dismiss top card so only item1 remains (watermark waits until final card is dismissed)
    fireEvent.click(screen.getByRole('button', { name: 'Dismiss' }));
    await waitFor(() => {
      expect(screen.getByText(item1.title)).not.toBeNull();
    });
    expect(mockUpdateCustomData).not.toHaveBeenCalled();
    expect(mockCapture).toHaveBeenCalledTimes(3);

    // Switch to tenant B: subscription data briefly loads (AppLoading), then resolves
    mockSubscription(true);
    rerenderTenant(tenantB);
    expect(screen.getByTestId('app-loading')).not.toBeNull();
    expect(screen.queryByRole('region', { name: 'Product updates' })).toBeNull();

    mockSubscription(false);
    rerenderTenant(tenantB);
    expect(screen.getByTestId('outlet-page')).not.toBeNull();
    expect(screen.getByText(item1.title)).not.toBeNull();
    expect(screen.queryByText(item2.title)).toBeNull();
    expect(mockFetch).toHaveBeenCalledTimes(1);
    // No duplicate shown impression for item1 after tenant switch
    expect(mockCapture).toHaveBeenCalledTimes(3);

    // Switch to suspended tenant: cards stay hidden over TenantSuspendedPage
    rerenderTenant(suspendedTenant);
    expect(screen.getByTestId('tenant-suspended')).not.toBeNull();
    expect(screen.queryByRole('region', { name: 'Product updates' })).toBeNull();

    // Switch back to healthy tenant: remaining item1 reappears without duplicating shown event
    rerenderTenant(tenantB);
    expect(screen.getByText(item1.title)).not.toBeNull();
    expect(mockCapture).toHaveBeenCalledTimes(3);
  });

  it('does not re-fire update_card_shown across full AppContent unmount and remount', async () => {
    mockEnv({
      isCloud: true,
      productUpdatesBaseUrl: 'https://logto.io',
    });

    const item1 = makeItem('update-1', '2026-11-16T00:00:00.000Z');
    const item2 = makeItem('update-2', '2026-11-19T00:00:00.000Z');
    const item3 = makeItem('update-3', '2026-11-22T00:00:00.000Z');
    mockFetch.mockResolvedValue({ ok: true, json: async () => [item1, item2, item3] });

    const tenantA = makeTenant('tenant-a', false);
    const tenantB = makeTenant('tenant-b', false);

    const { rerenderTenant } = renderAppContent(tenantA);

    expect(await screen.findByText(item3.title)).not.toBeNull();
    expect(mockCapture).toHaveBeenCalledTimes(1);
    expect(mockCapture).toHaveBeenLastCalledWith('console:update_card_shown', {
      update_id: item3.id,
      language: 'en',
    });

    // Simulate switching to an unvisited tenant where tenantEndpoint is briefly undefined:
    // App.tsx replaces <ConsoleRoutes /> (and <AppContent />) with <AppLoading />, then remounts.
    rerenderTenant(tenantB, false);
    expect(screen.getByTestId('app-loading')).not.toBeNull();
    expect(screen.queryByRole('region', { name: 'Product updates' })).toBeNull();

    rerenderTenant(tenantB, true);
    expect(screen.getByTestId('outlet-page')).not.toBeNull();
    expect(await screen.findByText(item3.title)).not.toBeNull();
    expect(mockCapture).toHaveBeenCalledTimes(1);
  });

  it('preserves remaining cards and shown dedup across AppContent unmount/remount after dismissing card #1', async () => {
    mockEnv({
      isCloud: true,
      productUpdatesBaseUrl: 'https://logto.io',
    });

    const item1 = makeItem('update-1', '2026-11-16T00:00:00.000Z');
    const item2 = makeItem('update-2', '2026-11-19T00:00:00.000Z');
    const item3 = makeItem('update-3', '2026-11-22T00:00:00.000Z');
    mockFetch.mockResolvedValue({ ok: true, json: async () => [item1, item2, item3] });

    const tenantA = makeTenant('tenant-a', false);
    const tenantB = makeTenant('tenant-b', false);

    const { rerenderTenant } = renderAppContent(tenantA);

    expect(await screen.findByText(item3.title)).not.toBeNull();
    expect(mockCapture).toHaveBeenCalledTimes(1);

    // Dismiss card #1 (persisted in localStorage; server watermark waits until stack is cleared)
    fireEvent.click(screen.getByRole('button', { name: 'Dismiss' }));
    await waitFor(() => {
      expect(screen.getByText(item2.title)).not.toBeNull();
    });
    expect(screen.getByRole('button', { name: 'Clear all (2)' })).not.toBeNull();
    expect(mockUpdateCustomData).not.toHaveBeenCalled();
    expect(mockCapture).toHaveBeenCalledTimes(3);
    expect(mockCapture).toHaveBeenNthCalledWith(2, 'console:update_card_dismissed', {
      update_id: item3.id,
      language: 'en',
    });
    expect(mockCapture).toHaveBeenNthCalledWith(3, 'console:update_card_shown', {
      update_id: item2.id,
      language: 'en',
    });

    // Full unmount (<AppLoading />) and remount of <AppContent /> on tenant switch
    rerenderTenant(tenantB, false);
    expect(screen.getByTestId('app-loading')).not.toBeNull();
    expect(screen.queryByRole('region', { name: 'Product updates' })).toBeNull();

    rerenderTenant(tenantB, true);
    expect(screen.getByTestId('outlet-page')).not.toBeNull();
    expect(await screen.findByText(item2.title)).not.toBeNull();
    expect(screen.getByRole('button', { name: 'Clear all (2)' })).not.toBeNull();
    expect(screen.queryByText(item3.title)).toBeNull();
    expect(mockCapture).toHaveBeenCalledTimes(3);

    // Dismiss card #2 after remount: card #3 (item1) is still preserved in the stack
    fireEvent.click(screen.getByRole('button', { name: 'Dismiss' }));
    await waitFor(() => {
      expect(screen.getByText(item1.title)).not.toBeNull();
    });
    expect(mockUpdateCustomData).not.toHaveBeenCalled();
    expect(mockCapture).toHaveBeenNthCalledWith(4, 'console:update_card_dismissed', {
      update_id: item2.id,
      language: 'en',
    });
    expect(mockCapture).toHaveBeenNthCalledWith(5, 'console:update_card_shown', {
      update_id: item1.id,
      language: 'en',
    });

    // Dismiss final card #3: persists server watermark = item3.publishedDate (newest) once
    fireEvent.click(screen.getByRole('button', { name: 'Dismiss' }));
    await waitFor(() => {
      expect(screen.queryByRole('region', { name: 'Product updates' })).toBeNull();
    });
    expect(mockUpdateCustomData).toHaveBeenCalledTimes(1);
    expect(mockUpdateCustomData.mock.calls[0]?.[0]).toMatchObject({
      [consoleUserPreferenceKey]: { lastReadUpdateAt: item3.publishedDate },
    });
  });
});

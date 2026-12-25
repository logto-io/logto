import { ReservedPlanId, TenantTag } from '@logto/schemas';
import { act, render, screen, waitFor } from '@testing-library/react';
import i18next from 'i18next';
import type * as React from 'react';
import ReactModal from 'react-modal';
import { MemoryRouter } from 'react-router-dom';
import { SWRConfig } from 'swr';

import { mockEnv, resetMockEnv, type EnvTestUtils } from '@/test-utils/env';

import DeleteModal from '.';

const mockGet = jest.fn();
const mockQuotaScope = jest.fn(() => 'dedicated');

jest.mock('@/consts/env', () => jest.requireActual<EnvTestUtils>('@/test-utils/env').mockEnvModule);
jest.mock('@/hooks/use-api', () => ({ useStaticApi: () => ({ get: mockGet }) }));
jest.mock('@/hooks/use-current-tenant-scopes', () => ({
  __esModule: true,
  default: () => ({ access: { canManageTenant: true } }),
}));
jest.mock('@/contexts/TenantsProvider', () => ({
  TenantsContext: jest
    .requireActual<typeof React>('react')
    .createContext({ currentTenantId: 'tenant-id', isDevTenant: false }),
}));
jest.mock('@/contexts/SubscriptionDataProvider', () => ({
  SubscriptionDataContext: jest.requireActual<typeof React>('react').createContext({
    currentSubscription: {
      planId: ReservedPlanId.Free,
      isEnterprisePlan: false,
      get quotaScope() {
        return mockQuotaScope();
      },
    },
  }),
}));
jest.mock('@/utils/subscription', () => ({ isPaidPlan: () => false }));
jest.mock('@/components/TenantEnvTag', () => ({ tenantAbbreviatedTagNameMap: {} }));
jest.mock('@/components/Region', () => ({ defaultRegionName: 'EU' }));
jest.mock('@/scss/modal.module.scss', () => ({}));

const renderModal = (paidBalanceMicroUsd: number) => {
  mockGet.mockReturnValue({ json: async () => ({ paidBalanceMicroUsd }) });
  render(
    <SWRConfig value={{ provider: () => new Map() }}>
      <MemoryRouter>
        <DeleteModal
          isOpen
          isLoading={false}
          tenant={{ name: 'Acme', tag: TenantTag.Production }}
          onClose={jest.fn()}
          onDelete={jest.fn()}
        />
      </MemoryRouter>
    </SWRConfig>
  );
};

describe('DeleteModal messaging credits', () => {
  beforeAll(() => {
    ReactModal.setAppElement(document.createElement('div'));
    i18next.addResource(
      'en',
      'translation',
      'admin_console.tenants.delete_modal.messaging_credits',
      '{{balance}} left. <supportLink>Support</supportLink> <invoiceLink>Invoices</invoiceLink>'
    );
  });

  beforeEach(() => {
    jest.clearAllMocks();
    mockQuotaScope.mockReturnValue('dedicated');
    resetMockEnv();
    mockEnv({ isCloud: true, isDevFeaturesEnabled: true });
  });

  it('shows a Free tenant its remaining balance with support and invoice links', async () => {
    renderModal(12_345_600);

    expect(await screen.findByText(/\$12\.3456 left/)).toBeTruthy();
    expect(screen.getByRole('link', { name: 'Support' }).getAttribute('href')).toMatch(/^mailto:/);
    expect(screen.getByRole('link', { name: 'Invoices' }).getAttribute('href')).toBe(
      '/tenant-id/tenant-settings/billing-history?type=top-ups'
    );
  });

  it('links to messaging credits when the tenant has no billing history page', async () => {
    mockQuotaScope.mockReturnValue('shared');
    renderModal(1);

    const link = await screen.findByRole('link', { name: 'Invoices' });
    expect(link.getAttribute('href')).toBe('/tenant-id/tenant-settings/messaging');
  });

  it('shows no credits notice when the balance is zero', async () => {
    renderModal(0);

    await waitFor(() => {
      expect(mockGet).toHaveBeenCalledWith('/api/tenants/tenant-id/wallet');
    });
    // Let the loaded balance render before checking that nothing appeared.
    await act(async () => {
      await new Promise((resolve) => {
        setTimeout(resolve, 0);
      });
    });
    expect(screen.queryByRole('link', { name: 'Invoices' })).toBeNull();
  });
});

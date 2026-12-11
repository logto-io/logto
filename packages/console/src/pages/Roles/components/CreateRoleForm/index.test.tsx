import {
  getManagementApiResourceIndicator,
  ManagementApiScope,
  RoleType,
  type Resource,
  type ScopeResponse,
} from '@logto/schemas';
import { fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';

import { SubscriptionDataContext } from '@/contexts/SubscriptionDataProvider';
import { type FullContext } from '@/contexts/SubscriptionDataProvider/types';
import { type EnvTestUtils, mockEnv, resetMockEnv } from '@/test-utils/env';

import CreateRoleForm from '.';

jest.mock('@/consts/env', () => jest.requireActual<EnvTestUtils>('@/test-utils/env').mockEnvModule);
jest.mock('@/components/Region', () => ({ defaultRegionName: 'US' }));
jest.mock('@/utils/subscription', () => ({ isPaidPlan: () => false }));
jest.mock('@/components/FeatureTag', () => ({ CombinedAddOnAndFeatureTag: () => null }));
jest.mock('@/scss/modal.module.scss', () => ({}));
jest.mock('@/hooks/use-api', () => ({
  __esModule: true,
  default: () => ({ post: jest.fn() }),
}));
jest.mock('@/utils/form', () => ({
  trySubmitSafe:
    (callback: (...args: unknown[]) => Promise<void>) =>
    async (...args: unknown[]) =>
      callback(...args),
}));
jest.mock('./Footer', () => ({
  __esModule: true,
  default: ({ scopes }: { readonly scopes?: ScopeResponse[] }) => (
    <div data-testid="footer-scopes">{(scopes ?? []).map(({ name }) => name).join(',')}</div>
  ),
}));

const managementApiResource: Resource = {
  tenantId: 'default',
  id: 'management-api',
  indicator: getManagementApiResourceIndicator('default'),
  name: 'Logto Management API',
  accessTokenTtl: 3600,
  isDefault: false,
};

const customApiResource: Resource = {
  tenantId: 'default',
  id: 'custom-api',
  indicator: 'https://api.example.com',
  name: 'Example API',
  accessTokenTtl: 3600,
  isDefault: false,
};

const mapiScope: ScopeResponse = {
  tenantId: 'default',
  id: 'mapi-read-users',
  resourceId: managementApiResource.id,
  name: ManagementApiScope.ReadUsers,
  description: 'Read users',
  createdAt: 0,
  resource: managementApiResource,
};

const customScope: ScopeResponse = {
  tenantId: 'default',
  id: 'custom-1',
  resourceId: customApiResource.id,
  name: 'read:orders',
  description: 'Read orders',
  createdAt: 0,
  resource: customApiResource,
};

jest.mock('@/components/RoleScopesTransfer', () => ({
  __esModule: true,
  default: ({
    roleType,
    value,
    onChange,
  }: {
    readonly roleType: RoleType;
    readonly value: ScopeResponse[];
    readonly onChange: (value: ScopeResponse[]) => void;
  }) => (
    <div>
      <div data-testid="transfer-role-type">{roleType}</div>
      <div data-testid="transfer-scopes">{value.map(({ name }) => name).join(',')}</div>
      <button
        type="button"
        onClick={() => {
          onChange([mapiScope, customScope]);
        }}
      >
        pick-mixed-scopes
      </button>
    </div>
  ),
}));

describe('CreateRoleForm', () => {
  beforeEach(() => {
    resetMockEnv();
    mockEnv({ isDevFeaturesEnabled: true });
  });

  it('clears Management API scopes when switching back to a user role', () => {
    const contextValue = {
      currentSubscription: { planId: 'pro', isEnterprisePlan: false },
      currentSubscriptionBasicQuota: { userRolesLimit: null, machineToMachineRolesLimit: null },
    } as unknown as FullContext;

    render(
      <MemoryRouter>
        <SubscriptionDataContext.Provider value={contextValue}>
          <CreateRoleForm onClose={jest.fn()} />
        </SubscriptionDataContext.Provider>
      </MemoryRouter>
    );

    const m2mRadio = screen.getByDisplayValue(RoleType.MachineToMachine);
    const userRadio = screen.getByDisplayValue(RoleType.User);

    fireEvent.click(m2mRadio);
    expect(screen.getByTestId('transfer-role-type').textContent).toBe(RoleType.MachineToMachine);

    fireEvent.click(screen.getByText('pick-mixed-scopes'));
    expect(screen.getByTestId('transfer-scopes').textContent).toBe('read:users,read:orders');

    fireEvent.click(userRadio);
    expect(screen.getByTestId('transfer-role-type').textContent).toBe(RoleType.User);
    expect(screen.getByTestId('transfer-scopes').textContent).toBe('read:orders');
    expect(screen.getByTestId('footer-scopes').textContent).toBe('read:orders');
  });
});

import {
  getManagementApiResourceIndicator,
  readonlyManagementApiScopes,
  RoleType,
  type Resource,
  type ScopeResponse,
} from '@logto/schemas';
import { render, screen } from '@testing-library/react';
import { type ReactNode } from 'react';

import { SubscriptionDataContext } from '@/contexts/SubscriptionDataProvider';
import { type FullContext } from '@/contexts/SubscriptionDataProvider/types';
import { type EnvTestUtils, mockEnv, resetMockEnv } from '@/test-utils/env';

import Footer from './Footer';

jest.mock('@/consts/env', () => jest.requireActual<EnvTestUtils>('@/test-utils/env').mockEnvModule);
jest.mock('@/components/Region', () => ({ defaultRegionName: 'US' }));
jest.mock('@/utils/subscription', () => ({ isPaidPlan: () => false }));
jest.mock('@/components/QuotaGuardFooter', () => ({
  __esModule: true,
  default: ({ children }: { children: ReactNode }) => (
    <div data-testid="quota-guard-footer">{children}</div>
  ),
}));
jest.mock('@/components/AddOnNoticeFooter', () => ({
  __esModule: true,
  default: () => <div data-testid="addon-notice-footer" />,
}));
jest.mock('@/components/ContactUsPhraseLink', () => ({
  __esModule: true,
  default: () => null,
}));
jest.mock('@/components/SkuName', () => ({
  __esModule: true,
  default: () => null,
}));
jest.mock('@/hooks/use-user-preferences', () => ({
  __esModule: true,
  default: () => ({
    data: { rbacUpsellNoticeAcknowledged: true },
    update: jest.fn(),
  }),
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

const makeScope = (id: string, name: string, resource: Resource): ScopeResponse => ({
  tenantId: 'default',
  id,
  resourceId: resource.id,
  name,
  description: `Description for ${name}`,
  createdAt: 0,
  resource,
});

const allReadOnlyMapiScopes: ScopeResponse[] = readonlyManagementApiScopes.map((name, index) =>
  makeScope(`mapi-read-${index}`, name, managementApiResource)
);
const customScope1 = makeScope('custom-1', 'read:orders', customApiResource);
const customScope2 = makeScope('custom-2', 'write:orders', customApiResource);

const renderFooter = (scopes: ScopeResponse[], scopesPerRoleLimit = 1) => {
  const contextValue = {
    currentSubscription: { planId: 'free', isEnterprisePlan: false },
    currentSubscriptionQuota: { scopesPerRoleLimit },
    hasReachedSubscriptionQuotaLimit: () => false,
    hasSurpassedSubscriptionQuotaLimit: (key: string, usage?: number) =>
      key === 'scopesPerRoleLimit' && (usage ?? 0) > scopesPerRoleLimit,
  } as unknown as FullContext;

  return render(
    <SubscriptionDataContext.Provider value={contextValue}>
      <Footer
        roleType={RoleType.MachineToMachine}
        scopes={scopes}
        isCreating={false}
        onClickCreate={jest.fn()}
      />
    </SubscriptionDataContext.Provider>
  );
};

describe('CreateRoleForm Footer', () => {
  beforeEach(() => {
    resetMockEnv();
  });

  it('excludes Management API scopes from quota when flag is on', () => {
    mockEnv({ isDevFeaturesEnabled: true });

    const { rerender } = renderFooter(allReadOnlyMapiScopes, 1);
    expect(screen.queryByTestId('quota-guard-footer')).toBeNull();
    expect(screen.getByRole('button', { name: /create_role_button/ })).toBeTruthy();

    const contextValue = {
      currentSubscription: { planId: 'free', isEnterprisePlan: false },
      currentSubscriptionQuota: { scopesPerRoleLimit: 1 },
      hasReachedSubscriptionQuotaLimit: () => false,
      hasSurpassedSubscriptionQuotaLimit: (key: string, usage?: number) =>
        key === 'scopesPerRoleLimit' && (usage ?? 0) > 1,
    } as unknown as FullContext;

    rerender(
      <SubscriptionDataContext.Provider value={contextValue}>
        <Footer
          roleType={RoleType.MachineToMachine}
          scopes={[...allReadOnlyMapiScopes, customScope1]}
          isCreating={false}
          onClickCreate={jest.fn()}
        />
      </SubscriptionDataContext.Provider>
    );
    expect(screen.queryByTestId('quota-guard-footer')).toBeNull();

    rerender(
      <SubscriptionDataContext.Provider value={contextValue}>
        <Footer
          roleType={RoleType.MachineToMachine}
          scopes={[...allReadOnlyMapiScopes, customScope1, customScope2]}
          isCreating={false}
          onClickCreate={jest.fn()}
        />
      </SubscriptionDataContext.Provider>
    );
    expect(screen.getByTestId('quota-guard-footer')).toBeTruthy();
  });

  it('counts Management API scopes against quota when flag is off', () => {
    mockEnv({ isDevFeaturesEnabled: false });

    renderFooter(allReadOnlyMapiScopes.slice(0, 2), 1);
    expect(screen.getByTestId('quota-guard-footer')).toBeTruthy();
  });
});

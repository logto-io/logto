import {
  getManagementApiResourceIndicator,
  ManagementApiScope,
  readonlyManagementApiScopes,
  RoleType,
  type Resource,
  type ScopeResponse,
} from '@logto/schemas';
import { fireEvent, render, screen } from '@testing-library/react';
import { type ReactNode } from 'react';
import { MemoryRouter } from 'react-router-dom';

import { SubscriptionDataContext } from '@/contexts/SubscriptionDataProvider';
import { type FullContext } from '@/contexts/SubscriptionDataProvider/types';
import { type EnvTestUtils, mockEnv, resetMockEnv } from '@/test-utils/env';

import AssignPermissionsModal from '.';

jest.mock('@/consts/env', () => jest.requireActual<EnvTestUtils>('@/test-utils/env').mockEnvModule);
jest.mock('@/components/Region', () => ({ defaultRegionName: 'US' }));
jest.mock('@/utils/subscription', () => ({ isPaidPlan: () => false }));
jest.mock('@/components/FeatureTag', () => ({ CombinedAddOnAndFeatureTag: () => null }));
jest.mock('react-modal', () => ({
  __esModule: true,
  default: ({ children }: { children: ReactNode }) => <div>{children}</div>,
}));
jest.mock('@/components/QuotaGuardFooter', () => ({
  __esModule: true,
  default: ({ children }: { children: ReactNode }) => (
    <div data-testid="quota-guard-footer">{children}</div>
  ),
}));
jest.mock('@/components/ContactUsPhraseLink', () => ({
  __esModule: true,
  default: () => null,
}));
jest.mock('@/components/SkuName', () => ({
  __esModule: true,
  default: () => null,
}));
jest.mock('@/hooks/use-api', () => ({
  __esModule: true,
  default: () => ({ post: jest.fn() }),
}));
jest.mock('@/scss/modal.module.scss', () => ({}));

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

// eslint-disable-next-line @silverhand/fp/no-let
let onTransferChange: ((value: ScopeResponse[]) => void) | undefined;

jest.mock('@/components/RoleScopesTransfer', () => ({
  __esModule: true,
  default: ({ onChange }: { readonly onChange: (value: ScopeResponse[]) => void }) => {
    // eslint-disable-next-line @silverhand/fp/no-mutation
    onTransferChange = onChange;

    return (
      <div>
        <button
          type="button"
          onClick={() => {
            onChange(allReadOnlyMapiScopes);
          }}
        >
          select-14-mapi
        </button>
        <button
          type="button"
          onClick={() => {
            onChange([...allReadOnlyMapiScopes, customScope1]);
          }}
        >
          select-14-mapi-and-1-custom
        </button>
        <button
          type="button"
          onClick={() => {
            onChange([...allReadOnlyMapiScopes, customScope1, customScope2]);
          }}
        >
          select-14-mapi-and-2-custom
        </button>
        <button
          type="button"
          onClick={() => {
            onChange([
              makeScope('mapi-1', ManagementApiScope.ReadUsers, managementApiResource),
              makeScope('mapi-2', ManagementApiScope.ReadRoles, managementApiResource),
            ]);
          }}
        >
          select-2-mapi
        </button>
      </div>
    );
  },
}));

const renderModal = ({
  roleType = RoleType.MachineToMachine,
  scopesPerRoleLimit = 1,
  existingRoleScopes = 0,
}: {
  roleType?: RoleType;
  scopesPerRoleLimit?: number;
  existingRoleScopes?: number;
} = {}) => {
  const roleId = 'role-1';
  const contextValue = {
    currentSubscription: { planId: 'free', isEnterprisePlan: false },
    currentSubscriptionRoleScopeUsage: { [roleId]: existingRoleScopes },
    currentSubscriptionQuota: { scopesPerRoleLimit },
    hasSurpassedSubscriptionQuotaLimit: (key: string, usage?: number) =>
      key === 'scopesPerRoleLimit' && (usage ?? 0) > scopesPerRoleLimit,
  } as unknown as FullContext;

  return render(
    <MemoryRouter>
      <SubscriptionDataContext.Provider value={contextValue}>
        <AssignPermissionsModal roleId={roleId} roleType={roleType} onClose={jest.fn()} />
      </SubscriptionDataContext.Provider>
    </MemoryRouter>
  );
};

describe('AssignPermissionsModal', () => {
  beforeEach(() => {
    resetMockEnv();
    // eslint-disable-next-line @silverhand/fp/no-mutation
    onTransferChange = undefined;
  });

  it('excludes Management API scopes from quota on Free Plan when flag is on', () => {
    mockEnv({ isDevFeaturesEnabled: true });
    renderModal({ scopesPerRoleLimit: 1, existingRoleScopes: 0 });

    expect(
      screen.getByText('admin_console.role_details.permission.assign_m2m_subtitle')
    ).toBeTruthy();

    fireEvent.click(screen.getByText('select-14-mapi'));
    expect(screen.queryByTestId('quota-guard-footer')).toBeNull();
    expect(screen.getByRole<HTMLButtonElement>('button', { name: /confirm_assign/ }).disabled).toBe(
      false
    );

    fireEvent.click(screen.getByText('select-14-mapi-and-1-custom'));
    expect(screen.queryByTestId('quota-guard-footer')).toBeNull();

    fireEvent.click(screen.getByText('select-14-mapi-and-2-custom'));
    expect(screen.getByTestId('quota-guard-footer')).toBeTruthy();
  });

  it('allows Management API scopes on downgraded M2M roles exceeding quota', () => {
    mockEnv({ isDevFeaturesEnabled: true });
    renderModal({ scopesPerRoleLimit: 1, existingRoleScopes: 3 });

    fireEvent.click(screen.getByText('select-14-mapi'));
    expect(screen.queryByTestId('quota-guard-footer')).toBeNull();
    expect(screen.getByRole<HTMLButtonElement>('button', { name: /confirm_assign/ }).disabled).toBe(
      false
    );

    fireEvent.click(screen.getByText('select-14-mapi-and-1-custom'));
    expect(screen.getByTestId('quota-guard-footer')).toBeTruthy();
  });

  it('keeps blocking downgraded user roles when existing scopes exceed quota', () => {
    mockEnv({ isDevFeaturesEnabled: true });
    renderModal({ roleType: RoleType.User, scopesPerRoleLimit: 1, existingRoleScopes: 3 });

    expect(screen.getByText('admin_console.role_details.permission.assign_subtitle')).toBeTruthy();
    expect(screen.getByTestId('quota-guard-footer')).toBeTruthy();
  });

  it('counts Management API scopes against quota when flag is off', () => {
    mockEnv({ isDevFeaturesEnabled: false });
    renderModal({ scopesPerRoleLimit: 1, existingRoleScopes: 0 });

    expect(screen.getByText('admin_console.role_details.permission.assign_subtitle')).toBeTruthy();
    expect(onTransferChange).toBeDefined();

    fireEvent.click(screen.getByText('select-2-mapi'));
    expect(screen.getByTestId('quota-guard-footer')).toBeTruthy();
  });
});

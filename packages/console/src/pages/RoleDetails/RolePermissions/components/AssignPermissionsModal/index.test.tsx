import {
  getManagementApiResourceIndicator,
  ManagementApiScope,
  readonlyManagementApiScopes,
  RoleType,
  type Resource,
  type ScopeResponse,
} from '@logto/schemas';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { type ReactNode } from 'react';
import { MemoryRouter } from 'react-router-dom';

import { SubscriptionDataContext } from '@/contexts/SubscriptionDataProvider';
import { type FullContext } from '@/contexts/SubscriptionDataProvider/types';
import { type EnvTestUtils, mockEnv, resetMockEnv } from '@/test-utils/env';

import AssignPermissionsModal from '.';

const mockUseSwr = jest.fn();
const mockApiPost = jest.fn();
const mockApiPut = jest.fn();
const mockMutateAssignedScopes = jest.fn();
const mockTransferProps = jest.fn();

jest.mock('swr', () => ({
  __esModule: true,
  default: (...args: unknown[]) => mockUseSwr(...args),
}));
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
jest.mock('@/components/RequestDataError', () => ({
  __esModule: true,
  default: () => <div data-testid="request-data-error" />,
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
  default: () => ({ post: mockApiPost, put: mockApiPut }),
}));
jest.mock('@/scss/modal.module.scss', () => ({}));
jest.mock('./index.module.scss', () => ({ loading: 'loading' }));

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
const customScope3 = makeScope('custom-3', 'delete:orders', customApiResource);
const customScope4 = makeScope('custom-4', 'export:orders', customApiResource);

jest.mock('@/components/RoleScopesTransfer', () => ({
  __esModule: true,
  default: (props: {
    readonly roleId?: string;
    readonly value: ScopeResponse[];
    readonly onChange: (value: ScopeResponse[]) => void;
  }) => {
    mockTransferProps(props);

    return (
      <div>
        <div data-testid="selected-scope-ids">{props.value.map(({ id }) => id).join(',')}</div>
        <button
          type="button"
          onClick={() => {
            props.onChange([]);
          }}
        >
          clear-all
        </button>
        <button
          type="button"
          onClick={() => {
            props.onChange(allReadOnlyMapiScopes);
          }}
        >
          select-all-read-only-mapi
        </button>
        <button
          type="button"
          onClick={() => {
            props.onChange([...allReadOnlyMapiScopes, customScope1]);
          }}
        >
          select-all-read-only-mapi-and-1-custom
        </button>
        <button
          type="button"
          onClick={() => {
            props.onChange([...allReadOnlyMapiScopes, customScope1, customScope2]);
          }}
        >
          select-all-read-only-mapi-and-2-custom
        </button>
        <button
          type="button"
          onClick={() => {
            props.onChange([customScope1, customScope2]);
          }}
        >
          keep-two-custom
        </button>
        <button
          type="button"
          onClick={() => {
            props.onChange([customScope1, customScope2, customScope3, customScope4]);
          }}
        >
          add-fourth-custom
        </button>
        <button
          type="button"
          onClick={() => {
            props.onChange([
              makeScope('mapi-1', ManagementApiScope.ReadUsers, managementApiResource),
              makeScope('mapi-2', ManagementApiScope.ReadRoles, managementApiResource),
            ]);
          }}
        >
          select-two-mapi
        </button>
      </div>
    );
  },
}));

const renderModal = ({
  roleType = RoleType.MachineToMachine,
  scopesPerRoleLimit = 1,
  existingRoleScopes = 0,
  assignedScopes = [],
  assignedScopesError,
  isValidating = false,
  onClose = jest.fn(),
}: {
  roleType?: RoleType;
  scopesPerRoleLimit?: number;
  existingRoleScopes?: number;
  assignedScopes?: ScopeResponse[];
  assignedScopesError?: Error;
  isValidating?: boolean;
  onClose?: jest.Mock;
} = {}) => {
  const roleId = 'role-1';
  mockUseSwr.mockImplementation((key: string | false) =>
    key
      ? {
          data: assignedScopesError ? undefined : assignedScopes,
          error: assignedScopesError,
          isValidating,
          mutate: mockMutateAssignedScopes,
        }
      : {
          data: undefined,
          error: undefined,
          isValidating: false,
          mutate: mockMutateAssignedScopes,
        }
  );

  const contextValue = {
    currentSubscription: { planId: 'free', isEnterprisePlan: false },
    currentSubscriptionRoleScopeUsage: { [roleId]: existingRoleScopes },
    currentSubscriptionQuota: { scopesPerRoleLimit },
    hasSurpassedSubscriptionQuotaLimit: (key: string, usage?: number) =>
      key === 'scopesPerRoleLimit' && (usage ?? 0) > scopesPerRoleLimit,
  } as unknown as FullContext;

  return {
    onClose,
    ...render(
      <MemoryRouter>
        <SubscriptionDataContext.Provider value={contextValue}>
          <AssignPermissionsModal roleId={roleId} roleType={roleType} onClose={onClose} />
        </SubscriptionDataContext.Provider>
      </MemoryRouter>
    ),
  };
};

describe('AssignPermissionsModal', () => {
  beforeEach(() => {
    resetMockEnv();
    jest.clearAllMocks();
    mockApiPost.mockResolvedValue(undefined);
    mockApiPut.mockResolvedValue(undefined);
    mockMutateAssignedScopes.mockResolvedValue(undefined);
  });

  it('preloads assigned scopes without excluding roleId and saves via PUT', async () => {
    mockEnv({ isDevFeaturesEnabled: true });
    const { onClose } = renderModal({
      assignedScopes: allReadOnlyMapiScopes,
      scopesPerRoleLimit: 1,
    });

    expect(mockUseSwr).toHaveBeenCalledWith('api/roles/role-1/scopes', {
      keepPreviousData: false,
      revalidateOnFocus: false,
      revalidateOnReconnect: false,
      dedupingInterval: 0,
    });
    expect(mockTransferProps).toHaveBeenLastCalledWith(
      expect.objectContaining({
        roleId: undefined,
        value: allReadOnlyMapiScopes,
      })
    );

    const saveButton = screen.getByRole<HTMLButtonElement>('button', { name: /general\.save/ });
    expect(saveButton.disabled).toBe(true);

    fireEvent.click(screen.getByText('clear-all'));
    expect(saveButton.disabled).toBe(false);

    fireEvent.click(saveButton);
    await waitFor(() => {
      expect(mockApiPut).toHaveBeenCalledWith('api/roles/role-1/scopes', {
        json: { scopeIds: [] },
      });
    });
    expect(mockMutateAssignedScopes).toHaveBeenCalledWith([], { revalidate: false });
    expect(onClose).toHaveBeenCalledWith(true);
  });

  it('excludes Management API scopes from quota on Free Plan when flag is on', () => {
    mockEnv({ isDevFeaturesEnabled: true });
    renderModal({ scopesPerRoleLimit: 1, existingRoleScopes: 0, assignedScopes: [] });

    expect(
      screen.getByText('admin_console.role_details.permission.assign_m2m_subtitle')
    ).toBeTruthy();

    fireEvent.click(screen.getByText('select-all-read-only-mapi'));
    expect(screen.queryByTestId('quota-guard-footer')).toBeNull();
    expect(screen.getByRole<HTMLButtonElement>('button', { name: /general\.save/ }).disabled).toBe(
      false
    );

    fireEvent.click(screen.getByText('select-all-read-only-mapi-and-1-custom'));
    expect(screen.queryByTestId('quota-guard-footer')).toBeNull();

    fireEvent.click(screen.getByText('select-all-read-only-mapi-and-2-custom'));
    expect(screen.getByTestId('quota-guard-footer')).toBeTruthy();
  });

  it('allows removing or adding Management API scopes on downgraded roles', () => {
    mockEnv({ isDevFeaturesEnabled: true });
    renderModal({
      scopesPerRoleLimit: 1,
      existingRoleScopes: 3,
      assignedScopes: [customScope1, customScope2, customScope3],
    });

    // Removing a custom scope is allowed even while still over quota
    fireEvent.click(screen.getByText('keep-two-custom'));
    expect(screen.queryByTestId('quota-guard-footer')).toBeNull();
    expect(screen.getByRole<HTMLButtonElement>('button', { name: /general\.save/ }).disabled).toBe(
      false
    );

    // Adding another custom scope while over quota is blocked
    fireEvent.click(screen.getByText('add-fourth-custom'));
    expect(screen.getByTestId('quota-guard-footer')).toBeTruthy();
  });

  it('shows loading state and hides picker while assigned scopes are validating', () => {
    mockEnv({ isDevFeaturesEnabled: true });
    renderModal({ assignedScopes: [customScope1], isValidating: true });

    expect(screen.getByTestId('assign-permissions-loading')).toBeTruthy();
    expect(screen.queryByTestId('selected-scope-ids')).toBeNull();
    expect(screen.getByRole<HTMLButtonElement>('button', { name: /general\.save/ }).disabled).toBe(
      true
    );
  });

  it('renders error state and disables save when loading assigned scopes fails', () => {
    mockEnv({ isDevFeaturesEnabled: true });
    renderModal({ assignedScopesError: new Error('network error') });

    expect(screen.getByTestId('request-data-error')).toBeTruthy();
    expect(screen.getByRole<HTMLButtonElement>('button', { name: /general\.save/ }).disabled).toBe(
      true
    );
  });

  it('keeps additive POST behavior and counts all scopes when flag is off', async () => {
    mockEnv({ isDevFeaturesEnabled: false });
    renderModal({ scopesPerRoleLimit: 1, existingRoleScopes: 0 });

    expect(mockUseSwr).toHaveBeenCalledWith(false, {
      keepPreviousData: false,
      revalidateOnFocus: false,
      revalidateOnReconnect: false,
      dedupingInterval: 0,
    });
    expect(mockTransferProps).toHaveBeenLastCalledWith(
      expect.objectContaining({ roleId: 'role-1' })
    );
    expect(screen.getByText('admin_console.role_details.permission.assign_subtitle')).toBeTruthy();

    fireEvent.click(screen.getByText('select-two-mapi'));
    expect(screen.getByTestId('quota-guard-footer')).toBeTruthy();

    fireEvent.click(screen.getByText('select-all-read-only-mapi-and-1-custom'));
    expect(screen.getByTestId('quota-guard-footer')).toBeTruthy();

    // Re-render with higher limit to verify POST submission
    const { onClose } = renderModal({
      scopesPerRoleLimit: 50,
      existingRoleScopes: 0,
    });
    fireEvent.click(screen.getAllByText('select-two-mapi')[1]!);
    fireEvent.click(screen.getByRole('button', { name: /confirm_assign/ }));
    await waitFor(() => {
      expect(mockApiPost).toHaveBeenCalledWith('api/roles/role-1/scopes', {
        json: { scopeIds: ['mapi-1', 'mapi-2'] },
      });
    });
    expect(onClose).toHaveBeenCalledWith(true);
  });
});

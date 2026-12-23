import { RoleType } from '@logto/schemas';
import { render, screen } from '@testing-library/react';
import { useOutletContext } from 'react-router-dom';

import { type EnvTestUtils } from '@/test-utils/env';

import Permissions from '.';

jest.mock('@/consts/env', () => jest.requireActual<EnvTestUtils>('@/test-utils/env').mockEnvModule);
jest.mock('@/components/Region', () => ({ defaultRegionName: 'US' }));

jest.mock('react-router-dom', () => ({
  ...jest.requireActual<Record<string, unknown>>('react-router-dom'),
  useOutletContext: jest.fn(),
}));

jest.mock('@/hooks/use-current-tenant-scopes', () => ({
  __esModule: true,
  default: () => ({ access: { isReadOnly: false } }),
}));

jest.mock('@/hooks/use-api', () => ({
  __esModule: true,
  default: () => ({ delete: jest.fn(), patch: jest.fn() }),
}));

jest.mock('@/hooks/use-search-parameters-watcher', () => ({
  __esModule: true,
  default: () => [{ keyword: '' }, jest.fn()],
}));

jest.mock('./use-organization-role-scopes', () => ({
  __esModule: true,
  default: () => ({
    organizationScopes: [
      { id: 'scope-1', tenantId: 'default', name: 'org:read', description: null },
    ],
    resourceScopes: [],
    error: undefined,
    isLoading: false,
    mutate: jest.fn(),
  }),
}));

jest.mock('@/components/ActionsButton', () => ({
  __esModule: true,
  default: ({ deleteConfirmation }: { readonly deleteConfirmation: string }) => (
    <div data-testid="delete-confirmation">{deleteConfirmation}</div>
  ),
}));

jest.mock('@/components/OrganizationRolePermissionsAssignmentModal', () => ({
  __esModule: true,
  default: () => null,
}));

jest.mock('@/components/EditScopeModal', () => ({
  __esModule: true,
  default: () => null,
}));

jest.mock('./ResourceName', () => ({
  __esModule: true,
  default: () => null,
}));

jest.mock('@/ds-components/Search', () => ({
  __esModule: true,
  default: () => null,
}));

const mockedUseOutletContext = jest.mocked(useOutletContext);

describe('OrganizationRoleDetails Permissions', () => {
  afterEach(() => {
    jest.clearAllMocks();
  });

  it('uses M2M-specific permission removal copy for M2M organization roles', () => {
    mockedUseOutletContext.mockReturnValue({
      organizationRole: { id: 'org-role-m2m', type: RoleType.MachineToMachine },
    });

    render(<Permissions />);

    expect(screen.getByTestId('delete-confirmation').textContent).toBe(
      'organization_role_details.permissions.m2m_remove_confirmation'
    );
  });

  it('keeps user-oriented permission removal copy for user organization roles', () => {
    mockedUseOutletContext.mockReturnValue({
      organizationRole: { id: 'org-role-user', type: RoleType.User },
    });

    render(<Permissions />);

    expect(screen.getByTestId('delete-confirmation').textContent).toBe(
      'organization_role_details.permissions.remove_confirmation'
    );
  });
});

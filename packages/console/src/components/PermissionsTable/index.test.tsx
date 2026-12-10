import {
  getManagementApiResourceIndicator,
  ManagementApiScope,
  type Resource,
  type Scope,
  type ScopeResponse,
} from '@logto/schemas';
import { fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';

import { type EnvTestUtils, mockEnv, resetMockEnv } from '@/test-utils/env';

import PermissionsTable from '.';

const mockIsReadOnly = jest.fn(() => false);

jest.mock('@/hooks/use-current-tenant-scopes', () => ({
  __esModule: true,
  default: () => ({ access: { isReadOnly: mockIsReadOnly() } }),
}));
jest.mock('@/consts/env', () => jest.requireActual<EnvTestUtils>('@/test-utils/env').mockEnvModule);
jest.mock('@/components/Region', () => ({ defaultRegionName: 'US' }));
jest.mock('@/ds-components/ConfirmModal', () => ({
  __esModule: true,
  default: ({ isOpen, onConfirm }: { readonly isOpen: boolean; readonly onConfirm: () => void }) =>
    isOpen ? (
      <button type="button" onClick={onConfirm}>
        confirm-delete
      </button>
    ) : null,
}));
jest.mock('@/components/EditScopeModal', () => ({ __esModule: true, default: () => null }));
jest.mock('@/hooks/use-api', () => ({ __esModule: true, default: () => ({}) }));
jest.mock('@/hooks/use-theme', () => ({ __esModule: true, default: () => 'light' }));
jest.mock('@/components/FeatureTag', () => ({ CombinedAddOnAndFeatureTag: () => null }));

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

const renderTable = ({
  isReadOnly = false,
  isReadOnlyMember = false,
  isApiColumnVisible = false,
  scopes = [],
  deleteHandler = jest.fn(),
}: {
  isReadOnly?: boolean;
  isReadOnlyMember?: boolean;
  isApiColumnVisible?: boolean;
  scopes?: Array<Scope | ScopeResponse>;
  deleteHandler?: jest.Mock;
} = {}) => {
  mockIsReadOnly.mockReturnValue(isReadOnlyMember);

  return render(
    <MemoryRouter>
      <PermissionsTable
        isCreateGuideVisible
        isApiColumnVisible={isApiColumnVisible}
        isReadOnly={isReadOnly}
        scopes={scopes}
        isLoading={false}
        createButtonTitle="api_resource_details.permission.create_button"
        search={{ keyword: '', searchHandler: jest.fn(), clearSearchHandler: jest.fn() }}
        createHandler={jest.fn()}
        deleteHandler={deleteHandler}
        retryHandler={jest.fn()}
        deletionText={{
          actionButton: 'permissions.remove',
          confirmation: 'role_details.permission.deletion_description',
          confirmButton: 'general.remove',
        }}
        onPermissionUpdated={jest.fn()}
      />
    </MemoryRouter>
  );
};

const queryCreateButtons = () => screen.queryAllByRole('button', { name: /create_button/ });

describe('PermissionsTable', () => {
  beforeEach(() => {
    resetMockEnv();
  });

  it('offers to create a permission', () => {
    renderTable();

    expect(queryCreateButtons()).toHaveLength(2);
  });

  it('keeps the create guide without buttons for a read-only member', () => {
    renderTable({ isReadOnlyMember: true });

    expect(queryCreateButtons()).toHaveLength(0);
    expect(screen.getByText('admin_console.permissions.placeholder_title')).toBeTruthy();
  });

  it('hides the create guide for a read-only table', () => {
    renderTable({ isReadOnly: true });

    expect(queryCreateButtons()).toHaveLength(0);
    expect(screen.getByText('admin_console.errors.empty')).toBeTruthy();
  });

  it('keeps Management API scopes non-editable yet removable on rollback', () => {
    mockEnv({ isDevFeaturesEnabled: false });
    const deleteHandler = jest.fn();
    const rolledBackMapiScope: ScopeResponse = {
      tenantId: 'default',
      id: 'mapi-read-users',
      resourceId: managementApiResource.id,
      name: ManagementApiScope.ReadUsers,
      description: 'Read users',
      createdAt: 0,
      resource: managementApiResource,
    };

    const { container } = renderTable({
      isApiColumnVisible: true,
      scopes: [rolledBackMapiScope],
      deleteHandler,
    });

    expect(screen.getByText(ManagementApiScope.ReadUsers)).toBeTruthy();
    const moreButton = container.querySelector<HTMLButtonElement>('td.actionColumn button');
    expect(moreButton).toBeTruthy();
    if (moreButton) {
      fireEvent.click(moreButton);
    }

    expect(screen.queryByText('admin_console.permissions.edit')).toBeNull();
    fireEvent.click(screen.getByText('admin_console.permissions.remove'));
    fireEvent.click(screen.getByText('confirm-delete'));

    expect(deleteHandler).toHaveBeenCalledWith(rolledBackMapiScope);
  });

  it('still allows editing and removing custom API scopes', () => {
    const customScope: ScopeResponse = {
      tenantId: 'default',
      id: 'custom-1',
      resourceId: customApiResource.id,
      name: 'read:orders',
      description: 'Read orders',
      createdAt: 0,
      resource: customApiResource,
    };

    const { container } = renderTable({ isApiColumnVisible: true, scopes: [customScope] });

    const moreButton = container.querySelector<HTMLButtonElement>('td.actionColumn button');
    expect(moreButton).toBeTruthy();
    if (moreButton) {
      fireEvent.click(moreButton);
    }

    expect(screen.getByText('admin_console.permissions.edit')).toBeTruthy();
    expect(screen.getByText('admin_console.permissions.remove')).toBeTruthy();
  });

  it('keeps Management API scopes non-editable even when API column is hidden', () => {
    const mapiScope: ScopeResponse = {
      tenantId: 'default',
      id: 'mapi-read-users',
      resourceId: managementApiResource.id,
      name: ManagementApiScope.ReadUsers,
      description: 'Read users',
      createdAt: 0,
      resource: managementApiResource,
    };

    const { container } = renderTable({ isApiColumnVisible: false, scopes: [mapiScope] });

    const moreButton = container.querySelector<HTMLButtonElement>('td.actionColumn button');
    expect(moreButton).toBeTruthy();
    if (moreButton) {
      fireEvent.click(moreButton);
    }

    expect(screen.queryByText('admin_console.permissions.edit')).toBeNull();
    expect(screen.getByText('admin_console.permissions.remove')).toBeTruthy();
  });

  it('handles resource-less scopes from API resource permissions safely', () => {
    const scopeWithoutResource: Scope = {
      tenantId: 'default',
      id: 'custom-1',
      resourceId: customApiResource.id,
      name: 'read:orders',
      description: 'Read orders',
      createdAt: 0,
    };

    const { container } = renderTable({
      isApiColumnVisible: false,
      scopes: [scopeWithoutResource],
    });

    const moreButton = container.querySelector<HTMLButtonElement>('td.actionColumn button');
    expect(moreButton).toBeTruthy();
    if (moreButton) {
      fireEvent.click(moreButton);
    }

    expect(screen.getByText('admin_console.permissions.edit')).toBeTruthy();
    expect(screen.getByText('admin_console.permissions.remove')).toBeTruthy();
  });
});

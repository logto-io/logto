import {
  getManagementApiResourceIndicator,
  managementApiScopeCatalog,
  PredefinedScope,
  readonlyManagementApiScopes,
  type Resource,
  type ScopeResponse,
} from '@logto/schemas';
import { fireEvent, render, screen } from '@testing-library/react';

import { type EnvTestUtils, mockEnv, resetMockEnv } from '@/test-utils/env';

import type { DetailedResourceResponse } from '../../types';

import ResourceItem from '.';

jest.mock('@/consts/env', () => jest.requireActual<EnvTestUtils>('@/test-utils/env').mockEnvModule);
jest.mock('@/components/Region', () => ({ defaultRegionName: 'US' }));
jest.mock('@/scss/modal.module.scss', () => ({}));

const managementApiBaseResource: Resource = {
  tenantId: 'default',
  id: 'management-api',
  indicator: getManagementApiResourceIndicator('default'),
  name: 'Logto Management API',
  accessTokenTtl: 3600,
  isDefault: false,
};

const customApiBaseResource: Resource = {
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

const allManagementApiScopes: ScopeResponse[] = [
  makeScope('scope-all', PredefinedScope.All, managementApiBaseResource),
  ...managementApiScopeCatalog.map(({ name }, index) =>
    makeScope(`scope-${index}`, name, managementApiBaseResource)
  ),
];

const managementApiDetailedResource: DetailedResourceResponse = {
  ...managementApiBaseResource,
  scopes: allManagementApiScopes,
  canToggleAllReadOnlyScopes: true,
};

describe('ResourceItem', () => {
  beforeEach(() => {
    resetMockEnv();
  });

  it('groups Management API scopes with read-only shortcut when flag is on', () => {
    mockEnv({ isDevFeaturesEnabled: true });
    const onSelectScopes = jest.fn();
    const expectedWriteCount =
      managementApiScopeCatalog.length - readonlyManagementApiScopes.length;

    render(
      <ResourceItem
        resource={managementApiDetailedResource}
        selectedScopes={[]}
        onSelectResource={jest.fn()}
        onSelectScope={jest.fn()}
        onSelectScopes={onSelectScopes}
      />
    );

    expect(
      screen.getByText(/role_details\.permission\.management_api_full_access_group \(1\)/)
    ).toBeTruthy();
    expect(
      screen.getByText(
        new RegExp(
          `role_details\\.permission\\.management_api_read_only_group \\(${readonlyManagementApiScopes.length}\\)`
        )
      )
    ).toBeTruthy();
    expect(
      screen.getByText(
        new RegExp(
          `role_details\\.permission\\.management_api_write_group \\(${expectedWriteCount}\\)`
        )
      )
    ).toBeTruthy();

    const readOnlyButton = screen.getByRole('button', {
      name: /select_all_read_only_scopes/,
    });
    fireEvent.click(readOnlyButton);

    expect(onSelectScopes).toHaveBeenCalledTimes(1);
    const [selectedReadOnlyScopes] = onSelectScopes.mock.calls[0] as [ScopeResponse[]];
    expect(selectedReadOnlyScopes.map(({ name }) => name)).toEqual([
      ...readonlyManagementApiScopes,
    ]);
  });

  it('switches shortcut label to deselect when all read-only scopes are selected', () => {
    mockEnv({ isDevFeaturesEnabled: true });
    const readOnlyScopes = allManagementApiScopes.filter(({ name }) => name.startsWith('read:'));
    const onSelectScopes = jest.fn();

    render(
      <ResourceItem
        resource={managementApiDetailedResource}
        selectedScopes={readOnlyScopes}
        onSelectResource={jest.fn()}
        onSelectScope={jest.fn()}
        onSelectScopes={onSelectScopes}
      />
    );

    const deselectButton = screen.getByRole('button', {
      name: /deselect_all_read_only_scopes/,
    });
    fireEvent.click(deselectButton);

    expect(onSelectScopes).toHaveBeenCalledWith(readOnlyScopes);
  });

  it('hides read-only shortcut when only a partial search subset is visible', () => {
    mockEnv({ isDevFeaturesEnabled: true });
    const partialResource: DetailedResourceResponse = {
      ...managementApiBaseResource,
      scopes: allManagementApiScopes.filter(({ name }) => name.endsWith(':users')),
      canToggleAllReadOnlyScopes: false,
    };

    render(
      <ResourceItem
        resource={partialResource}
        selectedScopes={[]}
        onSelectResource={jest.fn()}
        onSelectScope={jest.fn()}
        onSelectScopes={jest.fn()}
      />
    );

    expect(
      screen.getByText(/role_details\.permission\.management_api_read_only_group \(1\)/)
    ).toBeTruthy();
    expect(
      screen.getByText(/role_details\.permission\.management_api_write_group \(3\)/)
    ).toBeTruthy();
    expect(screen.queryByRole('button', { name: /select_all_read_only_scopes/ })).toBeNull();
  });

  it('renders a flat list without grouping or shortcut when flag is off', () => {
    mockEnv({ isDevFeaturesEnabled: false });
    const flagOffResource: DetailedResourceResponse = {
      ...managementApiBaseResource,
      scopes: [makeScope('scope-all', PredefinedScope.All, managementApiBaseResource)],
      canToggleAllReadOnlyScopes: false,
    };

    render(
      <ResourceItem
        resource={flagOffResource}
        selectedScopes={[]}
        onSelectResource={jest.fn()}
        onSelectScope={jest.fn()}
        onSelectScopes={jest.fn()}
      />
    );

    expect(screen.getByTitle(PredefinedScope.All)).toBeTruthy();
    expect(screen.queryByText(/management_api_read_only_group/)).toBeNull();
    expect(screen.queryByRole('button', { name: /select_all_read_only_scopes/ })).toBeNull();
  });

  it('does not group custom API resources even when dev features are enabled', () => {
    mockEnv({ isDevFeaturesEnabled: true });
    const customResource: DetailedResourceResponse = {
      ...customApiBaseResource,
      scopes: [makeScope('custom-read', 'read:users', customApiBaseResource)],
      canToggleAllReadOnlyScopes: true,
    };

    render(
      <ResourceItem
        resource={customResource}
        selectedScopes={[]}
        onSelectResource={jest.fn()}
        onSelectScope={jest.fn()}
        onSelectScopes={jest.fn()}
      />
    );

    expect(screen.getByTitle('read:users')).toBeTruthy();
    expect(screen.queryByText(/management_api_read_only_group/)).toBeNull();
    expect(screen.queryByRole('button', { name: /select_all_read_only_scopes/ })).toBeNull();
  });

  it('renders legacy custom Management API scopes under the Other group', () => {
    mockEnv({ isDevFeaturesEnabled: true });
    const legacyScope = makeScope('scope-legacy', 'custom:legacy', managementApiBaseResource);
    const resourceWithLegacy: DetailedResourceResponse = {
      ...managementApiDetailedResource,
      scopes: [...allManagementApiScopes, legacyScope],
    };

    render(
      <ResourceItem
        resource={resourceWithLegacy}
        selectedScopes={[]}
        onSelectResource={jest.fn()}
        onSelectScope={jest.fn()}
        onSelectScopes={jest.fn()}
      />
    );

    expect(
      screen.getByText(/role_details\.permission\.management_api_other_group \(1\)/)
    ).toBeTruthy();
    expect(screen.getByRole('button', { name: legacyScope.name })).toBeTruthy();
  });

  it('exposes false, mixed, and true aria-checked on parent checkbox by selection', () => {
    mockEnv({ isDevFeaturesEnabled: true });
    const readOnlyScopes = allManagementApiScopes.filter(({ name }) => name.startsWith('read:'));

    const { rerender } = render(
      <ResourceItem
        resource={managementApiDetailedResource}
        selectedScopes={[]}
        onSelectResource={jest.fn()}
        onSelectScope={jest.fn()}
        onSelectScopes={jest.fn()}
      />
    );

    expect(screen.getAllByRole('checkbox')[0]?.getAttribute('aria-checked')).toBe('false');

    rerender(
      <ResourceItem
        resource={managementApiDetailedResource}
        selectedScopes={readOnlyScopes}
        onSelectResource={jest.fn()}
        onSelectScope={jest.fn()}
        onSelectScopes={jest.fn()}
      />
    );

    expect(screen.getAllByRole('checkbox')[0]?.getAttribute('aria-checked')).toBe('mixed');

    rerender(
      <ResourceItem
        resource={managementApiDetailedResource}
        selectedScopes={allManagementApiScopes}
        onSelectResource={jest.fn()}
        onSelectScope={jest.fn()}
        onSelectScopes={jest.fn()}
      />
    );

    expect(screen.getAllByRole('checkbox')[0]?.getAttribute('aria-checked')).toBe('true');

    rerender(
      <ResourceItem
        resource={{ ...managementApiDetailedResource, scopes: [] }}
        selectedScopes={[]}
        onSelectResource={jest.fn()}
        onSelectScope={jest.fn()}
        onSelectScopes={jest.fn()}
      />
    );

    expect(screen.getAllByRole('checkbox')[0]?.getAttribute('aria-checked')).toBe('false');
  });
});

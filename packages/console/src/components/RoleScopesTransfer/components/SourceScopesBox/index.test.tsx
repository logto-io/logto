import {
  getManagementApiResourceIndicator,
  managementApiScopeCatalog,
  PredefinedScope,
  readonlyManagementApiScopes,
  RoleType,
  type ResourceResponse,
  type ScopeResponse,
} from '@logto/schemas';
import { fireEvent, render, screen } from '@testing-library/react';
import useSWR from 'swr';

import { type EnvTestUtils, mockEnv, resetMockEnv } from '@/test-utils/env';

import SourceScopesBox from '.';

jest.mock('@/consts/env', () => jest.requireActual<EnvTestUtils>('@/test-utils/env').mockEnvModule);
jest.mock('@/components/Region', () => ({ defaultRegionName: 'US' }));
jest.mock('@/scss/modal.module.scss', () => ({}));
jest.mock('@/scss/transfer.module.scss', () => ({}));
const runImmediately = (callback: () => void) => {
  callback();
};

jest.mock('@/hooks/use-debounce', () => ({
  __esModule: true,
  default: () => runImmediately,
}));
jest.mock('swr', () => ({
  __esModule: true,
  default: jest.fn(),
}));

const mockUseSWR = useSWR as jest.MockedFunction<typeof useSWR>;

const managementApiResourceResponse: ResourceResponse = {
  tenantId: 'default',
  id: 'management-api',
  indicator: getManagementApiResourceIndicator('default'),
  name: 'Logto Management API',
  accessTokenTtl: 3600,
  isDefault: false,
  scopes: [
    {
      tenantId: 'default',
      id: 'scope-all',
      resourceId: 'management-api',
      name: PredefinedScope.All,
      description: 'Default scope for Management API, allows all permissions.',
      createdAt: 0,
    },
    ...managementApiScopeCatalog.map(({ name, description }, index) => ({
      tenantId: 'default',
      id: `scope-${index}`,
      resourceId: 'management-api',
      name,
      description,
      createdAt: 0,
    })),
  ],
};

const customApiScope: ScopeResponse = {
  tenantId: 'default',
  id: 'custom-scope-1',
  resourceId: 'custom-api',
  name: 'read:orders',
  description: 'Read orders',
  createdAt: 0,
  resource: {
    tenantId: 'default',
    id: 'custom-api',
    indicator: 'https://api.example.com',
    name: 'Example API',
    accessTokenTtl: 3600,
    isDefault: false,
  },
};

describe('SourceScopesBox', () => {
  beforeEach(() => {
    resetMockEnv();
    mockUseSWR.mockReset();
    mockUseSWR.mockReturnValue({
      data: [[managementApiResourceResponse], 1],
      error: undefined,
    } as ReturnType<typeof useSWR>);
  });

  it('requests Management API resources only for M2M roles', () => {
    mockEnv({ isDevFeaturesEnabled: true });

    const { rerender } = render(
      <SourceScopesBox roleType={RoleType.User} selectedScopes={[]} onChange={jest.fn()} />
    );

    expect(mockUseSWR).toHaveBeenLastCalledWith(
      expect.stringContaining('excludeManagementApis=true'),
      expect.any(Object)
    );

    rerender(
      <SourceScopesBox
        roleType={RoleType.MachineToMachine}
        selectedScopes={[]}
        onChange={jest.fn()}
      />
    );

    const lastUrl = String(mockUseSWR.mock.calls.at(-1)?.[0] ?? '');
    expect(lastUrl).not.toContain('excludeManagementApis=true');
  });

  it('selects all read-only Management API scopes while keeping existing ones', () => {
    mockEnv({ isDevFeaturesEnabled: true });
    const onChange = jest.fn();

    render(
      <SourceScopesBox
        roleType={RoleType.MachineToMachine}
        selectedScopes={[customApiScope]}
        onChange={onChange}
      />
    );

    fireEvent.click(screen.getByRole('button', { name: /select_all_read_only_scopes/ }));

    expect(onChange).toHaveBeenCalledTimes(1);
    const [nextScopes] = onChange.mock.calls[0] as [ScopeResponse[]];
    expect(nextScopes).toHaveLength(readonlyManagementApiScopes.length + 1);
    expect(nextScopes.slice(0, readonlyManagementApiScopes.length).map(({ name }) => name)).toEqual(
      [...readonlyManagementApiScopes]
    );
    expect(nextScopes.at(-1)?.id).toBe(customApiScope.id);
    expect(nextScopes.some(({ name }) => name === PredefinedScope.All)).toBe(false);
  });

  it('hides read-only shortcut when search narrows to a partial subset', () => {
    mockEnv({ isDevFeaturesEnabled: true });

    render(
      <SourceScopesBox
        roleType={RoleType.MachineToMachine}
        selectedScopes={[]}
        onChange={jest.fn()}
      />
    );

    const searchInput = screen.getByPlaceholderText('admin_console.general.search_placeholder');
    fireEvent.change(searchInput, { target: { value: 'users' } });

    expect(
      screen.getByText(/role_details\.permission\.management_api_read_only_group \(1\)/)
    ).toBeTruthy();
    expect(
      screen.getByText(/role_details\.permission\.management_api_write_group \(3\)/)
    ).toBeTruthy();
    expect(screen.queryByRole('button', { name: /select_all_read_only_scopes/ })).toBeNull();
  });

  it('keeps read-only shortcut visible when search matches resource name or all read scopes', () => {
    mockEnv({ isDevFeaturesEnabled: true });

    render(
      <SourceScopesBox
        roleType={RoleType.MachineToMachine}
        selectedScopes={[]}
        onChange={jest.fn()}
      />
    );

    const searchInput = screen.getByPlaceholderText('admin_console.general.search_placeholder');

    fireEvent.change(searchInput, { target: { value: 'Logto' } });
    expect(screen.getByRole('button', { name: /select_all_read_only_scopes/ })).toBeTruthy();

    fireEvent.change(searchInput, { target: { value: 'read:' } });
    expect(screen.getByRole('button', { name: /select_all_read_only_scopes/ })).toBeTruthy();
  });

  it('shows only all without grouping or shortcut when dev features are off', () => {
    mockEnv({ isDevFeaturesEnabled: false });
    mockUseSWR.mockReturnValue({
      data: [
        [
          {
            ...managementApiResourceResponse,
            scopes: managementApiResourceResponse.scopes.filter(
              ({ name }) => name === PredefinedScope.All
            ),
          },
        ],
        1,
      ],
      error: undefined,
    } as ReturnType<typeof useSWR>);

    render(
      <SourceScopesBox
        roleType={RoleType.MachineToMachine}
        selectedScopes={[]}
        onChange={jest.fn()}
      />
    );

    expect(screen.getByTitle(PredefinedScope.All)).toBeTruthy();
    expect(screen.queryByText(/management_api_read_only_group/)).toBeNull();
    expect(screen.queryByRole('button', { name: /select_all_read_only_scopes/ })).toBeNull();
  });
});

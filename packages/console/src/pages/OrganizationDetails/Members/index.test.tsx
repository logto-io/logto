import { type Organization } from '@logto/schemas';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import type { ReactNode } from 'react';
import { MemoryRouter, Outlet, useLocation, useRoutes } from 'react-router-dom';
import { SWRConfig } from 'swr';

import { type EnvTestUtils } from '@/test-utils/env';

import MachineToMachine from '../MachineToMachine';

import Members from '.';

jest.mock('@/consts/env', () => jest.requireActual<EnvTestUtils>('@/test-utils/env').mockEnvModule);
jest.mock('@/scss/modal.module.scss', () => ({}));
jest.mock('@/ds-components/ConfirmModal', () => ({ __esModule: true, default: () => null }));
jest.mock('@/components/Region', () => ({ defaultRegionName: 'US' }));
jest.mock('@/hooks/use-current-tenant-scopes', () => ({
  __esModule: true,
  default: () => ({ access: { isReadOnly: false } }),
}));
jest.mock('@/hooks/use-theme', () => ({ __esModule: true, default: () => 'light' }));
jest.mock('@/hooks/use-api', () => ({ __esModule: true, default: () => ({ delete: jest.fn() }) }));
jest.mock('@/ds-components/OverlayScrollbar', () => ({
  __esModule: true,
  default: ({ children }: { readonly children: ReactNode }) => <div>{children}</div>,
}));
jest.mock('./AddMembersToOrganization', () => ({ __esModule: true, default: () => null }));
jest.mock('../MachineToMachine/AddAppsToOrganization', () => ({
  __esModule: true,
  default: () => null,
}));
jest.mock('../EditOrganizationRolesModal', () => ({ __esModule: true, default: () => null }));

const organization: Organization = {
  tenantId: 'default',
  id: 'org-1',
  name: 'Acme',
  description: null,
  customData: {},
  isMfaRequired: false,
  isTrustedDeviceAllowed: false,
  branding: {},
  color: {},
  customCss: null,
  createdAt: 0,
};

function LocationDisplay() {
  const { search } = useLocation();
  return <div data-testid="location-search">{search}</div>;
}

function OrgOutletWrapper() {
  return (
    <>
      <LocationDisplay />
      <Outlet context={{ data: organization }} />
    </>
  );
}

function TestRoutes() {
  return useRoutes([
    {
      element: <OrgOutletWrapper />,
      children: [
        { path: '/members', element: <Members /> },
        { path: '/m2m', element: <MachineToMachine /> },
      ],
    },
  ]);
}

const renderOrgTab = (path: '/members' | '/m2m', initialSearch: string) => {
  const fetcher = jest.fn(async () => [[], 0]);

  const result = render(
    <SWRConfig value={{ provider: () => new Map(), fetcher }}>
      <MemoryRouter
        future={{ v7_relativeSplatPath: true, v7_startTransition: true }}
        initialEntries={[`${path}${initialSearch}`]}
      >
        <TestRoutes />
      </MemoryRouter>
    </SWRConfig>
  );

  return { ...result, fetcher };
};

describe('OrganizationDetails URL-synced query state', () => {
  beforeEach(() => {
    jest.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(null);
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  it.each([
    { path: '/members' as const, endpoint: 'api/organizations/org-1/users' },
    { path: '/m2m' as const, endpoint: 'api/organizations/org-1/applications' },
  ])(
    'reads and updates page and keyword in URL search params for $path',
    async ({ path, endpoint }) => {
      const { fetcher } = renderOrgTab(path, '?page=3&keyword=alice');

      await waitFor(() => {
        expect(fetcher).toHaveBeenCalledWith(`${endpoint}?q=alice&page=3&page_size=20`);
      });

      const input = screen.getByRole<HTMLInputElement>('textbox');
      expect(input.value).toBe('alice');

      fireEvent.change(input, { target: { value: 'bob' } });
      fireEvent.click(screen.getByRole('button', { name: 'admin_console.general.search' }));

      await waitFor(() => {
        expect(screen.getByTestId('location-search').textContent).toBe('?page=1&keyword=bob');
        expect(fetcher).toHaveBeenCalledWith(`${endpoint}?q=bob&page=1&page_size=20`);
      });

      fireEvent.click(screen.getByRole('button', { name: 'admin_console.general.clear_result' }));

      await waitFor(() => {
        expect(screen.getByTestId('location-search').textContent).toBe('?page=1&keyword=');
        expect(fetcher).toHaveBeenCalledWith(`${endpoint}?q=&page=1&page_size=20`);
      });
    }
  );
});

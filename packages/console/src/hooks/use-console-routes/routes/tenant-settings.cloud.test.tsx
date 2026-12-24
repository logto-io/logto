import { render, screen } from '@testing-library/react';
import { MemoryRouter, Outlet, useLocation, useRoutes } from 'react-router-dom';

import { useTenantSettings } from './tenant-settings';

const mockScopes = jest.fn();

jest.mock('react-safe-lazy', () => ({ safeLazy: () => jest.fn() }));
jest.mock('@/consts/env', () => ({ isCloud: true }));
jest.mock('@/components/Region', () => ({ defaultRegionName: 'US' }));
jest.mock('@/hooks/use-current-tenant-scopes', () =>
  jest.fn().mockImplementation(() => mockScopes())
);
jest.mock('@/pages/NotFound', () => jest.fn());
jest.mock('@/pages/OssTenantSettings', () => jest.fn());
jest.mock('@/pages/TenantSettings', () => () => <Outlet />);

function CloudSettings() {
  const { pathname } = useLocation();
  const settings = useRoutes([useTenantSettings()]);

  return (
    <>
      <span>{pathname}</span>
      {settings}
    </>
  );
}

it.each([
  { canManageTenant: true, tab: 'settings' },
  { canManageTenant: false, tab: 'members' },
])('waits for permissions before redirecting to $tab', ({ canManageTenant, tab }) => {
  mockScopes.mockReturnValue({ isLoading: true, access: { canManageTenant: false } });
  const { rerender } = render(<CloudSettings />, {
    wrapper: ({ children }) => (
      <MemoryRouter initialEntries={['/tenant-settings']} useTransitions={false}>
        {children}
      </MemoryRouter>
    ),
  });
  expect(screen.getByText('/tenant-settings')).not.toBeNull();
  expect(screen.getByRole('status')).not.toBeNull();

  mockScopes.mockReturnValue({
    isLoading: false,
    scopes: canManageTenant ? ['manage:tenant'] : ['read:member'],
    access: { canManageTenant },
  });
  rerender(<CloudSettings />);
  expect(screen.getByText('/tenant-settings/' + tab)).not.toBeNull();
});

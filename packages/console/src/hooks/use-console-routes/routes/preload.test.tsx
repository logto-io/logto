import { renderHook, waitFor } from '@testing-library/react';

import { getOrganizationTemplateRoutes } from './organization-template';
import { useTenantSettings } from './tenant-settings';

const mockLoad = jest.fn();
const mockScopes = jest.fn();

jest.mock('react-safe-lazy', () => ({ safeLazy: jest.fn() }));
jest.mock('@/consts/env', () => ({ isCloud: true }));
jest.mock('@/components/Region', () => ({ defaultRegionName: 'US' }));
jest.mock('@/components/PageSkeleton', () => ({ TablePageSkeleton: jest.fn() }));
jest.mock('@/hooks/use-current-tenant-scopes', () =>
  jest.fn().mockImplementation(() => mockScopes())
);
jest.mock('@/pages/NotFound', () => jest.fn());
jest.mock('@/pages/OssTenantSettings', () => jest.fn());
jest.mock('@/pages/TenantSettings', () => jest.fn());
jest.mock('@/pages/TenantSettings/TenantBasicSettings', () => mockLoad('settings'));
jest.mock('@/pages/TenantSettings/TenantMembers', () => mockLoad('tenant members'));
jest.mock('@/pages/TenantSettings/TenantMembers/Members', () => mockLoad('members'));
jest.mock('@/pages/TenantSettings/TenantMembers/Invitations', () => mockLoad('invitations'));
jest.mock('@/pages/OrganizationTemplate/OrganizationPermissions', () => mockLoad('permissions'));
jest.mock('@/pages/OrganizationTemplate', () => mockLoad('template'));
jest.mock('@/pages/OrganizationTemplate/OrganizationRoles', () => mockLoad('roles'));

beforeEach(() => {
  mockLoad.mockClear();
});

it('only warms the roles tab when the organization template can show it', async () => {
  getOrganizationTemplateRoutes(true)[0]?.preload?.();
  await waitFor(() => {
    expect(mockLoad.mock.calls).toEqual([['template']]);
  });

  getOrganizationTemplateRoutes(false)[0]?.preload?.();
  await waitFor(() => {
    expect(mockLoad.mock.calls).toEqual([['template'], ['roles']]);
  });
});

it('waits for Cloud scopes and warms only the default tenant settings panels', async () => {
  mockScopes.mockReturnValue({ access: { canManageTenant: false } });
  const { result, rerender } = renderHook(useTenantSettings);
  expect(result.current.preload).toBeUndefined();

  mockScopes.mockReturnValue({ scopes: [], access: { canManageTenant: false } });
  rerender();
  result.current.preload?.();
  await waitFor(() => {
    expect(mockLoad.mock.calls).toEqual([['tenant members'], ['members']]);
  });

  mockScopes.mockReturnValue({ scopes: ['manage:tenant'], access: { canManageTenant: true } });
  rerender();
  result.current.preload?.();
  await waitFor(() => {
    expect(mockLoad.mock.calls).toEqual([['tenant members'], ['members'], ['settings']]);
  });
});

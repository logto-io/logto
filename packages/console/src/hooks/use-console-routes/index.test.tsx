import { render, renderHook, screen } from '@testing-library/react';
import { Suspense, type lazy } from 'react';
import { MemoryRouter, useRoutes } from 'react-router-dom';

import { useSidebarMenuItems } from '@/containers/ConsoleContent/Sidebar/hook';
import { getPath } from '@/containers/ConsoleContent/Sidebar/utils';
import type { EnvTestUtils } from '@/test-utils/env';

import { useConsoleRoutes } from '.';

// Keep the real Suspense boundaries without importing each page's data and form dependencies.
jest.mock('react-safe-lazy', () => ({
  safeLazy: () =>
    jest.requireActual<{ lazy: typeof lazy }>('react').lazy(async () => ({
      default: () => <div>Loaded content</div>,
    })),
}));
jest.mock('@/consts/env', () => jest.requireActual<EnvTestUtils>('@/test-utils/env').mockEnvModule);
jest.mock('@/scss/page-layout.module.scss', () => ({}));
jest.mock('@/utils/subscription', () => ({ isPaidPlan: () => false }));
jest.mock('@/components/Region', () => ({ defaultRegionName: 'US' }));
jest.mock('@/components/FeatureTag', () => ({ CombinedAddOnAndFeatureTag: () => null }));
jest.mock('@/components/LearnMore', () => jest.fn());
jest.mock('@/components/PageMeta', () => jest.fn());
jest.mock('@/hooks/use-is-actions-enabled', () => jest.fn(() => true));
jest.mock('@/hooks/use-current-tenant-scopes', () => jest.fn(() => ({ access: {} })));
jest.mock('@/pages/NotFound', () => jest.fn());
jest.mock('@/pages/TenantSettings', () => jest.fn());
jest.mock('@/pages/OssTenantSettings/use-should-show-settings-tab', () => jest.fn(() => true));

function ConsoleRoutes() {
  return useRoutes(useConsoleRoutes());
}

it('has a preload callback for every visible sidebar destination', () => {
  const { result } = renderHook(() => ({
    routes: useConsoleRoutes(),
    sections: useSidebarMenuItems().sections,
  }));

  for (const { items } of result.current.sections) {
    for (const { title, path = getPath(title), isHidden, externalLink, modal } of items) {
      if (!isHidden && !externalLink && !modal) {
        const route = result.current.routes.find((item) => item.path === path);
        expect(route?.preload).toEqual(expect.any(Function));
      }
    }
  }
});

it.each([
  ['users', 'users'],
  ['audit-logs', 'logs'],
  ['api-resources', 'api_resources'],
  ['applications', 'applications'],
  ['organizations', 'organizations'],
  ['roles', 'roles'],
  ['webhooks', 'webhooks'],
  ['enterprise-sso', 'enterprise_sso'],
  ['organization-template/organization-roles', 'organization_template'],
  ['connectors/passwordless', 'connectors'],
  ['get-started', 'get_started'],
  ['dashboard', 'dashboard'],
  ['customize-jwt', 'jwt_claims'],
  ['actions', 'actions'],
  ['sign-in-experience/branding', 'sign_in_exp'],
  ['mfa', 'mfa'],
  ['security/password-policy', 'security'],
  ['tenant-settings/license', 'tenants'],
])('shows the %s heading while its content loads', async (path, key) => {
  render(
    <MemoryRouter initialEntries={[`/${path}`]} useTransitions={false}>
      <Suspense fallback={<div>Loading page</div>}>
        <ConsoleRoutes />
      </Suspense>
    </MemoryRouter>
  );

  expect(screen.queryByText('Loading page')).toBeNull();
  expect(screen.getByText(`admin_console.${key}.title`)).not.toBeNull();
  expect(screen.getByRole('status', { name: 'admin_console.general.loading' })).not.toBeNull();

  expect(await screen.findByText('Loaded content')).not.toBeNull();
  expect(screen.queryByRole('status')).toBeNull();
});

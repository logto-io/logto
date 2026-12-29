import { ReservedPlanId, TenantRole, TenantTag } from '@logto/schemas';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { type ReactNode, useContext, useEffect } from 'react';
import ReactModal from 'react-modal';
import { Link, MemoryRouter } from 'react-router-dom';

import { type TenantResponse } from '@/cloud/types/router';
import { defaultTenantResponse } from '@/consts';
import AppConfirmModalProvider from '@/contexts/AppConfirmModalProvider';
import TenantsProvider, { TenantsContext } from '@/contexts/TenantsProvider';
import { type EnvTestUtils, mockEnv } from '@/test-utils/env';

import LinkedTenantField from '.';

const mockPut = jest.fn();
const mockDelete = jest.fn();
const mockCanManage = jest.fn(() => true);

jest.mock('@withtyped/client', () => ({ ResponseError: jest.fn() }), { virtual: true });
jest.mock('@/consts/env', () => jest.requireActual<EnvTestUtils>('@/test-utils/env').mockEnvModule);
jest.mock('@/components/Region', () => ({ defaultRegionName: 'EU', RegionFlag: () => null }));
jest.mock('@/scss/modal.module.scss', () => ({}));
jest.mock('@/ds-components/OverlayScrollbar', () => ({
  __esModule: true,
  default: ({ children }: { readonly children: ReactNode }) => <div>{children}</div>,
}));
jest.mock('@/cloud/hooks/use-cloud-api', () => ({
  useAuthedCloudApi: () => ({ put: mockPut, delete: mockDelete }),
}));
jest.mock('@/hooks/use-current-tenant-scopes', () => ({
  __esModule: true,
  default: () => ({ access: { canManageTenant: mockCanManage() } }),
}));
jest.mock('@/hooks/use-available-regions', () => ({
  __esModule: true,
  default: () => ({ getRegionByName: (name: string) => ({ isPrivate: name === 'private' }) }),
}));

const pro = {
  ...defaultTenantResponse,
  id: 'pro',
  name: 'Store',
  tag: TenantTag.Production,
  subscription: { ...defaultTenantResponse.subscription, planId: ReservedPlanId.Pro202411 },
};
const dev = {
  ...defaultTenantResponse,
  id: 'dev',
  name: 'Sandbox',
  regionName: 'JP',
  roles: [{ id: 'admin', name: TenantRole.Admin }],
};

function Settings({ tenants }: { readonly tenants: TenantResponse[] }) {
  const { resetTenants } = useContext(TenantsContext);
  useEffect(() => {
    resetTenants(tenants);
  }, [resetTenants, tenants]);
  return (
    <>
      <Link to="/dev">Open development</Link>
      <Link to="/pro">Open production</Link>
      <AppConfirmModalProvider>
        <LinkedTenantField />
      </AppConfirmModalProvider>
    </>
  );
}

const renderSettings = (tenants: TenantResponse[]) => {
  const { container } = render(
    <MemoryRouter initialEntries={[`/${tenants[0]?.id}`]}>
      <TenantsProvider>
        <Settings tenants={tenants} />
      </TenantsProvider>
    </MemoryRouter>
  );
  ReactModal.setAppElement(container);
};

beforeEach(() => {
  mockEnv({ isCloud: true });
  mockCanManage.mockReturnValue(true);
});

it('links an eligible cross-region tenant and lets its admin unlink from the other side', async () => {
  Reflect.set(Element.prototype, 'scrollIntoView', jest.fn());
  renderSettings([
    pro,
    dev,
    { ...dev, id: 'unknown', roles: undefined },
    { ...dev, id: 'viewer', roles: [{ id: 'viewer', name: TenantRole.Viewer }] },
    { ...dev, id: 'private', regionName: 'private' },
    { ...dev, id: 'taken', linkedTenant: { id: 'other', regionName: 'EU' } },
    { ...dev, id: 'production', tag: TenantTag.Production },
  ]);
  const link = 'admin_console.tenants.linked_tenant.link';
  const unlink = 'admin_console.tenants.linked_tenant.unlink';
  const learnMore = { name: 'admin_console.general.learn_more' };
  const retentionUrl =
    'https://docs.logto.io/logto-cloud/dev-tenant-data-retention#companion-development-tenant';
  expect(screen.getByRole('link', learnMore).getAttribute('href')).toBe(retentionUrl);
  fireEvent.click(screen.getByText('admin_console.tenants.linked_tenant.placeholder'));
  expect(screen.getByRole('menuitem').textContent).toContain('JP');
  expect(screen.getByRole('menuitem').textContent).toContain('admin_console.tenants.full_env_tag.');
  fireEvent.change(screen.getByRole('searchbox'), { target: { value: 'Store' } });
  expect(screen.queryByRole('menuitem')).toBeNull();
  fireEvent.change(screen.getByRole('searchbox'), { target: { value: 'Sand' } });
  fireEvent.click(screen.getByRole('menuitem'));
  expect(screen.getByText('Sandbox (JP)')).toBeTruthy();
  expect(mockPut).not.toHaveBeenCalled();
  mockPut.mockResolvedValueOnce({ devTenantId: dev.id });
  fireEvent.click(screen.getByRole('button', { name: link }));
  expect(await screen.findByText(dev.name)).toBeTruthy();
  expect(mockPut).toHaveBeenCalledWith('/api/tenants/:tenantId/linked-tenant', {
    params: { tenantId: pro.id },
    body: { devTenantId: dev.id },
  });

  fireEvent.click(screen.getByText('Open development'));
  expect(screen.getByText(pro.name)).toBeTruthy();
  expect(screen.getByText('admin_console.tenants.linked_tenant.dev_description')).toBeTruthy();
  fireEvent.click(screen.getByRole('button', { name: unlink }));
  expect(
    await screen.findByText('admin_console.tenants.linked_tenant.unlink_warning')
  ).toBeTruthy();
  expect(mockDelete).not.toHaveBeenCalled();
  fireEvent.click(screen.getByRole('button', { name: unlink }));
  await waitFor(() => {
    expect(screen.queryByText(pro.name)).toBeNull();
  });
  expect(screen.getByText('admin_console.tenants.linked_tenant.not_linked')).toBeTruthy();
  expect(
    screen.getByText('admin_console.tenants.linked_tenant.unlinked_dev_description')
  ).toBeTruthy();
  expect(screen.getByRole('link', learnMore).getAttribute('href')).toBe(retentionUrl);
  expect(screen.queryByRole('button')).toBeNull();
  expect(mockDelete).toHaveBeenCalledWith('/api/tenants/:tenantId/linked-tenant', {
    params: { tenantId: dev.id },
  });
  fireEvent.click(screen.getByText('Open production'));
  expect(screen.getByRole('button', { name: link })).toBeTruthy();
});

it.each([
  { planId: ReservedPlanId.Free, candidate: dev, reason: 'free_description' },
  {
    planId: ReservedPlanId.Pro202411,
    candidate: { ...dev, roles: undefined },
    reason: 'no_tenants',
  },
])('disables linking on $planId and explains $reason', ({ planId, candidate, reason }) => {
  renderSettings([{ ...pro, subscription: { ...pro.subscription, planId } }, candidate]);
  const select = screen.getByRole('button', {
    name: 'admin_console.tenants.linked_tenant.placeholder',
  });
  expect(select.getAttribute('aria-disabled')).toBe('true');
  expect(
    screen
      .getByRole('button', { name: 'admin_console.tenants.linked_tenant.link' })
      .hasAttribute('disabled')
  ).toBe(true);
  expect(screen.getByText(`admin_console.tenants.linked_tenant.${reason}`)).toBeTruthy();
  expect(Boolean(screen.queryByText('pro'))).toBe(planId === ReservedPlanId.Free);
});

it('shows only the linked tenant ID when the name is absent and hides actions for non-admins', () => {
  mockCanManage.mockReturnValue(false);
  renderSettings([{ ...dev, linkedTenant: { id: 'other-tenant', regionName: 'EU' } }]);
  expect(screen.getByText('other-tenant')).toBeTruthy();
  expect(screen.queryByRole('button')).toBeNull();
});

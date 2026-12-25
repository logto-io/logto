import { runInThisContext } from 'node:vm';

import { act, fireEvent, render, screen } from '@testing-library/react';
import type { lazy } from 'react';
import ReactModal from 'react-modal';
import { createMemoryRouter, Link, Outlet, RouterProvider } from 'react-router-dom';

import { lazyPanel } from '@/components/LazyComponent';
import { type EnvTestUtils } from '@/test-utils/env';

import UnsavedChangesAlertModal from '.';

const mockIsReadOnly = jest.fn(() => false);

jest.mock('react-safe-lazy', () => ({
  safeLazy: jest.requireActual<{ lazy: typeof lazy }>('react').lazy,
}));
jest.mock('@/consts/env', () => jest.requireActual<EnvTestUtils>('@/test-utils/env').mockEnvModule);
jest.mock('@/components/Region', () => ({ defaultRegionName: 'US' }));
jest.mock('@/scss/modal.module.scss', () => ({}));
jest.mock('@/components/FeatureTag', () => ({ CombinedAddOnAndFeatureTag: () => null }));
jest.mock('@/hooks/use-current-tenant-scopes', () => ({
  __esModule: true,
  default: () => ({ access: { isReadOnly: mockIsReadOnly() } }),
}));

const detailsPath = '/details';
const otherPath = '/other';

const leaveDetailsPage = async (hasUnsavedChanges: boolean) => {
  const router = createMemoryRouter(
    [
      {
        path: detailsPath,
        element: <UnsavedChangesAlertModal hasUnsavedChanges={hasUnsavedChanges} />,
      },
      { path: otherPath, element: <div>Other page</div> },
    ],
    { initialEntries: [detailsPath] }
  );
  const { container } = render(<RouterProvider router={router} />);
  ReactModal.setAppElement(container);
  await act(async () => router.navigate(otherPath));

  return router;
};

describe('UnsavedChangesAlertModal', () => {
  const originalRequest = globalThis.Request;

  beforeAll(() => {
    // JSDOM does not expose Request; use Node's native implementation for the real data router.
    Reflect.set(globalThis, 'Request', runInThisContext('Request'));
  });

  afterAll(() => {
    Reflect.set(globalThis, 'Request', originalRequest);
  });

  it('asks before leaving with unsaved changes', async () => {
    mockIsReadOnly.mockReturnValue(false);
    const router = await leaveDetailsPage(true);

    expect(await screen.findByRole('dialog')).toBeTruthy();
    expect(router.state.location.pathname).toBe(detailsPath);
  });

  it('lets users switch tabs again while the confirmed destination is loading', async () => {
    mockIsReadOnly.mockReturnValue(false);
    // eslint-disable-next-line no-use-extend-native/no-use-extend-native -- The test runtime supports deferred promises.
    const pending = Promise.withResolvers<void>();
    const Settings = lazyPanel(async () => ({
      default: () => (
        <>
          <div>Settings panel</div>
          <UnsavedChangesAlertModal hasUnsavedChanges />
        </>
      ),
    }));
    const Roles = lazyPanel(async () => {
      await pending.promise;
      return { default: () => <div>Roles panel</div> };
    });
    const router = createMemoryRouter([
      {
        element: (
          <>
            <Link to="/roles">Roles</Link>
            <Link to="/logs">Logs</Link>
            <Outlet />
          </>
        ),
        children: [
          { index: true, element: <Settings /> },
          { path: 'roles', element: <Roles /> },
          { path: 'logs', element: <div>Logs panel</div> },
        ],
      },
    ]);
    // The blocker registers in effects that can run after the panel's text appears. Load the panel
    // inside `act` to flush them; a later `act` does not flush effects that are already scheduled.
    const { container } = await act(async () =>
      render(<RouterProvider router={router} useTransitions={false} />)
    );
    ReactModal.setAppElement(container);

    expect(screen.getByText('Settings panel')).toBeTruthy();
    fireEvent.click(screen.getByRole('link', { name: 'Roles' }));
    fireEvent.click(
      await screen.findByRole('button', { name: 'admin_console.general.leave_page' })
    );
    expect(await screen.findByRole('status')).toBeTruthy();
    fireEvent.click(screen.getByRole('link', { name: 'Logs' }));
    expect(router.state.location.pathname).toBe('/logs');

    await act(async () => {
      pending.resolve();
    });
    expect(screen.getByText('Logs panel')).toBeTruthy();
  });

  it('leaves without asking when nothing changed', async () => {
    mockIsReadOnly.mockReturnValue(false);
    const router = await leaveDetailsPage(false);

    expect(await screen.findByText('Other page')).toBeTruthy();
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(router.state.location.pathname).toBe(otherPath);
  });

  it('lets a read-only member leave without asking', async () => {
    mockIsReadOnly.mockReturnValue(true);
    const router = await leaveDetailsPage(true);

    expect(await screen.findByText('Other page')).toBeTruthy();
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(router.state.location.pathname).toBe(otherPath);
  });
});

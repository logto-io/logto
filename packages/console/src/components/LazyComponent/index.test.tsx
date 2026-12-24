import { fireEvent, render, screen } from '@testing-library/react';
import { type lazy, Suspense } from 'react';
import { Link, MemoryRouter, Outlet, Route, Routes, useOutletContext } from 'react-router-dom';
import { safeLazy } from 'react-safe-lazy';

import { createLazyComponent, lazyPanel } from '.';

jest.mock('react-safe-lazy', () => ({
  safeLazy: jest.fn(jest.requireActual<{ lazy: typeof lazy }>('react').lazy),
}));

it('uses the supplied fallback and forwards component props', async () => {
  const lazyMessage = createLazyComponent(<span>Loading message</span>);
  const Message = lazyMessage(async () => ({
    default: ({ text }: { readonly text: string }) => <div>{text}</div>,
  }));

  render(<Message text="Ready" />);
  expect(screen.getByText('Loading message')).not.toBeNull();
  expect(await screen.findByText('Ready')).not.toBeNull();
});

it('shares an in-flight preload with navigation without rendering early', async () => {
  const Page = jest.fn(() => <div>Page content</div>);
  // eslint-disable-next-line no-use-extend-native/no-use-extend-native -- The test runtime supports deferred promises.
  const { promise, resolve } = Promise.withResolvers<{ default: typeof Page }>();
  const load = jest.fn(async () => promise);
  const LazyPage = createLazyComponent(<div>Loading</div>)(load);

  LazyPage.preload();
  LazyPage.preload();
  expect(load).toHaveBeenCalledTimes(1);
  expect(Page).not.toHaveBeenCalled();

  render(<LazyPage />);
  expect(screen.getByText('Loading')).not.toBeNull();
  resolve({ default: Page });
  expect(await screen.findByText('Page content')).not.toBeNull();
  expect(load).toHaveBeenCalledTimes(1);
});

it('preserves the import identity and passes a preload failure to safeLazy on navigation', async () => {
  const error = new Error('Stylesheet failed');
  const load = jest.fn(async () => ({ default: () => null })).mockRejectedValueOnce(error);
  const LazyPage = createLazyComponent(null)(load);
  const navigate = jest.mocked(safeLazy).mock.lastCall?.[0];

  LazyPage.preload();
  await Promise.resolve();

  expect(navigate?.toString()).toBe(load.toString());
  await expect(navigate?.()).rejects.toBe(error);
  expect(load).toHaveBeenCalledTimes(1);
});

function Roles() {
  const { name } = useOutletContext<{ name: string }>();

  return <div>Roles for {name}</div>;
}

it('keeps the parent visible while switching tabs and forwards the outlet context', async () => {
  const LazyRoles = lazyPanel(async () => ({ default: Roles }));

  render(
    <MemoryRouter useTransitions={false}>
      <Suspense fallback={<div>Loading page</div>}>
        <Routes>
          <Route
            element={
              <>
                <h1>User details</h1>
                <Link to="/roles">Roles</Link>
                <Outlet context={{ name: 'Alex' }} />
              </>
            }
          >
            <Route index element={<div>Settings</div>} />
            <Route path="roles" element={<LazyRoles />} />
          </Route>
        </Routes>
      </Suspense>
    </MemoryRouter>
  );

  const link = screen.getByRole('link', { name: 'Roles' });
  fireEvent.click(link);

  expect(screen.getByRole('heading', { name: 'User details' })).not.toBeNull();
  expect(screen.getByRole('link', { name: 'Roles' })).toBe(link);
  expect(screen.getByRole('status')).not.toBeNull();
  expect(screen.queryByText('Loading page')).toBeNull();

  expect(await screen.findByText('Roles for Alex')).not.toBeNull();
  expect(screen.queryByRole('status')).toBeNull();
});

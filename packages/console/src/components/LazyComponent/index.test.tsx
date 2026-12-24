import { fireEvent, render, screen } from '@testing-library/react';
import { type lazy, Suspense } from 'react';
import { Link, MemoryRouter, Outlet, Route, Routes, useOutletContext } from 'react-router-dom';

import { createLazyComponent, lazyPanel } from '.';

jest.mock('react-safe-lazy', () => ({
  safeLazy: jest.requireActual<{ lazy: typeof lazy }>('react').lazy,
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

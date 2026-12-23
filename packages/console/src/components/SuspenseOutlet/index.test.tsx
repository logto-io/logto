import { fireEvent, render, screen } from '@testing-library/react';
import { lazy, Suspense } from 'react';
import { Link, MemoryRouter, Route, Routes, useOutletContext } from 'react-router-dom';

import SuspenseOutlet from '.';

function Roles() {
  const { name } = useOutletContext<{ name: string }>();

  return <div>Roles for {name}</div>;
}

it('keeps the parent visible while switching tabs and forwards the outlet context', async () => {
  const LazyRoles = lazy(async () => ({ default: Roles }));

  render(
    <MemoryRouter useTransitions={false}>
      <Suspense fallback={<div>Loading page</div>}>
        <Routes>
          <Route
            element={
              <>
                <h1>User details</h1>
                <Link to="/roles">Roles</Link>
                <SuspenseOutlet context={{ name: 'Alex' }} />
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

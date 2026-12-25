import { fireEvent, render, screen } from '@testing-library/react';
import { Link, MemoryRouter } from 'react-router-dom';

import { usePlausiblePageview } from './use-plausible-pageview';

function Page() {
  usePlausiblePageview([{ path: 'users/:id' }], ':tenantId');

  return <Link to="/tenant/users/second">Next user</Link>;
}

afterEach(() => {
  Reflect.deleteProperty(window, 'plausible');
});

it('tracks navigation within one route pattern but skips changes to the route array alone', () => {
  const plausible = jest.fn();
  // eslint-disable-next-line @silverhand/fp/no-mutation -- Install the analytics stub in this test's window.
  window.plausible = plausible;
  const { rerender } = render(<Page />, {
    wrapper: ({ children }) => (
      <MemoryRouter initialEntries={['/tenant/users/first']} useTransitions={false}>
        {children}
      </MemoryRouter>
    ),
  });

  rerender(<Page />);
  expect(plausible).toHaveBeenCalledTimes(1);

  fireEvent.click(screen.getByRole('link'));
  expect(plausible).toHaveBeenCalledTimes(2);
});

import { fireEvent, render } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';

import ErrorPage from '.';

describe('ErrorPage Page', () => {
  it('render properly', () => {
    const { queryByText } = render(
      <MemoryRouter>
        <ErrorPage title="description.not_found" message="error.invalid_email" />
      </MemoryRouter>
    );
    expect(queryByText('description.not_found')).not.toBeNull();
    expect(queryByText('error.invalid_email')).not.toBeNull();
  });

  it('renders and invokes primary and secondary actions', () => {
    const onPrimary = jest.fn();
    const onSecondary = jest.fn();

    const { getByText } = render(
      <MemoryRouter>
        <ErrorPage
          title="error.organization_access_denied"
          message="error.organization_membership_required"
          primaryAction={{ title: 'action.back', onClick: onPrimary }}
          secondaryAction={{ title: 'action.use_another_account', onClick: onSecondary }}
        />
      </MemoryRouter>
    );

    fireEvent.click(getByText('action.back'));
    fireEvent.click(getByText('action.use_another_account'));

    expect(onPrimary).toHaveBeenCalledTimes(1);
    expect(onSecondary).toHaveBeenCalledTimes(1);
  });
});

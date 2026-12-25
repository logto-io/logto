import { fireEvent, render, waitFor } from '@testing-library/react';

import SetPassword from '.';

describe('<SetPassword />', () => {
  it('clears each password field from its named clear button', () => {
    const { container, getAllByRole } = render(<SetPassword onSubmit={jest.fn()} />);
    const passwordInput = container.querySelector<HTMLInputElement>('input[name="newPassword"]');
    const confirmPasswordInput = container.querySelector<HTMLInputElement>(
      'input[name="confirmPassword"]'
    );
    const [clearPassword, clearConfirmPassword] = getAllByRole('button', { name: 'action.clear' });

    fireEvent.change(passwordInput!, { target: { value: '1234asdf' } });
    fireEvent.change(confirmPasswordInput!, { target: { value: '1234asdf' } });

    fireEvent.click(clearPassword!);
    expect(passwordInput?.value).toBe('');
    expect(confirmPasswordInput?.value).toBe('1234asdf');

    fireEvent.click(clearConfirmPassword!);
    expect(confirmPasswordInput?.value).toBe('');
  });

  it('validates required and mismatched passwords before submitting', async () => {
    const onSubmit = jest.fn().mockResolvedValue(undefined);
    const { container, getByText } = render(<SetPassword onSubmit={onSubmit} />);
    const passwordInput = container.querySelector<HTMLInputElement>('input[name="newPassword"]');
    const confirmPasswordInput = container.querySelector<HTMLInputElement>(
      'input[name="confirmPassword"]'
    );
    const submitButton = getByText('action.save_password');

    fireEvent.click(submitButton);
    await waitFor(() => {
      expect(getByText('error.password_required')).toBeTruthy();
    });
    expect(onSubmit).not.toHaveBeenCalled();

    fireEvent.change(passwordInput!, { target: { value: 'password123' } });
    fireEvent.change(confirmPasswordInput!, { target: { value: 'different123' } });
    fireEvent.click(submitButton);

    await waitFor(() => {
      expect(getByText('error.passwords_do_not_match')).toBeTruthy();
    });
    expect(onSubmit).not.toHaveBeenCalled();

    fireEvent.change(confirmPasswordInput!, { target: { value: 'password123' } });
    fireEvent.click(submitButton);

    await waitFor(() => {
      expect(onSubmit).toHaveBeenCalledWith('password123');
    });
  });
});

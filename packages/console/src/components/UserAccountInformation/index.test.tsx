import { fireEvent, render, screen } from '@testing-library/react';
import ReactModal from 'react-modal';

import Toast from '@/ds-components/Toast';

import UserAccountInformation from '.';

jest.mock('@/scss/modal.module.scss', () => ({}));
jest.mock('@/components/FeatureTag', () => ({ CombinedAddOnAndFeatureTag: () => null }));
jest.mock('@/hooks/use-tenant-pathname', () => jest.fn());

it('reports a denied copy and only confirms success after retrying the account details', async () => {
  const writeText = jest
    .fn<Promise<void>, [string]>()
    .mockRejectedValueOnce(new DOMException('Write permission denied.', 'NotAllowedError'))
    .mockResolvedValue(undefined);
  // eslint-disable-next-line @silverhand/fp/no-mutating-methods -- JSDOM does not implement the Clipboard API.
  Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText } });
  ReactModal.setAppElement(document.createElement('div'));
  render(
    <>
      <Toast />
      <UserAccountInformation
        user={{ username: 'alex', primaryEmail: 'alex@example.com', primaryPhone: null }}
        password="test-password"
        passwordLabel="New password:"
        title="user_details.reset_password.reset_complete"
        onClose={jest.fn()}
      />
    </>
  );

  const copy = screen.getByRole('button', { name: 'admin_console.general.copy' });
  fireEvent.click(copy);
  expect(await screen.findByText('admin_console.general.copy_failed')).not.toBeNull();
  expect(screen.queryByText('admin_console.general.copied')).toBeNull();

  fireEvent.click(copy);
  expect(await screen.findByText('admin_console.general.copied')).not.toBeNull();
  expect(screen.queryByText('admin_console.general.copy_failed')).toBeNull();
  expect(writeText).toHaveBeenLastCalledWith(
    'admin_console.user_details.created_email alex@example.com\n' +
      'admin_console.user_details.created_username alex\nNew password: test-password'
  );
});

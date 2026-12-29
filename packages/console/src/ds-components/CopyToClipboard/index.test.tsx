import { fireEvent, render, screen } from '@testing-library/react';

import Toast from '../Toast';

import CopyToClipboard from '.';

jest.mock('@/scss/modal.module.scss', () => ({}));

it.each(['Enter', ' '])(
  'preserves native button activation for %p without activating the row',
  (key) => {
    const activateRow = jest.fn();
    render(
      <div
        role="button"
        tabIndex={0}
        onKeyDown={activateRow}
        onKeyUp={activateRow}
        onClick={activateRow}
      >
        <CopyToClipboard value="app-id" />
      </div>
    );
    const copy = screen.getByRole('button', { name: 'admin_console.general.copy' });

    // JSDOM does not synthesize native clicks, so check that neither event is canceled.
    expect(fireEvent.keyDown(copy, { key })).toBe(true);
    expect(fireEvent.keyUp(copy, { key })).toBe(true);
    expect(activateRow).not.toHaveBeenCalled();
  }
);

it('offers manual copying after a denied write and lets users retry without revealing the secret', async () => {
  const secret = 'test-secret';
  const writeText = jest
    .fn<Promise<void>, [string]>()
    .mockRejectedValueOnce(new DOMException('Write permission denied.', 'NotAllowedError'))
    .mockResolvedValue(undefined);
  // eslint-disable-next-line @silverhand/fp/no-mutating-methods -- JSDOM does not implement the Clipboard API.
  Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText } });
  render(
    <>
      <Toast />
      <CopyToClipboard hasVisibilityToggle value={secret} />
    </>
  );
  const copy = screen.getByRole('button', { name: 'admin_console.general.copy' });
  fireEvent.focus(copy);
  fireEvent.click(copy);

  expect(await screen.findByText('admin_console.general.copy_failed')).not.toBeNull();
  expect(screen.getByText('admin_console.general.copy')).not.toBeNull();
  expect(screen.queryByText(secret)).toBeNull();

  fireEvent.click(copy);
  expect(await screen.findByText('admin_console.general.copied')).not.toBeNull();
  expect(writeText).toHaveBeenNthCalledWith(2, secret);
  expect(screen.queryByText('admin_console.general.copy_failed')).toBeNull();
  expect(screen.queryByText(secret)).toBeNull();
});

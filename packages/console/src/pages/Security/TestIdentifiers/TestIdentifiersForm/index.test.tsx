import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import type * as React from 'react';

import useApi from '@/hooks/use-api';

import TestIdentifiersForm from '.';

const mockPut = jest.fn((_url: string, { json }: { json: unknown }) => ({
  json: async () => json,
}));

jest.mock('@/hooks/use-api', () => ({ __esModule: true, default: jest.fn() }));

jest.mock('@/consts/env', () => ({ isCloud: false }));

jest.mock('@/hooks/use-tenant-pathname', () => ({ __esModule: true, default: jest.fn() }));

jest.mock('@/utils/form', () => ({
  trySubmitSafe: (callback: unknown) => callback,
}));

jest.mock('@/components/DetailsForm', () => ({
  __esModule: true,
  default: ({
    children,
    onSubmit,
  }: {
    readonly children: React.ReactNode;
    readonly onSubmit: () => Promise<void>;
  }) => (
    <form>
      {children}
      <button type="button" onClick={onSubmit}>
        save
      </button>
    </form>
  ),
}));

jest.mock('@/components/UnsavedChangesAlertModal', () => ({
  __esModule: true,
  default: () => null,
}));

jest.mock('@/components/FormCard', () => ({
  __esModule: true,
  default: ({ children }: { readonly children: React.ReactNode }) => <section>{children}</section>,
}));

jest.mock('@/ds-components/FormField', () => ({
  __esModule: true,
  default: ({ children }: { readonly children: React.ReactNode }) => <div>{children}</div>,
}));

jest.mock('@/ds-components/DatePicker', () => ({ __esModule: true, default: () => null }));

const fillRow = (identifier: string, code: string) => {
  const [identifierInput, codeInput] = screen.getAllByRole('textbox').slice(-2);

  if (!identifierInput || !codeInput) {
    throw new Error('Test identifier inputs not found.');
  }

  fireEvent.change(identifierInput, { target: { value: identifier } });
  fireEvent.change(codeInput, { target: { value: code } });
};

describe('TestIdentifiersForm', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    // @ts-expect-error Only `put` is required in these tests.
    jest.mocked(useApi).mockReturnValue({ put: mockPut });
  });

  it('adds a test identifier and keeps the existing one', async () => {
    const onUpdated = jest.fn();
    const existing = { email: 'a@example.com', code: '111111', expiresAt: 1_900_000_000_000 };
    render(<TestIdentifiersForm data={{ identifiers: [existing] }} onUpdated={onUpdated} />);

    fireEvent.click(screen.getByRole('button', { name: /test_identifiers\.add/ }));
    fillRow('+1 650 253 0000', '012345');
    fireEvent.click(screen.getByRole('button', { name: 'save' }));

    const expected = { identifiers: [existing, { phone: '16502530000', code: '012345' }] };
    await waitFor(() => {
      expect(onUpdated).toHaveBeenCalledWith(expected);
    });
    expect(mockPut).toHaveBeenCalledWith('api/configs/test-identifiers', { json: expected });
  });

  it('does not save an invalid row', async () => {
    render(<TestIdentifiersForm data={{ identifiers: [] }} onUpdated={jest.fn()} />);

    fireEvent.click(screen.getByRole('button', { name: /test_identifiers\.add/ }));
    fillRow('reviewer', '123');
    fireEvent.click(screen.getByRole('button', { name: 'save' }));

    await waitFor(() => {
      expect(screen.getByText(/identifier_error/)).toBeTruthy();
    });
    expect(screen.getByText(/code_error/)).toBeTruthy();
    expect(mockPut).not.toHaveBeenCalled();
  });
});

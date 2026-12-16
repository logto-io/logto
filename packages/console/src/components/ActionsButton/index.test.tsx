import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import type { HTMLAttributes, ReactNode } from 'react';
import ReactModal from 'react-modal';

import Table from '@/ds-components/Table';
import { type EnvTestUtils } from '@/test-utils/env';

import ActionsButton from '.';

const mockIsReadOnly = jest.fn(() => false);

jest.mock('@/consts/env', () => jest.requireActual<EnvTestUtils>('@/test-utils/env').mockEnvModule);
jest.mock('@/components/Region', () => ({ defaultRegionName: 'US' }));
jest.mock('@/hooks/use-current-tenant-scopes', () => ({
  __esModule: true,
  default: () => ({ access: { isReadOnly: mockIsReadOnly() } }),
}));
jest.mock('@/hooks/use-theme', () => ({
  __esModule: true,
  default: () => 'light',
}));
jest.mock('@/ds-components/OverlayScrollbar', () => ({
  __esModule: true,
  default: ({
    children,
    ...rest
  }: { readonly children: ReactNode } & HTMLAttributes<HTMLDivElement>) => (
    <div {...rest}>{children}</div>
  ),
}));
jest.mock('@/ds-components/ConfirmModal', () => ({
  __esModule: true,
  default: ({
    isOpen,
    children,
    confirmButtonText,
    onCancel,
    onConfirm,
  }: {
    readonly isOpen: boolean;
    readonly children: ReactNode;
    readonly confirmButtonText?: string;
    readonly onCancel?: () => void;
    readonly onConfirm?: () => void;
  }) =>
    isOpen ? (
      <div role="dialog">
        <div>{children}</div>
        <button type="button" onClick={onCancel}>
          cancel-modal
        </button>
        <button type="button" onClick={onConfirm}>
          {confirmButtonText ?? 'confirm-modal'}
        </button>
      </div>
    ) : null,
}));

const renderActionsButton = () => {
  const result = render(
    <ActionsButton
      deleteConfirmation="general.delete"
      fieldName="general.delete"
      onEdit={jest.fn()}
      onDelete={jest.fn()}
    />
  );
  ReactModal.setAppElement(result.container);
  return result;
};

describe('ActionsButton', () => {
  beforeEach(() => {
    mockIsReadOnly.mockReturnValue(false);
  });

  it('shows the options menu', () => {
    renderActionsButton();

    expect(screen.getByRole('button')).toBeTruthy();
  });

  it('renders nothing for a read-only member', () => {
    mockIsReadOnly.mockReturnValue(true);
    const { container } = renderActionsButton();

    expect(container.childElementCount).toBe(0);
  });

  it('renders nothing when no items are available', () => {
    const { container } = render(<ActionsButton items={[]} />);

    expect(container.childElementCount).toBe(0);
  });

  it('runs custom immediate and confirmed items cleanly', async () => {
    const onResend = jest.fn();
    const onRevoke = jest.fn();

    const { container } = render(
      <ActionsButton
        items={[
          {
            key: 'resend',
            label: 'tenant_members.menu_options.resend_invite',
            onClick: onResend,
          },
          {
            key: 'revoke',
            type: 'danger',
            label: 'tenant_members.menu_options.revoke',
            confirmation: {
              content: 'tenant_members.revoke_invitation_confirm',
              confirmButtonText: 'general.confirm',
            },
            onClick: onRevoke,
          },
        ]}
      />
    );
    ReactModal.setAppElement(container);

    fireEvent.click(screen.getByRole('button'));
    fireEvent.click(screen.getByText('admin_console.tenant_members.menu_options.resend_invite'));
    expect(onResend).toHaveBeenCalledTimes(1);
    expect(screen.queryByRole('dialog')).toBeNull();

    fireEvent.click(screen.getByRole('button'));
    fireEvent.click(screen.getByText('admin_console.tenant_members.menu_options.revoke'));
    expect(onRevoke).not.toHaveBeenCalled();
    expect(screen.getByText('admin_console.tenant_members.revoke_invitation_confirm')).toBeTruthy();

    fireEvent.click(screen.getByRole('button', { name: 'general.confirm' }));
    await waitFor(() => {
      expect(onRevoke).toHaveBeenCalledTimes(1);
    });
    expect(screen.queryByRole('dialog')).toBeNull();
  });

  it('stops click propagation inside clickable table rows', async () => {
    const onRowClick = jest.fn();
    const onDelete = jest.fn();

    const { container } = render(
      <Table
        rowIndexKey="id"
        rowGroups={[{ key: 'rows', data: [{ id: 'row-1', name: 'Alpha' }] }]}
        rowClickHandler={onRowClick}
        columns={[
          { title: 'Name', dataIndex: 'name', render: ({ name }) => name },
          {
            title: null,
            dataIndex: 'actions',
            render: () => (
              <ActionsButton
                fieldName="general.name"
                deleteConfirmation="general.deletion_confirmation"
                textOverrides={{ delete: 'general.remove', deleteConfirmation: 'general.remove' }}
                onDelete={onDelete}
              />
            ),
          },
        ]}
      />
    );
    ReactModal.setAppElement(container);

    fireEvent.click(screen.getByRole('button'));
    expect(onRowClick).not.toHaveBeenCalled();

    fireEvent.click(screen.getByText('admin_console.general.remove'));
    expect(onRowClick).not.toHaveBeenCalled();

    fireEvent.click(screen.getByRole('button', { name: 'general.remove' }));
    await waitFor(() => {
      expect(onDelete).toHaveBeenCalledTimes(1);
    });
    expect(onRowClick).not.toHaveBeenCalled();
  });
});

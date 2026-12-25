import { OrganizationInvitationStatus } from '@logto/schemas';
import { assert, noop } from '@silverhand/essentials';
import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import type * as React from 'react';
import ReactModal from 'react-modal';
import { MemoryRouter, useRoutes } from 'react-router-dom';
import { SWRConfig } from 'swr';

import { type TenantInvitationResponse } from '@/cloud/types/router';
import type { EnvTestUtils } from '@/test-utils/env';

import TenantMembers from '.';
import Invitations from './Invitations';

// The subscription helpers import this ESM-only client, which Jest cannot resolve.
jest.mock('@withtyped/client', () => ({ ResponseError: jest.fn() }), { virtual: true });
jest.mock('@/cloud/hooks/use-cloud-api', () => ({ tryReadResponseErrorBody: jest.fn() }));

jest.mock('@/consts/env', () => jest.requireActual<EnvTestUtils>('@/test-utils/env').mockEnvModule);

jest.mock('@/scss/modal.module.scss', () => ({}));

jest.mock('@/components/Region', () => ({ defaultRegionName: 'EU' }));

jest.mock('@/contexts/AppThemeProvider', () => ({
  AppThemeContext: jest.requireActual<typeof React>('react').createContext({ theme: 'light' }),
}));

jest.mock('@/hooks/use-current-tenant-scopes', () => ({
  __esModule: true,
  default: () => ({ access: { canInviteMember: true, canRemoveMember: true } }),
}));

jest.mock('@/hooks/use-user-preferences', () => ({
  __esModule: true,
  default: () => ({ data: {}, update: jest.fn() }),
}));

jest.mock('@/hooks/use-confirm-modal', () => ({
  useConfirmModal: () => ({ show: async () => [true] }),
}));

// Scrollbar geometry is not available in jsdom; keep the table and its contents real.
jest.mock('@/ds-components/OverlayScrollbar', () => ({
  __esModule: true,
  default: ({
    children,
    ...rest
  }: { readonly children: React.ReactNode } & React.HTMLAttributes<HTMLDivElement>) => (
    <div {...rest}>{children}</div>
  ),
}));

const mockGetInvitations = jest.fn<Promise<TenantInvitationResponse[]>, unknown[]>();
const mockInvite = jest.fn<Promise<void>, unknown[]>();
const mockResendInvitation = jest.fn<Promise<void>, unknown[]>();
const mockRevokeInvitation = jest.fn<Promise<void>, unknown[]>();
const mockDeleteInvitation = jest.fn<Promise<void>, unknown[]>();

jest.mock('./use-tenant-members-api', () => ({
  __esModule: true,
  default: () => ({
    membersKey: 'me/tenant/members',
    invitationsKey: 'me/tenant/invitations',
    getMembers: async () => [],
    getInvitations: mockGetInvitations,
    invite: mockInvite,
    resendInvitation: mockResendInvitation,
    revokeInvitation: mockRevokeInvitation,
    deleteInvitation: mockDeleteInvitation,
  }),
}));

const invitation: TenantInvitationResponse = {
  id: 'invitation-id',
  tenantId: 'admin',
  invitee: 'new-member@example.com',
  inviterId: 'admin-id',
  inviterName: 'Admin',
  acceptedUserId: null,
  organizationId: 't-default',
  organizationRoles: [],
  status: OrganizationInvitationStatus.Pending,
  createdAt: 1_700_000_000_000,
  updatedAt: 1_700_000_000_000,
  expiresAt: 1_700_604_800_000,
};

const membersPath = '/console/tenant-settings/members';

function TestRoutes() {
  return useRoutes([
    {
      path: `${membersPath}/*`,
      element: <TenantMembers />,
      children: [
        { index: true, element: <div>Members list</div> },
        { path: 'invitations', element: <Invitations /> },
      ],
    },
  ]);
}

const renderMembers = async (entry: 'members' | 'invitations' | 'empty') => {
  await act(async () => {
    const { container } = render(
      <SWRConfig
        value={{
          provider: () => new Map(),
          // Keep the pre-create read deduplicated throughout the interaction.
          dedupingInterval: 60_000,
          revalidateOnFocus: false,
          revalidateOnReconnect: false,
        }}
      >
        <MemoryRouter
          initialEntries={[entry === 'members' ? membersPath : `${membersPath}/invitations`]}
        >
          <TestRoutes />
        </MemoryRouter>
      </SWRConfig>
    );
    ReactModal.setAppElement(container);
  });
};

const submitInvitation = async (entry: 'members' | 'invitations' | 'empty') => {
  const buttons = screen.getAllByRole('button', {
    name: 'admin_console.tenant_members.invite_members',
  });
  const button = buttons[entry === 'empty' ? 1 : 0];
  assert(button, new Error(`Missing invite button for ${entry}`));
  fireEvent.click(button);
  const dialog = await screen.findByRole('dialog');
  const input = within(dialog).getByRole('textbox');
  fireEvent.change(input, { target: { value: invitation.invitee } });
  fireEvent.blur(input);
  fireEvent.click(
    within(dialog).getByRole('button', { name: 'admin_console.tenant_members.invite_members' })
  );
  await waitFor(() => {
    expect(screen.queryByRole('dialog')).toBeNull();
  });
};

describe('tenant invitation creation', () => {
  beforeEach(() => {
    jest.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(null);
    mockGetInvitations.mockReset().mockResolvedValue([]);
    mockInvite.mockReset().mockImplementation(async () => {
      mockGetInvitations.mockResolvedValue([invitation]);
    });
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  it.each(['members', 'invitations', 'empty'] as const)(
    'shows the new pending invitation from %s with a recently cached empty list',
    async (entry) => {
      await renderMembers(entry);
      await submitInvitation(entry);

      const cell = await screen.findByText(invitation.invitee);
      expect(cell.closest('tr')?.textContent).toContain(OrganizationInvitationStatus.Pending);
    }
  );

  it('does not let a slow pre-create read hide the invitation created from Members', async () => {
    // eslint-disable-next-line @silverhand/fp/no-let -- Resolve the pre-create request after the fresh data is displayed.
    let resolveInitialRead: (value: TenantInvitationResponse[]) => void = noop;
    const initialRead = new Promise<TenantInvitationResponse[]>((resolve) => {
      // eslint-disable-next-line @silverhand/fp/no-mutation -- Capture the deferred request's resolver.
      resolveInitialRead = resolve;
    });
    mockGetInvitations.mockReturnValueOnce(initialRead);

    await renderMembers('members');
    await submitInvitation('members');
    await screen.findByText(invitation.invitee);

    await act(async () => {
      resolveInitialRead([]);
      await initialRead;
    });

    const cell = screen.getByText(invitation.invitee);
    expect(cell.closest('tr')?.textContent).toContain(OrganizationInvitationStatus.Pending);
  });

  it('routes pending and non-pending invitation row actions through ActionsButton', async () => {
    const revokedInvitation: TenantInvitationResponse = {
      ...invitation,
      id: 'revoked-invitation-id',
      invitee: 'revoked-member@example.com',
      status: OrganizationInvitationStatus.Revoked,
    };
    mockGetInvitations.mockResolvedValue([invitation, revokedInvitation]);
    mockResendInvitation.mockReset().mockResolvedValue();
    mockRevokeInvitation.mockReset().mockResolvedValue();
    mockDeleteInvitation.mockReset().mockResolvedValue();

    await renderMembers('invitations');

    const pendingCell = await screen.findByText(invitation.invitee);
    const pendingRow = pendingCell.closest('tr');
    assert(pendingRow, new Error('Missing pending invitation row'));
    fireEvent.click(within(pendingRow).getByRole('button'));
    fireEvent.click(screen.getByText('admin_console.tenant_members.menu_options.resend_invite'));
    await waitFor(() => {
      expect(mockResendInvitation).toHaveBeenCalledWith(invitation.id);
    });

    fireEvent.click(within(pendingRow).getByRole('button'));
    fireEvent.click(screen.getByText('admin_console.tenant_members.menu_options.revoke'));
    const revokeDialog = await screen.findByRole('dialog');
    expect(revokeDialog.textContent).toContain(
      'admin_console.tenant_members.revoke_invitation_confirm'
    );
    expect(mockRevokeInvitation).not.toHaveBeenCalled();
    fireEvent.click(
      within(revokeDialog).getByRole('button', { name: 'admin_console.general.confirm' })
    );
    await waitFor(() => {
      expect(mockRevokeInvitation).toHaveBeenCalledWith(invitation.id);
      expect(screen.queryByRole('dialog')).toBeNull();
    });

    const revokedRow = screen.getByText(revokedInvitation.invitee).closest('tr');
    assert(revokedRow, new Error('Missing revoked invitation row'));
    fireEvent.click(within(revokedRow).getByRole('button'));
    fireEvent.click(
      screen.getByText('admin_console.tenant_members.menu_options.delete_invitation_record')
    );
    const deleteDialog = await screen.findByRole('dialog');
    expect(deleteDialog.textContent).toContain(
      'admin_console.tenant_members.delete_invitation_confirm'
    );
    expect(mockDeleteInvitation).not.toHaveBeenCalled();
    fireEvent.click(
      within(deleteDialog).getByRole('button', { name: 'admin_console.general.delete' })
    );
    await waitFor(() => {
      expect(mockDeleteInvitation).toHaveBeenCalledWith(revokedInvitation.id);
      expect(screen.queryByRole('dialog')).toBeNull();
    });
  });
});

describe('tenant member tabs', () => {
  beforeEach(() => {
    mockGetInvitations.mockReset().mockResolvedValue([]);
  });

  it('stays on invitations when clicking the active tab and switches back to members', async () => {
    await renderMembers('invitations');

    const emptyPlaceholder = 'admin_console.tenant_members.invitation_empty_placeholder.title';
    expect(await screen.findByText(emptyPlaceholder)).not.toBeNull();

    fireEvent.click(
      screen.getByRole('button', { name: 'admin_console.tenant_members.invitations' })
    );
    expect(screen.getByText(emptyPlaceholder)).not.toBeNull();

    fireEvent.click(screen.getByRole('button', { name: 'admin_console.tenant_members.members' }));
    expect(await screen.findByText('Members list')).not.toBeNull();
  });
});

import type { GetUserApplicationGrantsResponse } from '@logto/schemas';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import type { ReactNode } from 'react';
import { toast } from 'react-hot-toast';
import useSWR from 'swr';

import { mockEnv, resetMockEnv, type EnvTestUtils } from '@/test-utils/env';

import UserThirdPartyApps from '.';

const mockDelete = jest.fn();
const mockPut = jest.fn();
const mockMutate = jest.fn();
const mockShowConfirm = jest.fn();
const mockIsReadOnly = jest.fn(() => false);

jest.mock('@/consts/env', () => jest.requireActual<EnvTestUtils>('@/test-utils/env').mockEnvModule);
jest.mock('@/components/Region', () => ({ defaultRegionName: 'US' }));
jest.mock('swr', () => jest.fn());
jest.mock('react-hot-toast', () => ({
  toast: {
    success: jest.fn(),
  },
}));
jest.mock('@/hooks/use-api', () => ({
  __esModule: true,
  default: () => ({
    delete: mockDelete,
    put: mockPut,
  }),
}));
jest.mock('@/hooks/use-confirm-modal', () => ({
  useConfirmModal: () => ({
    show: mockShowConfirm,
  }),
}));
jest.mock('@/hooks/use-current-tenant-scopes', () => ({
  __esModule: true,
  default: () => ({
    access: {
      isReadOnly: mockIsReadOnly(),
    },
  }),
}));
jest.mock('@/components/FormCard', () => ({
  __esModule: true,
  default: ({ children }: { readonly children: ReactNode }) => <div>{children}</div>,
}));
jest.mock('@/ds-components/FormField', () => ({
  __esModule: true,
  default: ({ children }: { readonly children: ReactNode }) => <div>{children}</div>,
}));
jest.mock('@/ds-components/OverlayScrollbar', () => ({
  __esModule: true,
  default: ({ children }: { readonly children: ReactNode }) => <div>{children}</div>,
}));
jest.mock('@/ds-components/Tip', () => ({
  Tooltip: ({ children }: { readonly children: ReactNode }) => <div>{children}</div>,
}));
jest.mock('@/components/ApplicationName', () => ({
  __esModule: true,
  default: ({ applicationId }: { readonly applicationId: string }) => (
    <span>App {applicationId}</span>
  ),
}));
jest.mock('@/components/DynamicAppName', () => ({
  __esModule: true,
  default: ({ name, clientId }: { readonly name?: string; readonly clientId: string }) => (
    <span>{name ?? clientId}</span>
  ),
}));
jest.mock('@/components/ClientIdentifier', () => ({
  __esModule: true,
  default: ({ value }: { readonly value: string }) => <span>{value}</span>,
}));

const cimdClientId = 'https://client.example.com/client-metadata.json';

const buildGrantPayload = (id: string, clientId: string, iat: number) => ({
  jti: id,
  kind: 'Grant' as const,
  accountId: 'user-1',
  clientId,
  iat,
  exp: 1_710_000_000,
});

const getRow = (index: number): HTMLElement => {
  const row = screen.getAllByRole('row')[index];

  if (!row) {
    throw new Error(`Expected table row at index ${index}`);
  }

  return row;
};

const getButton = (buttons: HTMLElement[], index: number): HTMLElement => {
  const button = buttons[index];

  if (!button) {
    throw new Error(`Expected button at index ${index}`);
  }

  return button;
};

const mockGrantsResponse: GetUserApplicationGrantsResponse = {
  grants: [
    {
      id: 'grant-1',
      payload: buildGrantPayload('grant-1', 'app-1', 1_700_000_200),
      expiresAt: 1_710_000_000,
      application: {
        id: 'app-1',
        name: 'Registered App',
      },
      organizations: [
        { id: 'org-1', name: 'Acme Corp' },
        { id: 'org-2', name: 'Beta Inc' },
      ],
    },
    {
      id: 'grant-2',
      payload: buildGrantPayload('grant-2', 'app-2', 1_700_000_100),
      expiresAt: 1_710_000_000,
      application: {
        id: 'app-2',
        name: 'No Org App',
      },
      organizations: [],
    },
    {
      id: 'grant-cimd',
      payload: buildGrantPayload('grant-cimd', cimdClientId, 1_700_000_050),
      expiresAt: 1_710_000_000,
      application: {
        id: cimdClientId,
        name: 'Dynamic App',
      },
    },
  ],
};

describe('<UserThirdPartyApps />', () => {
  beforeEach(() => {
    resetMockEnv();
    mockDelete.mockReset().mockResolvedValue(true);
    mockPut.mockReset().mockResolvedValue(true);
    mockMutate.mockReset().mockResolvedValue(true);
    mockShowConfirm.mockReset().mockResolvedValue([true]);
    mockIsReadOnly.mockReset().mockReturnValue(false);
    jest.mocked(toast.success).mockReset();

    jest.mocked(useSWR).mockReturnValue({
      data: mockGrantsResponse,
      error: undefined,
      isLoading: false,
      isValidating: false,
      mutate: mockMutate,
    });
  });

  it('renders consented organizations for registered apps and skips empty/CIMD rows when dev features are enabled', () => {
    mockEnv({ isDevFeaturesEnabled: true });

    render(<UserThirdPartyApps userId="user-1" />);

    expect(
      screen.getByRole('columnheader', {
        name: 'admin_console.user_details.third_party_apps.organizations_column',
      })
    ).toBeTruthy();

    const rows = screen.getAllByRole('row');
    // Header row + 3 data rows
    expect(rows).toHaveLength(4);

    const registeredRow = getRow(1);
    expect(within(registeredRow).getByText('Acme Corp')).toBeTruthy();
    expect(within(registeredRow).getByText('Beta Inc')).toBeTruthy();

    const emptyOrgRow = getRow(2);
    expect(within(emptyOrgRow).getByText('-')).toBeTruthy();

    const cimdRow = getRow(3);
    expect(within(cimdRow).getByText('-')).toBeTruthy();
  });

  it('revokes a single organization consent after confirmation and shows a success toast', async () => {
    mockEnv({ isDevFeaturesEnabled: true });

    render(<UserThirdPartyApps userId="user-1" />);

    const registeredRow = getRow(1);
    const removeOrgButtons = within(registeredRow).getAllByRole('button', {
      name: 'admin_console.user_details.third_party_apps.revoke_organization_access',
    });

    expect(removeOrgButtons).toHaveLength(2);

    fireEvent.click(getButton(removeOrgButtons, 0));

    await waitFor(() => {
      expect(mockShowConfirm).toHaveBeenCalledWith({
        title: 'user_details.third_party_apps.revoke_organization_access_title',
        ModalContent:
          'admin_console.user_details.third_party_apps.revoke_organization_access_description',
        confirmButtonText: 'general.remove',
      });
      expect(mockDelete).toHaveBeenCalledWith(
        'api/applications/app-1/users/user-1/consent-organizations/org-1'
      );
      expect(mockMutate).toHaveBeenCalledTimes(1);
      expect(toast.success).toHaveBeenCalledWith(
        'admin_console.user_details.third_party_apps.organization_access_revoked'
      );
    });
  });

  it('does not revoke organization consent when confirmation is canceled', async () => {
    mockEnv({ isDevFeaturesEnabled: true });
    mockShowConfirm.mockResolvedValueOnce([false]);

    render(<UserThirdPartyApps userId="user-1" />);

    const registeredRow = getRow(1);
    const removeOrgButtons = within(registeredRow).getAllByRole('button', {
      name: 'admin_console.user_details.third_party_apps.revoke_organization_access',
    });

    fireEvent.click(getButton(removeOrgButtons, 0));

    await waitFor(() => {
      expect(mockShowConfirm).toHaveBeenCalledTimes(1);
    });
    expect(mockDelete).not.toHaveBeenCalled();
    expect(mockMutate).not.toHaveBeenCalled();
    expect(toast.success).not.toHaveBeenCalled();
  });

  it('does not show a success toast when single-organization revocation fails', async () => {
    mockEnv({ isDevFeaturesEnabled: true });
    mockDelete.mockRejectedValueOnce(new Error('request failed'));

    render(<UserThirdPartyApps userId="user-1" />);

    const registeredRow = getRow(1);
    const removeOrgButtons = within(registeredRow).getAllByRole('button', {
      name: 'admin_console.user_details.third_party_apps.revoke_organization_access',
    });

    fireEvent.click(getButton(removeOrgButtons, 0));

    await waitFor(() => {
      expect(mockDelete).toHaveBeenCalledWith(
        'api/applications/app-1/users/user-1/consent-organizations/org-1'
      );
    });
    expect(mockMutate).not.toHaveBeenCalled();
    expect(toast.success).not.toHaveBeenCalled();
  });

  it('clears grants and consented organizations on full-app removal for registered apps, and skips org clearing for CIMD', async () => {
    mockEnv({ isDevFeaturesEnabled: true });

    render(<UserThirdPartyApps userId="user-1" />);

    const registeredRow = getRow(1);
    const cimdRow = getRow(3);

    fireEvent.click(
      within(registeredRow).getByRole('button', { name: 'admin_console.general.remove' })
    );

    await waitFor(() => {
      expect(mockDelete).toHaveBeenCalledWith('api/users/user-1/grants/grant-1');
      expect(mockPut).toHaveBeenCalledWith(
        'api/applications/app-1/users/user-1/consent-organizations',
        { json: { organizationIds: [] } }
      );
      expect(mockMutate).toHaveBeenCalledTimes(1);
    });

    mockDelete.mockClear();
    mockPut.mockClear();
    mockMutate.mockClear();

    fireEvent.click(within(cimdRow).getByRole('button', { name: 'admin_console.general.remove' }));

    await waitFor(() => {
      expect(mockDelete).toHaveBeenCalledWith('api/users/user-1/grants/grant-cimd');
      expect(mockPut).not.toHaveBeenCalled();
      expect(mockMutate).toHaveBeenCalledTimes(1);
    });
  });

  it('hides both single-organization and full-app removal actions for read-only members', () => {
    mockEnv({ isDevFeaturesEnabled: true });
    mockIsReadOnly.mockReturnValue(true);

    render(<UserThirdPartyApps userId="user-1" />);

    expect(screen.getByText('Acme Corp')).toBeTruthy();
    expect(screen.getByText('Beta Inc')).toBeTruthy();
    expect(screen.queryAllByRole('button')).toHaveLength(0);
  });

  it('preserves legacy UI and removal behavior when dev features are disabled', async () => {
    mockEnv({ isDevFeaturesEnabled: false });

    render(<UserThirdPartyApps userId="user-1" />);

    expect(
      screen.queryByRole('columnheader', {
        name: 'admin_console.user_details.third_party_apps.organizations_column',
      })
    ).toBeNull();
    expect(screen.queryByText('Acme Corp')).toBeNull();

    const registeredRow = getRow(1);
    fireEvent.click(
      within(registeredRow).getByRole('button', { name: 'admin_console.general.remove' })
    );

    await waitFor(() => {
      expect(mockDelete).toHaveBeenCalledWith('api/users/user-1/grants/grant-1');
      expect(mockPut).not.toHaveBeenCalled();
      expect(mockMutate).toHaveBeenCalledTimes(1);
    });
  });
});

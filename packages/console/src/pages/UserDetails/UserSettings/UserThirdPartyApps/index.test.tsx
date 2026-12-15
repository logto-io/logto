import resources from '@logto/phrases';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import i18next from 'i18next';
import { HTTPError } from 'ky';
import { type ReactNode } from 'react';
import { toast } from 'react-hot-toast';
import ReactModal from 'react-modal';
import { MemoryRouter } from 'react-router-dom';
import { SWRConfig } from 'swr';

import AppConfirmModalProvider from '@/contexts/AppConfirmModalProvider';
import Toast from '@/ds-components/Toast';
import { type EnvTestUtils, mockEnv } from '@/test-utils/env';

import UserThirdPartyApps from '.';

const mockPut = jest.fn();
const mockDelete = jest.fn();
const mockIsReadOnly = jest.fn(() => false);
const fetchGrants = jest.fn();

jest.mock('@/consts/env', () => jest.requireActual<EnvTestUtils>('@/test-utils/env').mockEnvModule);
jest.mock('@/hooks/use-api', () => ({
  __esModule: true,
  default: () => ({
    get: (path: string) => ({ json: async () => fetchGrants(path) }),
    put: mockPut,
    delete: mockDelete,
  }),
}));
jest.mock('@/hooks/use-current-tenant-scopes', () => ({
  __esModule: true,
  default: () => ({ access: { isReadOnly: mockIsReadOnly() } }),
}));
jest.mock('@/hooks/use-tenant-pathname', () => ({
  __esModule: true,
  default: () => ({ getTo: (to: string) => to }),
}));
jest.mock('@/scss/modal.module.scss', () => ({}));
jest.mock('@/hooks/use-theme', () => ({ __esModule: true, default: () => 'light' }));
jest.mock('@/components/FeatureTag', () => ({ CombinedAddOnAndFeatureTag: () => null }));
jest.mock('@/components/ApplicationName', () => ({
  __esModule: true,
  default: ({ applicationId }: { readonly applicationId: string }) => <span>{applicationId}</span>,
}));
jest.mock('@/ds-components/OverlayScrollbar', () => ({
  __esModule: true,
  default: ({ children }: { readonly children: ReactNode }) => <div>{children}</div>,
}));

const taskBoard = { id: 'app-taskboard', name: 'TaskBoard' };
const wiki = { id: 'app-wiki', name: 'Wiki' };
const engineering = { id: 'org-engineering', name: 'Engineering' };
const marketing = { id: 'org-marketing', name: 'Marketing' };
const laptop = {
  id: 'laptop',
  application: taskBoard,
  payload: { clientId: taskBoard.id, iat: 1_700_000_000 },
};
const phone = {
  id: 'phone',
  application: taskBoard,
  payload: { clientId: taskBoard.id, iat: 1_701_000_000 },
};
const grants = [phone, laptop];
const applicationConsents = [
  { application: taskBoard, organizations: [engineering, marketing] },
  { application: wiki, organizations: [marketing] },
];
const consentsPath = 'api/applications/app-taskboard/users/user-alice/consent-organizations';
const grantsPath = 'api/users/user-alice/grants';
const revokeTaskBoard = 'Revoke all access for TaskBoard?';
const disconnectEngineering = 'Disconnect Engineering from TaskBoard?';

const renderApps = () => {
  const { container } = render(
    <MemoryRouter future={{ v7_relativeSplatPath: true, v7_startTransition: true }}>
      <Toast />
      <SWRConfig value={{ provider: () => new Map(), shouldRetryOnError: false }}>
        <AppConfirmModalProvider>
          <UserThirdPartyApps userId="user-alice" userName="Alice" />
        </AppConfirmModalProvider>
      </SWRConfig>
    </MemoryRouter>
  );
  ReactModal.setAppElement(container);
};

const click = async (name: string) => {
  fireEvent.click(await screen.findByRole('button', { name }));
};
const confirm = (name = 'Revoke all access') => {
  fireEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name }));
};

describe('Alice’s authorized third-party apps', () => {
  beforeAll(() => {
    i18next.addResourceBundle('en', 'translation', resources.en.translation, true);
  });

  beforeEach(() => {
    jest.resetAllMocks();
    toast.remove();
    mockEnv({ isDevFeaturesEnabled: true });
    mockIsReadOnly.mockReturnValue(false);
    fetchGrants.mockResolvedValue({ grants, applicationConsents });
  });

  it('groups devices, shows the earliest active grant and lists Wiki without a time', async () => {
    renderApps();
    const rows = await screen.findAllByRole('listitem');
    expect(fetchGrants).toHaveBeenCalledWith(`${grantsPath}?appType=thirdParty`);
    expect(rows).toHaveLength(2);
    expect(screen.getByRole('link', { name: 'TaskBoard' }).getAttribute('href')).toBe(
      '/applications/app-taskboard'
    );
    expect(rows[0]?.textContent).toContain('TaskBoard');
    expect(rows[0]?.textContent).toContain(
      `Access created at: ${new Date(1_700_000_000_000).toLocaleString('en')}`
    );
    expect(rows[1]?.textContent).toContain('Wiki');
    expect(screen.getAllByText('Organizations')).toHaveLength(2);
    expect(rows[1]?.textContent).not.toContain('Access created at');
    expect(screen.getAllByText('Marketing')).toHaveLength(2);
  });

  it('lets read-only members expand same-name organizations without write actions', async () => {
    mockIsReadOnly.mockReturnValue(true);
    fetchGrants.mockResolvedValue({
      grants,
      applicationConsents: [
        {
          application: taskBoard,
          organizations: [engineering, marketing, { ...engineering, id: 'org-east' }],
        },
      ],
    });
    renderApps();
    expect(await screen.findByText('Engineering (org-engineering)')).toBeTruthy();
    expect(screen.queryByText('Engineering (org-east)')).toBeNull();
    await click('Show 1 more');
    expect(screen.getByText('Engineering (org-east)')).toBeTruthy();
    expect(screen.getAllByRole('button')).toHaveLength(1);
    await click('Show less');
    expect(screen.queryByText('Engineering (org-east)')).toBeNull();
  });

  it('cancels without writing and disconnects only Engineering after confirmation', async () => {
    renderApps();
    await click(disconnectEngineering);
    expect(screen.getByRole('dialog').textContent).toContain('Alice');
    confirm('Cancel');
    expect(mockDelete).not.toHaveBeenCalled();
    await click(disconnectEngineering);
    fetchGrants.mockResolvedValue({
      grants,
      applicationConsents: [{ application: taskBoard, organizations: [marketing] }],
    });
    confirm('Disconnect');
    await waitFor(() => {
      expect(screen.queryByText('Engineering')).toBeNull();
    });
    expect(screen.getByText('Marketing')).toBeTruthy();
    expect(mockPut).not.toHaveBeenCalled();
    expect(mockDelete.mock.calls).toEqual([[`${consentsPath}/org-engineering`, { retry: 0 }]]);
  });

  it('keeps a failed disconnect scoped to Engineering', async () => {
    mockDelete.mockRejectedValueOnce(new Error('Offline'));
    renderApps();
    await click(disconnectEngineering);
    confirm('Disconnect');
    await screen.findByText('Couldn’t disconnect Engineering from TaskBoard.');
    expect(screen.getByRole('list').textContent).not.toContain('Couldn’t disconnect');
    expect(screen.getByText('Engineering')).toBeTruthy();
    expect(fetchGrants).toHaveBeenCalledTimes(2);
    expect(mockPut).not.toHaveBeenCalled();
    await click(disconnectEngineering);
    confirm('Disconnect');
    await waitFor(() => {
      expect(mockDelete).toHaveBeenCalledTimes(2);
    });
  });

  it('clears Wiki without deleting any device grant', async () => {
    renderApps();
    await click('Revoke all access for Wiki?');
    expect(screen.getByRole('dialog').textContent).toContain('Marketing');
    expect(screen.getByRole('dialog').textContent).not.toContain('device');
    fetchGrants.mockResolvedValue({ grants });
    confirm();
    await waitFor(() => {
      expect(screen.queryByText('Wiki')).toBeNull();
    });
    expect(mockPut).toHaveBeenCalledWith(
      'api/applications/app-wiki/users/user-alice/consent-organizations',
      { json: { organizationIds: [] }, retry: 0 }
    );
    expect(mockDelete).not.toHaveBeenCalled();
  });

  it('stops on a failed clear even with no listed organizations, then retries from the clear', async () => {
    fetchGrants.mockResolvedValue({ grants });
    mockPut.mockRejectedValueOnce(new Error('Offline'));
    renderApps();
    await click(revokeTaskBoard);
    confirm();
    await screen.findByText(/TaskBoard: .*No device grants were revoked/);
    expect(mockDelete).not.toHaveBeenCalled();
    await click(revokeTaskBoard);
    fetchGrants.mockResolvedValue({ grants: [] });
    confirm();
    await screen.findByText(/has not authorized/);
    expect(mockPut).toHaveBeenCalledTimes(2);
    expect(mockDelete).toHaveBeenCalledTimes(2);
  });

  it('only retries the failed grant still listed after a partial revocation', async () => {
    const finishClear = jest.fn();
    mockPut.mockReturnValueOnce(
      new Promise<void>((resolve) => {
        finishClear.mockImplementation(resolve);
      })
    );
    mockDelete.mockRejectedValueOnce(new Error('Phone unavailable'));
    renderApps();
    await click(revokeTaskBoard);
    fetchGrants.mockResolvedValue({ grants: [phone] });
    confirm();
    await waitFor(() => {
      expect(mockPut).toHaveBeenCalledWith(consentsPath, {
        json: { organizationIds: [] },
        retry: 0,
      });
    });
    expect(mockDelete).not.toHaveBeenCalled();
    expect(
      screen.getByRole<HTMLButtonElement>('button', { name: disconnectEngineering }).disabled
    ).toBe(true);
    finishClear();
    await screen.findByText('Couldn’t revoke 1 device authorization for TaskBoard. Try again.');
    expect(screen.getByRole('list').textContent).not.toContain('Couldn’t revoke');
    await click(revokeTaskBoard);
    fetchGrants.mockResolvedValue({ grants: [] });
    confirm('Try again');
    await screen.findByText(/has not authorized/);
    expect(mockPut).toHaveBeenCalledTimes(1);
    expect(mockDelete.mock.calls.map(([path]) => path)).toEqual([
      `${grantsPath}/phone`,
      `${grantsPath}/laptop`,
      `${grantsPath}/phone`,
    ]);
  });

  it('reports the number of failed authorizations when both TaskBoard grants remain', async () => {
    mockDelete.mockRejectedValue(new Error('Offline'));
    renderApps();
    await click(revokeTaskBoard);
    fetchGrants.mockResolvedValue({ grants });
    confirm();
    await screen.findByText('Couldn’t revoke 2 device authorizations for TaskBoard. Try again.');
  });

  it('only reloads the list after a failed refresh and requires confirmation for new access', async () => {
    mockDelete.mockRejectedValueOnce(new Error('Offline'));
    renderApps();
    await click(revokeTaskBoard);
    fetchGrants
      .mockRejectedValueOnce(new Error('Offline'))
      .mockResolvedValue({ grants: [phone, { ...laptop, id: 'tablet' }] });
    confirm();
    await screen.findByText('Couldn’t refresh the list of authorized apps.');
    expect(screen.getByText('Engineering')).toBeTruthy();
    expect(screen.getByRole<HTMLButtonElement>('button', { name: revokeTaskBoard }).disabled).toBe(
      true
    );
    expect(
      screen.getByRole<HTMLButtonElement>('button', { name: disconnectEngineering }).disabled
    ).toBe(true);
    fireEvent.click(screen.getByRole('button', { name: 'Refresh list' }));
    await screen.findByText(/Access has changed/);
    expect(fetchGrants).toHaveBeenCalledTimes(3);
    expect(screen.queryByRole('button', { name: 'Refresh list' })).toBeNull();
    await click(revokeTaskBoard);
    confirm('Cancel');
    expect(mockPut).toHaveBeenCalledTimes(1);
    expect(mockDelete).toHaveBeenCalledTimes(2);
  });

  it('shows a cleanup toast even after TaskBoard disappears', async () => {
    const response = {
      status: 500,
      json: async () => ({ code: 'oidc.failed_to_cleanup_session_authorization' }),
    };
    mockDelete.mockRejectedValueOnce(
      new HTTPError(
        response as Response,
        {} as Request,
        {} as ConstructorParameters<typeof HTTPError>[2]
      )
    );
    renderApps();
    await click(revokeTaskBoard);
    fetchGrants.mockResolvedValue({ grants: [] });
    confirm();
    await screen.findByText(/has not authorized/);
    expect(
      screen.getByText(/TaskBoard was revoked, but session cleanup was incomplete/)
    ).toBeTruthy();
    expect(screen.queryByRole('button')).toBeNull();
  });

  it('links a dynamic app to its metadata and only revokes the grant', async () => {
    const clientId = 'https://notes.example.com/metadata.json';
    fetchGrants.mockResolvedValue({
      grants: [
        {
          ...phone,
          application: { id: clientId, name: 'Notes' },
          payload: { ...phone.payload, clientId },
        },
      ],
    });
    renderApps();
    const link = await screen.findByRole('link', { name: 'Notes' });
    expect(link.getAttribute('href')).toBe(clientId);
    expect(screen.queryByText('Organizations')).toBeNull();
    await click('Revoke all access for Notes?');
    confirm();
    await waitFor(() => {
      expect(fetchGrants).toHaveBeenCalledTimes(2);
    });
    expect(mockDelete).toHaveBeenCalledWith(`${grantsPath}/phone`, { retry: 0 });
    expect(mockPut).not.toHaveBeenCalled();
  });

  it('keeps the grant-only table and removal when dev features are off', async () => {
    mockEnv({ isDevFeaturesEnabled: false });
    renderApps();
    await click('Remove');
    expect(screen.queryByText('Engineering')).toBeNull();
    expect(screen.queryByText('app-wiki')).toBeNull();
    confirm('Remove');
    await waitFor(() => {
      expect(fetchGrants).toHaveBeenCalledTimes(2);
    });
    expect(mockDelete).toHaveBeenCalledTimes(2);
    expect(mockPut).not.toHaveBeenCalled();
  });
});

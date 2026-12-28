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

const mockDelete = jest.fn();
const mockIsReadOnly = jest.fn(() => false);
const fetchGrants = jest.fn();

jest.mock('@/consts/env', () => jest.requireActual<EnvTestUtils>('@/test-utils/env').mockEnvModule);
jest.mock('@/hooks/use-api', () => ({
  __esModule: true,
  default: () => ({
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
const notes = { id: 'https://notes.example.com/metadata.json', name: 'Notes' };
const notesGrants = grants.map((grant) => ({
  ...grant,
  application: notes,
  payload: { ...grant.payload, clientId: notes.id },
}));
const applicationConsents = [
  { application: taskBoard, organizations: [engineering, marketing] },
  { application: wiki, organizations: [marketing] },
];
const consentPath = 'api/applications/app-taskboard/users/user-alice/consent';
const engineeringPath =
  'api/applications/app-taskboard/users/user-alice/consent-organizations/org-engineering';
const grantsPath = 'api/users/user-alice/grants';
const revokeTaskBoard = 'Revoke all access for TaskBoard?';
const revokeEngineering = 'Revoke TaskBoard’s access to Engineering?';

const apiError = (code: string) =>
  new HTTPError(
    { status: 500, json: async () => ({ code }) } as Response,
    {} as Request,
    {} as ConstructorParameters<typeof HTTPError>[2]
  );

const renderApps = () => {
  const { container } = render(
    <MemoryRouter>
      <Toast />
      <SWRConfig
        value={{ provider: () => new Map(), fetcher: fetchGrants, errorRetryInterval: 10 }}
      >
        <AppConfirmModalProvider>
          <UserThirdPartyApps userId="user-alice" />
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

  it('shows TaskBoard’s earliest active grant and explains why Wiki has no date', async () => {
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
    expect(rows[0]?.textContent).not.toContain('No active device authorizations');
    expect(rows[1]?.textContent).toContain('Wiki');
    expect(rows[1]?.textContent).toContain('No active device authorizations');
    expect(rows[1]?.textContent).not.toContain('Access created at');
    expect(screen.getAllByText('Organizations:')).toHaveLength(2);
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

  it('revokes TaskBoard’s access to Engineering only after confirmation', async () => {
    renderApps();
    await click(revokeEngineering);
    expect(screen.getByRole('dialog').textContent).toContain(revokeEngineering);
    expect(screen.getByRole('dialog').textContent).toContain(
      'only the access this user granted TaskBoard to Engineering'
    );
    confirm('Cancel');
    expect(mockDelete).not.toHaveBeenCalled();
    await click(revokeEngineering);
    fetchGrants.mockResolvedValue({
      grants,
      applicationConsents: [{ application: taskBoard, organizations: [marketing] }],
    });
    confirm('Revoke access');
    await waitFor(() => {
      expect(screen.queryByText('Engineering')).toBeNull();
    });
    expect(screen.getByText('Marketing')).toBeTruthy();
    expect(mockDelete.mock.calls).toEqual([[engineeringPath, { retry: 0 }]]);
  });

  it('keeps TaskBoard after its last organization is removed until Alice’s user consent is revoked', async () => {
    fetchGrants.mockResolvedValue({
      grants: [],
      applicationConsents: [{ application: taskBoard, organizations: [engineering] }],
    });
    renderApps();
    await click(revokeEngineering);
    fetchGrants.mockResolvedValue({
      grants: [],
      applicationConsents: [{ application: taskBoard, organizations: [] }],
    });
    confirm('Revoke access');
    await waitFor(() => {
      expect(screen.queryByText('Organizations:')).toBeNull();
    });
    expect(screen.getByText('No active device authorizations')).toBeTruthy();
    expect(mockDelete.mock.calls).toEqual([[engineeringPath, { retry: 0 }]]);

    await click(revokeTaskBoard);
    expect(screen.getByRole('dialog').textContent).toContain(
      'all access this user has granted to TaskBoard'
    );
    fetchGrants.mockResolvedValue({ grants: [], applicationConsents: [] });
    confirm();
    await screen.findByText(/has not authorized/);
    expect(mockDelete.mock.calls).toEqual([
      [engineeringPath, { retry: 0 }],
      [consentPath, { retry: 0 }],
    ]);
  });

  it('removes Wiki when its last organization was its only authorization', async () => {
    renderApps();
    await click('Revoke Wiki’s access to Marketing?');
    fetchGrants.mockResolvedValue({ grants, applicationConsents: [applicationConsents[0]] });
    confirm('Revoke access');
    await waitFor(() => {
      expect(screen.queryByText('Wiki')).toBeNull();
    });
    expect(screen.getByText('TaskBoard')).toBeTruthy();
    expect(mockDelete.mock.calls).toEqual([
      [
        'api/applications/app-wiki/users/user-alice/consent-organizations/org-marketing',
        { retry: 0 },
      ],
    ]);
  });

  it('shows a toast and lets admins retry revoking access to Engineering', async () => {
    mockDelete.mockRejectedValueOnce(new Error('Offline'));
    renderApps();
    await click(revokeEngineering);
    confirm('Revoke access');
    await screen.findByText(
      'Couldn’t revoke TaskBoard’s access to Engineering. Please try again later.'
    );
    expect(screen.getByRole('list').textContent).not.toContain('Couldn’t revoke');
    expect(screen.getByText('Engineering')).toBeTruthy();
    expect(fetchGrants).toHaveBeenCalledTimes(2);
    await click(revokeEngineering);
    confirm('Revoke access');
    await waitFor(() => {
      expect(mockDelete).toHaveBeenCalledTimes(2);
    });
  });

  it('revokes TaskBoard and all its authorizations in one request without affecting Wiki', async () => {
    renderApps();
    await click(revokeTaskBoard);
    expect(screen.getByRole('dialog').textContent).toContain(
      'all access this user has granted to TaskBoard'
    );
    confirm('Cancel');
    expect(mockDelete).not.toHaveBeenCalled();
    await click(revokeTaskBoard);
    fetchGrants.mockResolvedValue({ grants: [], applicationConsents: [applicationConsents[1]] });
    confirm();
    await waitFor(() => {
      expect(screen.queryByText('TaskBoard')).toBeNull();
    });
    expect(screen.getByText('Wiki')).toBeTruthy();
    expect(mockDelete.mock.calls).toEqual([[consentPath, { retry: 0 }]]);
  });

  it('shows an error and refreshes the remaining access after a partial revocation', async () => {
    const failRevoke = jest.fn();
    mockDelete.mockReturnValueOnce(
      new Promise<void>((_resolve, reject) => {
        failRevoke.mockImplementation(reject);
      })
    );
    renderApps();
    await click(revokeTaskBoard);
    fetchGrants.mockResolvedValue({ grants: [phone] });
    confirm();
    await waitFor(() => {
      expect(mockDelete).toHaveBeenCalledWith(consentPath, { retry: 0 });
    });
    expect(
      screen.getByRole<HTMLButtonElement>('button', { name: revokeEngineering }).disabled
    ).toBe(true);
    failRevoke(apiError('oidc.failed_to_revoke_grant'));
    await screen.findByText('Couldn’t revoke all access for TaskBoard. Please try again later.');
    await waitFor(() => {
      expect(screen.queryByText('Engineering')).toBeNull();
    });
    expect(mockDelete).toHaveBeenCalledTimes(1);
    expect(screen.getByRole('list').textContent).not.toContain('Couldn’t revoke');
    expect(screen.queryByRole('button', { name: 'Try again' })).toBeNull();
    await click(revokeTaskBoard);
    fetchGrants.mockResolvedValue({ grants: [] });
    confirm();
    await screen.findByText(/has not authorized/);
    expect(mockDelete).toHaveBeenCalledTimes(2);
    expect(mockDelete).toHaveBeenLastCalledWith(consentPath, { retry: 0 });
  });

  it('removes TaskBoard without an error when only session cleanup fails', async () => {
    mockDelete.mockRejectedValueOnce(apiError('oidc.failed_to_cleanup_session_authorization'));
    renderApps();
    await click(revokeTaskBoard);
    fetchGrants.mockResolvedValue({ grants: [], applicationConsents: [] });
    confirm();
    await screen.findByText(/has not authorized/);
    expect(screen.queryByText(/taskboard|session cleanup|try again/i)).toBeNull();
    expect(mockDelete.mock.calls).toEqual([[consentPath, { retry: 0 }]]);
  });

  it('counts only failed revocations when another device only failed session cleanup', async () => {
    fetchGrants.mockResolvedValue({ grants: notesGrants });
    mockDelete
      .mockRejectedValueOnce(apiError('oidc.failed_to_cleanup_session_authorization'))
      .mockRejectedValueOnce(new Error('Offline'));
    renderApps();
    await click('Revoke all access for Notes?');
    fetchGrants.mockResolvedValue({ grants: [notesGrants[1]] });
    confirm();
    await screen.findByText(
      'Couldn’t revoke 1 device authorization for Notes. Please try again later.'
    );
    expect(screen.queryByText(/session cleanup/i)).toBeNull();
    expect(screen.getByRole('link', { name: 'Notes' })).toBeTruthy();
  });

  it('keeps cached apps available while SWR retries a failed refresh without repeating writes', async () => {
    renderApps();
    await click(revokeTaskBoard);
    const finishRefresh = jest.fn();
    fetchGrants.mockRejectedValueOnce(new Error('Offline')).mockReturnValueOnce(
      new Promise((resolve) => {
        finishRefresh.mockImplementation(resolve);
      })
    );
    confirm();
    await waitFor(() => {
      expect(fetchGrants).toHaveBeenCalledTimes(3);
    });
    expect(screen.getByText('Engineering')).toBeTruthy();
    expect(screen.getByRole<HTMLButtonElement>('button', { name: revokeTaskBoard }).disabled).toBe(
      false
    );
    expect(screen.queryByRole('button', { name: 'Refresh list' })).toBeNull();
    finishRefresh({ grants: [] });
    await screen.findByText(/has not authorized/);
    expect(mockDelete.mock.calls).toEqual([[consentPath, { retry: 0 }]]);
  });

  it('removes a dynamic app without an error when only session cleanup fails', async () => {
    fetchGrants.mockResolvedValue({ grants: [notesGrants[0]] });
    mockDelete.mockRejectedValueOnce(apiError('oidc.failed_to_cleanup_session_authorization'));
    renderApps();
    await click('Revoke all access for Notes?');
    fetchGrants.mockResolvedValue({ grants: [] });
    confirm();
    await screen.findByText(/has not authorized/);
    expect(screen.queryByText(/notes|session cleanup|try again/i)).toBeNull();
    expect(mockDelete.mock.calls).toEqual([[`${grantsPath}/phone`, { retry: 0 }]]);
  });

  it('links a dynamic app to its metadata and only revokes its device grants', async () => {
    fetchGrants.mockResolvedValue({ grants: notesGrants });
    renderApps();
    const link = await screen.findByRole('link', { name: 'Notes' });
    expect(link.getAttribute('href')).toBe(notes.id);
    expect(screen.queryByText('Organizations:')).toBeNull();
    await click('Revoke all access for Notes?');
    expect(screen.getByRole('dialog').textContent).toContain(
      'all access this user has granted to Notes'
    );
    confirm();
    await waitFor(() => {
      expect(fetchGrants).toHaveBeenCalledTimes(2);
    });
    expect(mockDelete.mock.calls).toEqual([
      [`${grantsPath}/phone`, { retry: 0 }],
      [`${grantsPath}/laptop`, { retry: 0 }],
    ]);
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
  });
});

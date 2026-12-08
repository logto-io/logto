/* eslint-disable max-lines -- Comprehensive UI, revocation, and step-up coverage for incremental organization consent. */
import { AccountCenterControlValue, LogtoAcr } from '@logto/schemas';
import { fireEvent, waitFor, within } from '@testing-library/react';
import { HTTPError, type NormalizedOptions } from 'ky';
import { Route, Routes } from 'react-router-dom';

import renderWithPageContext, {
  mockAccountCenterSettings,
} from '@ac/__mocks__/RenderWithPageContext';
import {
  getGrants,
  getSessions,
  revokeApplication,
  revokeApplicationConsentOrganization,
  revokeGrant,
} from '@ac/apis/sessions';
import { sessionsRoute } from '@ac/constants/routes';
import { setupI18nForTesting } from '@ac/jest.setup';
import { accountStorage } from '@ac/utils/session-storage';
import {
  completePendingStepUp,
  handlePendingStepUpOnPageLoad,
  startPendingStepUp,
  type PendingStepUpAction,
} from '@ac/utils/step-up';

import Sessions from '.';
import type { AccountGrant } from './utils';

const mockEnv = { isDevFeaturesEnabled: true };

jest.mock('@ac/constants/env', () => ({
  __esModule: true,
  get isDevFeaturesEnabled() {
    return mockEnv.isDevFeaturesEnabled;
  },
}));

const mockGetAccessToken = jest.fn().mockResolvedValue('access-token');
const mockGetIdTokenClaims = jest.fn();
const mockSignIn = jest.fn();

jest.mock('@logto/react', () => ({
  useLogto: () => ({
    getAccessToken: mockGetAccessToken,
    getIdTokenClaims: mockGetIdTokenClaims,
    signIn: mockSignIn,
  }),
}));

jest.mock('@ac/apis/sessions', () => ({
  getSessions: jest.fn(),
  revokeSession: jest.fn(),
  getGrants: jest.fn(),
  revokeGrant: jest.fn(),
  revokeApplication: jest.fn(),
  revokeApplicationConsentOrganization: jest.fn(),
}));

const mockGetSessions = getSessions as jest.MockedFunction<typeof getSessions>;
const mockGetGrants = getGrants as jest.MockedFunction<typeof getGrants>;
const mockRevokeGrant = revokeGrant as jest.MockedFunction<typeof revokeGrant>;
const mockRevokeApplication = revokeApplication as jest.MockedFunction<typeof revokeApplication>;
const mockRevokeApplicationConsentOrganization =
  revokeApplicationConsentOrganization as jest.MockedFunction<
    typeof revokeApplicationConsentOrganization
  >;

const challenge =
  'Bearer error="insufficient_user_authentication", ' +
  'error_description="Recent user authentication is required", ' +
  'acr_values="urn:logto:acr:1fa", max_age="600"';

const createChallengeError = () =>
  new HTTPError(
    {
      status: 401,
      headers: { get: (name: string) => (name === 'www-authenticate' ? challenge : null) },
    } as unknown as Response,
    {} as Request,
    {} as NormalizedOptions
  );

const createNotFoundError = () =>
  new HTTPError(
    {
      status: 404,
      headers: { get: () => null },
      json: async () => ({ code: 'entity.not_found', message: 'Not found.' }),
    } as unknown as Response,
    {} as Request,
    {} as NormalizedOptions
  );

const createIdTokenClaims = (authTime = Math.floor(Date.now() / 1000) - 60) => ({
  acr: LogtoAcr.FirstFactor,
  auth_time: authTime,
});

const createGrant = (
  id: string,
  {
    applicationId = 'app-id',
    applicationName = 'Third-party app',
    organizations,
  }: {
    applicationId?: string;
    applicationName?: string;
    organizations?: AccountGrant['organizations'];
  } = {}
): AccountGrant => ({
  id,
  payload: {
    exp: 1_900_000_000,
    iat: 1_800_000_000,
    jti: `${id}-jti`,
    kind: 'Grant',
    clientId: applicationId,
    accountId: 'user-id',
  },
  expiresAt: 1_900_000_000,
  application: { id: applicationId, name: applicationName },
  ...(organizations ? { organizations } : undefined),
});

const prepareResumableStepUp = (action: PendingStepUpAction) => {
  startPendingStepUp(action, '/account/sessions');
  handlePendingStepUpOnPageLoad({ pathname: '/account', search: '?code=code&state=state' });
  completePendingStepUp();
  handlePendingStepUpOnPageLoad({ pathname: '/account', search: '' });
};

const renderSessions = ({
  sessionControl = AccountCenterControlValue.Edit,
  setToast = jest.fn(),
}: {
  sessionControl?: AccountCenterControlValue;
  setToast?: jest.Mock;
} = {}) => ({
  setToast,
  ...renderWithPageContext(
    <Routes>
      <Route path={sessionsRoute} element={<Sessions />} />
    </Routes>,
    {
      initialEntries: [sessionsRoute],
      future: { v7_relativeSplatPath: true, v7_startTransition: true },
    },
    {
      pageContext: {
        setToast,
        accountCenterSettings: {
          ...mockAccountCenterSettings,
          fields: {
            ...mockAccountCenterSettings.fields,
            session: sessionControl,
          },
        },
      },
    }
  ),
});

describe('<Sessions /> organization consent and composite app revocation', () => {
  beforeAll(async () => {
    await setupI18nForTesting({
      translation: {
        action: { cancel: 'Cancel' },
        account_center: {
          security: { manage: 'Manage' },
          sessions: {
            loading: 'Loading...',
            connected_organizations: 'Connected organizations',
            revoke_grant: 'Remove app',
            revoke_grant_title: 'Remove third-party app access',
            revoke_grant_description: 'Remove app description',
            revoke_organization: 'Remove org',
            revoke_organization_title: 'Remove organization access',
            revoke_organization_description: 'Revoke {{organization}} for {{application}}.',
            revoke_organization_success: 'Organization access removed successfully.',
          },
        },
      },
    });
  });

  beforeEach(() => {
    jest.resetAllMocks();
    window.sessionStorage.clear();
    // eslint-disable-next-line @silverhand/fp/no-mutation -- enable feature flag for each test case
    mockEnv.isDevFeaturesEnabled = true;
    mockGetAccessToken.mockResolvedValue('access-token');
    mockGetIdTokenClaims.mockResolvedValue(createIdTokenClaims());
    mockGetSessions.mockResolvedValue({ sessions: [] });
    mockGetGrants.mockResolvedValue({ grants: [] });
    mockRevokeGrant.mockResolvedValue();
    mockRevokeApplication.mockResolvedValue();
    mockRevokeApplicationConsentOrganization.mockResolvedValue();
  });

  it('displays connected organizations only for registered third-party apps with organizations', async () => {
    mockGetGrants.mockResolvedValue({
      grants: [
        createGrant('grant-1', {
          applicationId: 'app-with-orgs',
          applicationName: 'Workspace App',
          organizations: [
            { id: 'org-1', name: 'Org One' },
            { id: 'org-2', name: 'Org Two' },
          ],
        }),
        createGrant('grant-2', {
          applicationId: 'app-empty-orgs',
          applicationName: 'Empty Orgs App',
          organizations: [],
        }),
        createGrant('grant-3', {
          applicationId: 'https://client.example.com/oauth/metadata.json',
          applicationName: 'CIMD App',
        }),
      ],
    });

    const { getAllByText, getByText } = renderSessions();

    await waitFor(() => {
      expect(getByText('Workspace App')).not.toBeNull();
    });

    expect(getAllByText('Connected organizations')).toHaveLength(1);
    expect(getByText('Org One')).not.toBeNull();
    expect(getByText('Org Two')).not.toBeNull();
    expect(getByText('Empty Orgs App')).not.toBeNull();
    expect(getByText('CIMD App')).not.toBeNull();
  });

  it('displays connected organizations in read-only mode without destructive actions', async () => {
    mockGetGrants.mockResolvedValue({
      grants: [
        createGrant('grant-1', {
          organizations: [{ id: 'org-1', name: 'Org One' }],
        }),
      ],
    });

    const { getByText, queryByRole } = renderSessions({
      sessionControl: AccountCenterControlValue.ReadOnly,
    });

    await waitFor(() => {
      expect(getByText('Org One')).not.toBeNull();
    });

    expect(queryByRole('button', { name: 'Remove org' })).toBeNull();
    expect(queryByRole('button', { name: 'Remove app' })).toBeNull();
  });

  it('revokes a single organization with confirmation, immediate UI update, and success toast', async () => {
    mockGetGrants.mockResolvedValue({
      grants: [
        createGrant('grant-1', {
          organizations: [
            { id: 'org-1', name: 'Org One' },
            { id: 'org-2', name: 'Org Two' },
          ],
        }),
      ],
    });

    const { getAllByRole, getAllByText, getByText, queryByText, setToast } = renderSessions();

    await waitFor(() => {
      expect(getByText('Org One')).not.toBeNull();
    });

    const firstOrgItem = getAllByRole('listitem')[0]!;
    fireEvent.click(within(firstOrgItem).getByRole('button', { name: 'Remove org' }));

    expect(getByText('Revoke Org One for Third-party app.')).not.toBeNull();
    fireEvent.click(getAllByText('Remove org').at(-1)!);

    await waitFor(() => {
      expect(mockRevokeApplicationConsentOrganization).toHaveBeenCalledWith(
        'access-token',
        'app-id',
        'org-1'
      );
    });

    expect(queryByText('Org One')).toBeNull();
    expect(getByText('Org Two')).not.toBeNull();
    expect(getByText('Third-party app')).not.toBeNull();
    expect(setToast).toHaveBeenCalledWith('Organization access removed successfully.');

    // Removing the last organization hides the Connected organizations section while keeping the app row.
    const remainingOrgItem = getAllByRole('listitem')[0]!;
    fireEvent.click(within(remainingOrgItem).getByRole('button', { name: 'Remove org' }));
    fireEvent.click(getAllByText('Remove org').at(-1)!);

    await waitFor(() => {
      expect(mockRevokeApplicationConsentOrganization).toHaveBeenCalledWith(
        'access-token',
        'app-id',
        'org-2'
      );
    });

    expect(queryByText('Org Two')).toBeNull();
    expect(queryByText('Connected organizations')).toBeNull();
    expect(getByText('Third-party app')).not.toBeNull();
  });

  it('starts proactive step-up when revoking an organization with a stale identity proof', async () => {
    mockGetGrants.mockResolvedValue({
      grants: [
        createGrant('grant-1', {
          organizations: [{ id: 'org-1', name: 'Org One' }],
        }),
      ],
    });

    const { getAllByText, getByText } = renderSessions();

    await waitFor(() => {
      expect(getByText('Org One')).not.toBeNull();
    });

    mockGetIdTokenClaims.mockResolvedValue(
      createIdTokenClaims(Math.floor(Date.now() / 1000) - 600)
    );

    fireEvent.click(getByText('Remove org'));
    fireEvent.click(getAllByText('Remove org').at(-1)!);

    await waitFor(() => {
      expect(mockSignIn).toHaveBeenCalledTimes(1);
    });

    expect(mockRevokeApplicationConsentOrganization).not.toHaveBeenCalled();
    expect(accountStorage.pendingStepUp.get()).toMatchObject({
      action: {
        type: 'revoke-grant-organization',
        applicationId: 'app-id',
        organizationId: 'org-1',
      },
      phase: 'authorizing',
    });
  });

  it('starts reactive step-up when single-organization revocation is challenged', async () => {
    mockGetGrants.mockResolvedValue({
      grants: [
        createGrant('grant-1', {
          organizations: [{ id: 'org-1', name: 'Org One' }],
        }),
      ],
    });
    mockRevokeApplicationConsentOrganization.mockRejectedValueOnce(createChallengeError());

    const { getAllByText, getByText } = renderSessions();

    await waitFor(() => {
      expect(getByText('Org One')).not.toBeNull();
    });

    fireEvent.click(getByText('Remove org'));
    fireEvent.click(getAllByText('Remove org').at(-1)!);

    await waitFor(() => {
      expect(mockSignIn).toHaveBeenCalledTimes(1);
    });

    expect(mockRevokeApplicationConsentOrganization).toHaveBeenCalledWith(
      'access-token',
      'app-id',
      'org-1'
    );
    expect(accountStorage.pendingStepUp.get()).toMatchObject({
      action: {
        type: 'revoke-grant-organization',
        applicationId: 'app-id',
        organizationId: 'org-1',
      },
      phase: 'authorizing',
    });
  });

  it('runs a resumed single-organization revocation once, shows a toast, and reloads the lists', async () => {
    prepareResumableStepUp({
      type: 'revoke-grant-organization',
      applicationId: 'app-id',
      organizationId: 'org-1',
    });

    const { setToast, unmount } = renderSessions();

    await waitFor(() => {
      expect(mockRevokeApplicationConsentOrganization).toHaveBeenCalledWith(
        'access-token',
        'app-id',
        'org-1'
      );
      expect(mockGetGrants).toHaveBeenCalledWith('access-token');
    });

    expect(setToast).toHaveBeenCalledWith('Organization access removed successfully.');

    unmount();
    renderSessions();
    await waitFor(() => {
      expect(mockGetGrants).toHaveBeenCalledTimes(2);
    });

    expect(mockRevokeApplicationConsentOrganization).toHaveBeenCalledTimes(1);
    expect(mockSignIn).not.toHaveBeenCalled();
  });

  it('reloads the lists when a resumed single-organization revocation fails', async () => {
    mockGetGrants.mockResolvedValue({
      grants: [
        createGrant('grant-1', {
          organizations: [{ id: 'org-1', name: 'Org One' }],
        }),
      ],
    });
    mockRevokeApplicationConsentOrganization.mockRejectedValueOnce(createNotFoundError());
    prepareResumableStepUp({
      type: 'revoke-grant-organization',
      applicationId: 'app-id',
      organizationId: 'org-1',
    });

    const { getByText } = renderSessions();

    await waitFor(() => {
      expect(getByText('Org One')).not.toBeNull();
    });

    expect(mockRevokeApplicationConsentOrganization).toHaveBeenCalledTimes(1);
    expect(mockGetGrants).toHaveBeenCalledTimes(1);
    expect(mockSignIn).not.toHaveBeenCalled();
  });

  it('uses composite application revocation under dev features instead of per-grant revocation', async () => {
    mockGetGrants.mockResolvedValue({
      grants: [createGrant('grant-1'), createGrant('grant-2')],
    });

    const { getAllByText, getByText, queryByText } = renderSessions();

    await waitFor(() => {
      expect(getByText('Remove app')).not.toBeNull();
    });

    fireEvent.click(getByText('Remove app'));
    fireEvent.click(getAllByText('Remove app').at(-1)!);

    await waitFor(() => {
      expect(mockRevokeApplication).toHaveBeenCalledWith('access-token', 'app-id');
    });

    expect(mockRevokeGrant).not.toHaveBeenCalled();
    expect(queryByText('Third-party app')).toBeNull();
  });

  it('supports reactive step-up and resume for composite application revocation', async () => {
    mockGetGrants.mockResolvedValue({
      grants: [createGrant('grant-1'), createGrant('grant-2')],
    });
    mockRevokeApplication.mockRejectedValueOnce(createChallengeError());

    const { getAllByText, getByText, unmount } = renderSessions();

    await waitFor(() => {
      expect(getByText('Remove app')).not.toBeNull();
    });

    fireEvent.click(getByText('Remove app'));
    fireEvent.click(getAllByText('Remove app').at(-1)!);

    await waitFor(() => {
      expect(mockSignIn).toHaveBeenCalledTimes(1);
    });

    expect(mockRevokeApplication).toHaveBeenCalledWith('access-token', 'app-id');
    expect(mockRevokeGrant).not.toHaveBeenCalled();
    expect(accountStorage.pendingStepUp.get()).toMatchObject({
      action: { type: 'revoke-grant', applicationId: 'app-id', grantIds: ['grant-1', 'grant-2'] },
      phase: 'authorizing',
    });

    unmount();

    prepareResumableStepUp({
      type: 'revoke-grant',
      applicationId: 'app-id',
      grantIds: ['grant-1', 'grant-2'],
    });

    renderSessions();

    await waitFor(() => {
      expect(mockRevokeApplication).toHaveBeenCalledTimes(2);
      expect(mockGetGrants).toHaveBeenCalledTimes(2);
    });

    expect(mockRevokeGrant).not.toHaveBeenCalled();
  });

  it('preserves legacy UI and per-grant revocation when dev features are disabled', async () => {
    // eslint-disable-next-line @silverhand/fp/no-mutation -- test legacy flag-off behavior
    mockEnv.isDevFeaturesEnabled = false;
    mockGetGrants.mockResolvedValue({
      grants: [
        createGrant('grant-1', { organizations: [{ id: 'org-1', name: 'Org One' }] }),
        createGrant('grant-2', { organizations: [{ id: 'org-1', name: 'Org One' }] }),
      ],
    });
    prepareResumableStepUp({
      type: 'revoke-grant-organization',
      applicationId: 'app-id',
      organizationId: 'org-1',
    });

    const { getAllByText, getByText, queryByText } = renderSessions();

    await waitFor(() => {
      expect(getByText('Third-party app')).not.toBeNull();
    });

    expect(mockRevokeApplicationConsentOrganization).not.toHaveBeenCalled();
    expect(queryByText('Connected organizations')).toBeNull();
    expect(queryByText('Org One')).toBeNull();

    fireEvent.click(getByText('Remove app'));
    fireEvent.click(getAllByText('Remove app').at(-1)!);

    await waitFor(() => {
      expect(mockRevokeGrant).toHaveBeenCalledWith('access-token', 'grant-1');
      expect(mockRevokeGrant).toHaveBeenCalledWith('access-token', 'grant-2');
    });

    expect(mockRevokeApplication).not.toHaveBeenCalled();
  });
});
/* eslint-enable max-lines */

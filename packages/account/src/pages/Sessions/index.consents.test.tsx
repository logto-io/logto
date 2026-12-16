import resource from '@logto/phrases-experience';
import { AccountCenterControlValue, LogtoAcr } from '@logto/schemas';
import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import { HTTPError, type NormalizedOptions } from 'ky';
import ReactModal from 'react-modal';

import renderWithPageContext, {
  mockAccountCenterSettings,
} from '@ac/__mocks__/RenderWithPageContext';
import { setupI18nForTesting } from '@ac/jest.setup';
import { accountStorage } from '@ac/utils/session-storage';
import { completePendingStepUp, handlePendingStepUpOnPageLoad } from '@ac/utils/step-up';

import Sessions from '.';

const mockGetIdTokenClaims = jest.fn();
const mockSignIn = jest.fn();
const mockGet = jest.fn();
const mockDelete = jest.fn();
const mockDevFeaturesEnabled = jest.fn(() => true);
const setToast = jest.fn();

jest.mock('@ac/constants/env', () => ({
  get isDevFeaturesEnabled() {
    return mockDevFeaturesEnabled();
  },
}));

jest.mock('@logto/react', () => ({
  useLogto: () => ({
    getAccessToken: async () => 'access-token',
    getIdTokenClaims: mockGetIdTokenClaims,
    signIn: mockSignIn,
  }),
}));

jest.mock('@ac/apis/base-ky', () => ({
  createAuthenticatedKy: () => ({ get: mockGet, delete: mockDelete }),
}));

const taskBoard = { id: 'task/board?', name: 'TaskBoard' };
const wiki = { id: 'wiki', name: 'Wiki' };
const engineering = { id: 'engineering/berlin#', name: 'Engineering' };
const marketing = { id: 'marketing', name: 'Marketing' };
const grant = (id: string, iat: number, application = taskBoard) => ({
  id,
  application,
  payload: { clientId: application.id, iat },
});
const grants = [grant('phone', 1_800_000_000), grant('laptop', 1_700_000_000)];
const applicationConsents = [
  { application: taskBoard, organizations: [engineering, marketing] },
  { application: wiki, organizations: [marketing] },
];
const respondWith = (data: unknown) => {
  mockGet.mockImplementation((path: string) => ({
    json: async () => (path === '/api/my-account/sessions' ? { sessions: [] } : data),
  }));
};

const renderSessions = (session = AccountCenterControlValue.Edit) => {
  const view = renderWithPageContext(
    <Sessions />,
    {},
    {
      pageContext: {
        setToast,
        accountCenterSettings: {
          ...mockAccountCenterSettings,
          fields: { ...mockAccountCenterSettings.fields, session },
        },
      },
    }
  );
  ReactModal.setAppElement(view.container);
  return view;
};

const button = (name: string) => screen.getByRole('button', { name });
const click = (name: string) => {
  fireEvent.click(button(name));
};
const confirm = (name: string) => {
  fireEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name }));
};
const organization = {
  label: 'Revoke TaskBoard’s access to Engineering',
  confirmText: 'Revoke access',
  path: '/api/my-account/applications/task%2Fboard%3F/consent-organizations/engineering%2Fberlin%23',
  action: {
    type: 'revoke-organization-access',
    applicationId: taskBoard.id,
    organizationId: engineering.id,
  },
};
const application = {
  label: 'Revoke all access · TaskBoard',
  confirmText: 'Revoke all access',
  path: '/api/my-account/applications/task%2Fboard%3F',
  action: { type: 'revoke-application-access', applicationId: taskBoard.id },
};

const apiError = (status: number, code: string, message: string) =>
  new HTTPError(
    {
      status,
      headers: {
        get: () =>
          status === 401
            ? 'Bearer error="insufficient_user_authentication", acr_values="urn:logto:acr:1fa", max_age="120"'
            : null,
      },
      json: async () => ({ code, message }),
    } as unknown as Response,
    {} as Request,
    {} as NormalizedOptions
  );
const challenge = apiError(401, 'verification_record.permission_denied', 'Verify again.');
const cleanupError = apiError(500, 'oidc.failed_to_revoke_grant', 'Failed to revoke grant.');
const completeStepUp = () => {
  handlePendingStepUpOnPageLoad({ pathname: '/account', search: '?code=code&state=state' });
  completePendingStepUp();
  handlePendingStepUpOnPageLoad({ pathname: '/account', search: '' });
};

describe('Sessions third-party access', () => {
  beforeAll(async () => {
    await setupI18nForTesting(resource.en);
  });
  beforeEach(() => {
    jest.resetAllMocks();
    mockDevFeaturesEnabled.mockReturnValue(true);
    window.sessionStorage.clear();
    mockGetIdTokenClaims.mockResolvedValue({
      acr: LogtoAcr.FirstFactor,
      auth_time: Math.floor(Date.now() / 1000),
    });
    respondWith({ grants, applicationConsents });
  });

  it('keeps the earliest active grant after removing the last organization, but drops a consent-only row', async () => {
    renderSessions();
    await screen.findByText('TaskBoard');
    expect(mockGet).toHaveBeenCalledWith('/api/my-account/grants', {
      searchParams: { appType: 'thirdParty' },
    });
    const time = screen.getByText(/^Authorized .*2023/);
    expect(screen.getByText('No active device authorizations')).not.toBeNull();
    click(organization.label);
    confirm(organization.confirmText);
    await waitFor(() => {
      expect(screen.queryByText('Engineering')).toBeNull();
    });
    expect(mockDelete).toHaveBeenCalledWith(organization.path, { retry: 0 });
    click('Revoke TaskBoard’s access to Marketing');
    confirm(organization.confirmText);
    await waitFor(() => {
      expect(screen.getAllByText('Marketing')).toHaveLength(1);
    });
    expect(time.isConnected).toBe(true);
    click('Revoke Wiki’s access to Marketing');
    confirm(organization.confirmText);
    await waitFor(() => {
      expect(screen.queryByText('Wiki')).toBeNull();
    });
    expect(screen.queryByText('Organizations:')).toBeNull();
    expect(screen.getByText('TaskBoard')).not.toBeNull();
    expect(mockGet).toHaveBeenCalledTimes(2);
  });

  it.each([
    [taskBoard, application.path],
    [wiki, '/api/my-account/applications/wiki'],
  ] as const)('removes only %s with one request regardless of grant count', async (app, path) => {
    renderSessions();
    await screen.findByText(app.name);
    click(`Revoke all access · ${app.name}`);
    confirm(application.confirmText);
    await waitFor(() => {
      expect(screen.queryByText(app.name)).toBeNull();
    });
    expect(mockDelete).toHaveBeenCalledTimes(1);
    expect(mockDelete).toHaveBeenCalledWith(path, { retry: 0 });
    expect(mockGet).toHaveBeenCalledTimes(2);
  });

  it('disambiguates collapsed names and cancels without checking identity or revoking', async () => {
    respondWith({
      grants: [],
      applicationConsents: [
        {
          application: wiki,
          organizations: [engineering, marketing, { id: 'london', name: 'Engineering' }],
        },
      ],
    });
    renderSessions();
    await screen.findByText('Engineering (engineering/berlin#)');
    expect(screen.queryByText('Engineering (london)')).toBeNull();
    click('Show 1 more');
    click('Revoke Wiki’s access to Engineering (london)');
    expect(screen.getByRole('dialog').textContent).toContain('Engineering (london) on all devices');
    confirm('Cancel');
    click('Show less');
    click('Revoke all access · Wiki');
    expect(screen.getByRole('dialog').textContent).toContain('Marketing, and Engineering (london)');
    confirm('Cancel');
    expect(mockGetIdTokenClaims).toHaveBeenCalledTimes(1);
    expect(mockDelete).not.toHaveBeenCalled();
  });

  it('retains per-grant removal for dynamic clients', async () => {
    const calendar = { id: 'https://calendar.example/client.json', name: 'Calendar' };
    respondWith({ grants: [grant('desktop', 1_800_000_000, calendar)] });
    renderSessions();
    await screen.findByText('Dynamic app');
    expect(screen.getByText(/Client ID:/)).not.toBeNull();
    expect(screen.queryByText('Organizations:')).toBeNull();
    click('Revoke all access · Calendar');
    expect(screen.getByRole('dialog').textContent).not.toContain('organization');
    confirm(application.confirmText);
    await waitFor(() => {
      expect(mockDelete).toHaveBeenCalledWith('/api/my-account/grants/desktop');
    });
  });

  it('locks both actions on the app while checking identity', async () => {
    renderSessions();
    await screen.findByText('TaskBoard');
    click(organization.label);
    confirm(organization.confirmText);
    expect(button(organization.label).hasAttribute('disabled')).toBe(true);
    expect(button(application.label).hasAttribute('disabled')).toBe(true);
    await waitFor(() => {
      expect(button(application.label).hasAttribute('disabled')).toBe(false);
    });
  });

  it.each([
    {
      target: organization,
      error: apiError(404, 'entity.not_found', 'Organization not found.'),
      message: 'Organization not found.',
    },
    { target: application, error: cleanupError, message: 'Failed to revoke grant.' },
  ])(
    'keeps the list and reports the server message after $target.label fails',
    async ({ target, error, message }) => {
      mockDelete.mockRejectedValueOnce(error);
      renderSessions();
      await screen.findByText('TaskBoard');
      click(target.label);
      confirm(target.confirmText);
      await waitFor(() => {
        expect(setToast).toHaveBeenCalledWith(message);
      });
      expect(button(organization.label).hasAttribute('disabled')).toBe(false);
      expect(mockGet).toHaveBeenCalledTimes(2);
      expect(mockSignIn).not.toHaveBeenCalled();
    }
  );

  describe.each([organization, application])('$label', ({ action, label, confirmText, path }) => {
    it.each(['stale', 'challenged'])(
      'resumes only once after a %s proof and reloads after success',
      async (scenario) => {
        const { unmount } = renderSessions();
        await screen.findByText('TaskBoard');
        const stale = scenario === 'stale';
        if (stale) {
          mockGetIdTokenClaims.mockResolvedValueOnce({});
        } else {
          mockDelete.mockRejectedValueOnce(challenge);
        }
        click(label);
        confirm(confirmText);
        await waitFor(() => {
          expect(mockSignIn).toHaveBeenCalledTimes(1);
        });
        expect(mockDelete).toHaveBeenCalledTimes(stale ? 0 : 1);
        expect(mockSignIn).toHaveBeenCalledWith(
          expect.objectContaining({
            extraParams: { acr_values: LogtoAcr.FirstFactor, max_age: stale ? '540' : '120' },
          })
        );
        expect(accountStorage.pendingStepUp.get()?.action).toEqual(action);
        unmount();
        completeStepUp();
        mockDelete.mockClear();
        respondWith({ grants: [], applicationConsents: [applicationConsents[1]] });
        const resumed = renderSessions();
        await screen.findByText('Wiki');
        expect(mockDelete).toHaveBeenCalledWith(path, { retry: 0 });
        expect(mockGet).toHaveBeenCalledTimes(4);
        resumed.unmount();
        renderSessions();
        await screen.findByText('Wiki');
        expect(mockDelete).toHaveBeenCalledTimes(1);
      }
    );

    it.each(['read-only', 'disabled', 'repeated challenge', 'server error'])(
      'reloads after step-up: %s',
      async (scenario) => {
        const { unmount } = renderSessions();
        await screen.findByText('TaskBoard');
        mockGetIdTokenClaims.mockResolvedValueOnce({});
        click(label);
        confirm(confirmText);
        await waitFor(() => {
          expect(mockSignIn).toHaveBeenCalledTimes(1);
        });
        unmount();
        completeStepUp();
        const readOnly = scenario === 'read-only';
        const disabled = scenario === 'disabled';
        mockDevFeaturesEnabled.mockReturnValue(!disabled);
        mockDelete.mockRejectedValueOnce(scenario === 'server error' ? cleanupError : challenge);
        renderSessions(
          readOnly ? AccountCenterControlValue.ReadOnly : AccountCenterControlValue.Edit
        );
        await screen.findByText('TaskBoard');
        expect(mockDelete).toHaveBeenCalledTimes(readOnly || disabled ? 0 : 1);
        expect(mockGet).toHaveBeenCalledTimes(4);
        expect(mockSignIn).toHaveBeenCalledTimes(1);
        expect(accountStorage.pendingStepUp.get()).toBeUndefined();
        if (readOnly) {
          expect(screen.queryByRole('button')).toBeNull();
          expect(screen.getByText('Engineering')).not.toBeNull();
        } else if (disabled) {
          expect(button('Remove')).not.toBeNull();
          expect(screen.queryByText('Wiki')).toBeNull();
        } else {
          expect(setToast).toHaveBeenCalledWith(
            scenario === 'server error' ? 'Failed to revoke grant.' : 'Verify again.'
          );
        }
      }
    );
  });
});

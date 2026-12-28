import resource from '@logto/phrases-experience';
import { AccountCenterControlValue, LogtoAcr } from '@logto/schemas';
import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import { HTTPError, type NormalizedOptions, TimeoutError } from 'ky';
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
const phoneGrant = grant('phone', 1_800_000_000);
const grants = [phoneGrant, grant('laptop', 1_700_000_000)];
const applicationConsents = [
  { application: taskBoard, organizations: [engineering, marketing] },
  { application: wiki, organizations: [marketing] },
];
const respondWith = (data: unknown, sessions: unknown[] = []) => {
  mockGet.mockImplementation((path: string) => ({
    json: async () => (path === '/api/my-account/sessions' ? { sessions } : data),
  }));
};

const renderSessions = (session = AccountCenterControlValue.Edit) => {
  const accountCenterSettings = {
    ...mockAccountCenterSettings,
    fields: { ...mockAccountCenterSettings.fields, session },
  };
  const pageContext = { setToast, accountCenterSettings };
  const view = renderWithPageContext(<Sessions />, {}, { pageContext });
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
const revoke = (label: string, confirmText: string) => {
  click(label);
  confirm(confirmText);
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
const noRetry: unknown = expect.objectContaining({ retry: 0 });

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
const revokeError = apiError(500, 'oidc.failed_to_revoke_grant', 'Failed to revoke grant.');
const completeStepUp = async (unmount: () => void) => {
  await waitFor(() => {
    expect(mockSignIn).toHaveBeenCalledTimes(1);
  });
  unmount();
  handlePendingStepUpOnPageLoad({ pathname: '/account', search: '?code=code&state=state' });
  completePendingStepUp();
  handlePendingStepUpOnPageLoad({ pathname: '/account', search: '' });
};

describe('Sessions third-party access', () => {
  beforeAll(async () => setupI18nForTesting(resource.en));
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

  it('keeps the earliest active grant and drops an app only when no access remains', async () => {
    renderSessions();
    await screen.findByText('TaskBoard');
    expect(mockGet).toHaveBeenCalledWith('/api/my-account/grants', {
      searchParams: { appType: 'thirdParty' },
    });
    const time = screen.getByText(/^Authorized .*2023/);
    expect(screen.getByText('No active device authorizations')).not.toBeNull();
    revoke(organization.label, organization.confirmText);
    await waitFor(() => {
      expect(screen.queryByText('Engineering')).toBeNull();
    });
    expect(mockDelete).toHaveBeenCalledWith(organization.path, { retry: 0 });
    revoke('Revoke TaskBoard’s access to Marketing', organization.confirmText);
    await waitFor(() => {
      expect(screen.getAllByText('Marketing')).toHaveLength(1);
    });
    expect(time.isConnected).toBe(true);
    expect(mockGet).toHaveBeenCalledTimes(2);

    respondWith({ grants, applicationConsents: [] });
    revoke('Revoke Wiki’s access to Marketing', organization.confirmText);
    await waitFor(() => {
      expect(screen.queryByText('Wiki')).toBeNull();
    });
    expect(screen.queryByText('Organizations:')).toBeNull();
    expect(screen.getByText('TaskBoard')).not.toBeNull();
  });

  it.each([
    { app: taskBoard, remaining: wiki, path: application.path },
    { app: wiki, remaining: taskBoard, path: '/api/my-account/applications/wiki' },
  ])(
    'removes only $app.name with one request regardless of grant count',
    async ({ app, remaining, path }) => {
      renderSessions();
      await screen.findByText(app.name);
      revoke(`Revoke all access · ${app.name}`, application.confirmText);
      await waitFor(() => {
        expect(screen.queryByText(app.name)).toBeNull();
      });
      expect(screen.getByText(remaining.name)).not.toBeNull();
      expect(mockDelete.mock.calls).toEqual([[path, noRetry]]);
      expect(mockGet).toHaveBeenCalledTimes(2);
    }
  );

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
    expect(screen.queryByText('Engineering (london)')).toBeNull();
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
    expect(screen.getByText(/all access you’ve granted to Calendar/)).not.toBeNull();
    confirm(application.confirmText);
    await screen.findByText('No authorized third-party applications.');
    expect(mockDelete).toHaveBeenCalledWith('/api/my-account/grants/desktop', expect.anything());
  });

  it('locks all revocations while checking identity', async () => {
    respondWith({ grants, applicationConsents }, [{ payload: { uid: 'phone' } }]);
    renderSessions();
    await screen.findByText('TaskBoard');
    revoke(organization.label, organization.confirmText);
    expect(button(organization.label).hasAttribute('disabled')).toBe(true);
    expect(button(application.label).hasAttribute('disabled')).toBe(true);
    expect(button('Revoke all access · Wiki').hasAttribute('disabled')).toBe(true);
    expect(button('Sign out').hasAttribute('disabled')).toBe(true);
    await waitFor(() => {
      expect(button(application.label).hasAttribute('disabled')).toBe(false);
    });
  });

  it('unlocks revocation and discards the pending action if verification cannot start', async () => {
    renderSessions();
    await screen.findByText('TaskBoard');
    mockGetIdTokenClaims.mockResolvedValueOnce({});
    mockSignIn.mockRejectedValueOnce(new TimeoutError({} as Request));
    revoke(application.label, application.confirmText);
    await waitFor(() => {
      expect(setToast).toHaveBeenCalledWith('Request timeout.');
    });
    expect(accountStorage.pendingStepUp.get()).toBeUndefined();
    expect(button(application.label).hasAttribute('disabled')).toBe(false);
    expect(mockDelete).not.toHaveBeenCalled();
  });

  it('keeps user consent without devices or organizations until all access is revoked', async () => {
    const consent = { application: taskBoard, organizations: [engineering] };
    respondWith({ grants: [phoneGrant], applicationConsents: [consent] }, [
      { payload: { uid: 'phone' } },
    ]);
    renderSessions();
    await screen.findByText('TaskBoard');
    respondWith({ grants: [], applicationConsents: [consent] });
    revoke('Sign out', 'Sign out');
    expect(button(application.label).hasAttribute('disabled')).toBe(true);
    await screen.findByText('No active device authorizations');
    expect(screen.queryByText('Sign out')).toBeNull();

    respondWith({ grants: [], applicationConsents: [{ ...consent, organizations: [] }] });
    revoke(organization.label, organization.confirmText);
    await waitFor(() => {
      expect(screen.queryByText('Organizations:')).toBeNull();
    });
    expect(screen.getByText('No active device authorizations')).not.toBeNull();

    click(application.label);
    expect(screen.getByText(/all access you’ve granted to TaskBoard/)).not.toBeNull();
    confirm(application.confirmText);
    await screen.findByText('No authorized third-party applications.');
    expect(mockDelete).toHaveBeenLastCalledWith(application.path, noRetry);
  });

  it('refreshes stale organizations and reports the server message on a 404', async () => {
    mockDelete.mockRejectedValueOnce(apiError(404, 'entity.not_found', 'Organization not found.'));
    renderSessions();
    await screen.findByText('TaskBoard');
    respondWith({ grants });
    revoke(organization.label, organization.confirmText);
    await waitFor(() => {
      expect(screen.queryByText('Engineering')).toBeNull();
    });
    expect(setToast).toHaveBeenCalledWith('Organization not found.');
    expect(button(application.label).hasAttribute('disabled')).toBe(false);
    expect(mockGet).toHaveBeenCalledTimes(4);
    expect(mockSignIn).not.toHaveBeenCalled();
  });

  describe.each(['direct', 'after step-up'])('failed TaskBoard revocation: %s', (scenario) => {
    it.each(['one grant', 'organizations', 'no access'])(
      'shows the refreshed list with %s left',
      async (remaining) => {
        const { unmount } = renderSessions();
        await screen.findByText(/^Authorized .*2023/);
        mockDelete.mockRejectedValueOnce(revokeError);
        if (scenario === 'after step-up') {
          mockGetIdTokenClaims.mockResolvedValueOnce({});
        }
        respondWith({
          grants: remaining === 'one grant' ? [phoneGrant] : [],
          applicationConsents:
            remaining === 'organizations' ? applicationConsents : [applicationConsents[1]],
        });
        revoke(application.label, application.confirmText);
        if (scenario === 'after step-up') {
          await completeStepUp(unmount);
          renderSessions();
        }
        await waitFor(() => {
          expect(screen.getByText('Wiki')).not.toBeNull();
          expect(screen.queryByText(/^Authorized .*2023/)).toBeNull();
        });
        expect(setToast).toHaveBeenCalledWith('Failed to revoke grant.');
        expect(mockGet).toHaveBeenCalledTimes(4);
        expect(mockDelete.mock.calls).toEqual([[application.path, noRetry]]);
        const hasAccess = remaining !== 'no access';
        if (hasAccess) {
          expect(screen.queryByText('Engineering') !== null).toBe(remaining === 'organizations');
          expect(screen.queryByText(/^Authorized .*2027/) !== null).toBe(remaining === 'one grant');
          click(application.label);
          expect(screen.getByRole('dialog').textContent).toContain('TaskBoard');
          expect(mockDelete).toHaveBeenCalledTimes(1);
          confirm(application.confirmText);
        }
        await waitFor(() => {
          expect(screen.queryByText('TaskBoard')).toBeNull();
        });
        expect(mockDelete).toHaveBeenCalledTimes(hasAccess ? 2 : 1);
        expect(mockDelete).toHaveBeenLastCalledWith(application.path, noRetry);
        expect(button('Revoke Wiki’s access to Marketing')).not.toBeNull();
      }
    );
  });

  describe.each([organization, application])('$label', ({ action, label, confirmText, path }) => {
    it('reports a timeout instead of a grant failure', async () => {
      mockDelete.mockRejectedValueOnce(new TimeoutError({} as Request));
      renderSessions();
      await screen.findByText('TaskBoard');
      revoke(label, confirmText);
      await waitFor(() => {
        expect(setToast).toHaveBeenCalledWith('Request timeout.');
      });
    });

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
        revoke(label, confirmText);
        await waitFor(() => {
          expect(mockSignIn).toHaveBeenCalledTimes(1);
        });
        expect(mockDelete).toHaveBeenCalledTimes(stale ? 0 : 1);
        expect(button(label).hasAttribute('disabled')).toBe(true);
        expect(button('Revoke all access · Wiki').hasAttribute('disabled')).toBe(true);
        expect(mockSignIn).toHaveBeenCalledWith(
          expect.objectContaining({
            extraParams: { acr_values: LogtoAcr.FirstFactor, max_age: stale ? '540' : '120' },
          })
        );
        expect(accountStorage.pendingStepUp.get()?.action).toEqual(action);
        await completeStepUp(unmount);
        mockDelete.mockClear();
        respondWith({ grants: [], applicationConsents: [applicationConsents[1]] });
        const resumed = renderSessions();
        await screen.findByText('Wiki');
        expect(mockDelete).toHaveBeenCalledWith(path, noRetry);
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
        revoke(label, confirmText);
        await completeStepUp(unmount);
        const readOnly = scenario === 'read-only';
        const disabled = scenario === 'disabled';
        mockDevFeaturesEnabled.mockReturnValue(!disabled);
        mockDelete.mockRejectedValueOnce(scenario === 'server error' ? revokeError : challenge);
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

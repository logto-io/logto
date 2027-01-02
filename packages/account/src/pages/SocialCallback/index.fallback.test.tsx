import { ConnectorPlatform } from '@logto/schemas';
import { waitFor } from '@testing-library/react';
import { HTTPError, type NormalizedOptions } from 'ky';
import { Route, Routes } from 'react-router-dom';

import type { PageContextType } from '@ac/Providers/PageContextProvider/PageContext';
import renderWithPageContext, {
  mockAccountCenterSettings,
  mockSignInExperienceSettings,
  mockUserInfo,
} from '@ac/__mocks__/RenderWithPageContext';
import {
  createSocialVerification,
  linkSocialIdentity,
  replaceSocialIdentity,
  verifySocialVerification,
} from '@ac/apis/social';
import {
  getSocialAddRoute,
  getSocialCallbackRoute,
  getSocialChangeRoute,
  securityRoute,
  socialSuccessRoute,
} from '@ac/constants/routes';
import SocialFlow from '@ac/pages/SocialFlow';
import { accountStorage } from '@ac/utils/session-storage';
import {
  getSocialRedirectFallbackContextByState,
  storeSocialRedirectFallbackContext,
} from '@ac/utils/social-redirect-fallback-context';

import SocialCallback from '.';

const mockGetAccessToken = jest.fn().mockResolvedValue('access-token');
const mockRequestStepUp = jest.fn();

jest.mock('@logto/react', () => ({
  useLogto: () => ({
    getAccessToken: mockGetAccessToken,
  }),
}));

jest.mock('@ac/hooks/use-step-up', () => ({
  __esModule: true,
  default: () => ({ requestStepUp: mockRequestStepUp, startStepUp: jest.fn() }),
  useStepUpEntry: () => ({ isReady: true, hasFailed: false }),
}));

jest.mock('@ac/apis/social', () => ({
  createSocialVerification: jest.fn(),
  deleteSocialIdentity: jest.fn(),
  verifySocialVerification: jest.fn(),
  linkSocialIdentity: jest.fn(),
  replaceSocialIdentity: jest.fn(),
}));

const connectorId = 'qq-web';
const mockState = 'ac_mockstatevalue';

const qqConnector = {
  id: connectorId,
  target: 'qq',
  platform: ConnectorPlatform.Web,
  name: { en: 'QQ' },
  logo: 'https://example.com/qq.svg',
  logoDark: 'https://example.com/qq-dark.svg',
};

const createHttpError = (
  code: string,
  status: number,
  message = code,
  headers: Record<string, string> = {}
) =>
  new HTTPError(
    {
      status,
      headers: {
        get: (name: string) => headers[name.toLowerCase()] ?? null,
      },
      json: async () => ({ code, message }),
    } as unknown as Response,
    {} as Request,
    {} as NormalizedOptions
  );

const challenge =
  'Bearer error="insufficient_user_authentication", acr_values="urn:logto:acr:1fa", max_age="600"';

const renderSocialCallback = ({
  pageContext,
  searchParams = `?state=${mockState}&code=auth-code`,
}: {
  readonly pageContext?: Partial<PageContextType>;
  readonly searchParams?: string;
} = {}) =>
  renderWithPageContext(
    <Routes>
      <Route path={getSocialCallbackRoute(':connectorId')} element={<SocialCallback />} />
      <Route path={securityRoute} element={<div>Security page</div>} />
      <Route path={socialSuccessRoute} element={<div>Social success page</div>} />
      <Route path={getSocialAddRoute(':connectorId')} element={<div>Social add page</div>} />
      <Route path={getSocialChangeRoute(':connectorId')} element={<div>Social change page</div>} />
    </Routes>,
    {
      initialEntries: [`${getSocialCallbackRoute(connectorId)}${searchParams}`],
    },
    {
      pageContext: {
        accountCenterSettings: mockAccountCenterSettings,
        experienceSettings: {
          ...mockSignInExperienceSettings,
          socialConnectors: [qqConnector],
        },
        userInfo: {
          ...mockUserInfo,
          identities: {},
        },
        ...pageContext,
      },
    }
  );

const mockLocationAssign = jest.fn();

beforeAll(() => {
  // eslint-disable-next-line @silverhand/fp/no-mutating-methods -- stub window.location.assign in jsdom
  Object.defineProperty(window, 'location', {
    value: { ...window.location, assign: mockLocationAssign },
    writable: true,
  });

  // eslint-disable-next-line @silverhand/fp/no-mutating-methods -- deterministic state UUID for round-trip test
  Object.defineProperty(globalThis, 'crypto', {
    value: {
      ...globalThis.crypto,
      randomUUID: () => '11111111-2222-3333-4444-555555555555',
    },
    writable: true,
  });
});

describe('<SocialCallback /> localStorage fallback', () => {
  beforeEach(() => {
    jest.resetAllMocks();
    mockGetAccessToken.mockResolvedValue('access-token');
    mockRequestStepUp.mockResolvedValue(false);
    jest.mocked(verifySocialVerification).mockResolvedValue({
      verificationRecordId: 'verified-social-record-id',
    });
    jest.mocked(linkSocialIdentity).mockResolvedValue(undefined);
    jest.mocked(replaceSocialIdentity).mockResolvedValue(undefined);
    window.sessionStorage.clear();
    window.localStorage.clear();
    mockLocationAssign.mockClear();
  });

  it('cleans up localStorage fallback on the normal sessionStorage path', async () => {
    const expiresAt = new Date(Date.now() + 600_000).toISOString();
    const refreshUserInfo = jest.fn().mockResolvedValue(undefined);

    accountStorage.socialFlow.setPending(connectorId, {
      verificationRecordId: 'session-record-id',
      expiresAt,
      state: mockState,
      mode: 'add',
    });
    storeSocialRedirectFallbackContext({
      state: mockState,
      connectorId,
      verificationRecordId: 'session-record-id',
      expiresAt,
      mode: 'add',
    });

    const { getByText } = renderSocialCallback({ pageContext: { refreshUserInfo } });

    await waitFor(() => {
      expect(linkSocialIdentity).toHaveBeenCalledWith('access-token', 'session-record-id');
      expect(getByText('Social success page')).toBeTruthy();
    });
    expect(getSocialRedirectFallbackContextByState(mockState)).toBeUndefined();
  });

  it('completes SocialFlow -> lost sessionStorage -> SocialCallback linking round-trip', async () => {
    const expiresAt = new Date(Date.now() + 600_000).toISOString();
    jest.mocked(createSocialVerification).mockResolvedValue({
      verificationRecordId: 'roundtrip-verification-record-id',
      authorizationUri: 'https://graph.qq.com/oauth2.0/authorize?state=ac_test',
      expiresAt,
    });
    accountStorage.pendingReturn.set('http://localhost/account/security');
    accountStorage.uiLocales.set('zh-CN');

    const { unmount } = renderWithPageContext(
      <Routes>
        <Route path={getSocialAddRoute(':connectorId')} element={<SocialFlow mode="add" />} />
      </Routes>,
      { initialEntries: [getSocialAddRoute(connectorId)] },
      {
        pageContext: {
          accountCenterSettings: mockAccountCenterSettings,
          experienceSettings: {
            ...mockSignInExperienceSettings,
            socialConnectors: [qqConnector],
          },
          userInfo: { ...mockUserInfo, identities: {} },
        },
      }
    );

    await waitFor(() => {
      expect(mockLocationAssign).toHaveBeenCalledWith(
        'https://graph.qq.com/oauth2.0/authorize?state=ac_test'
      );
    });
    unmount();

    const createCallPayload = jest.mocked(createSocialVerification).mock.calls[0]?.[1];
    expect(createCallPayload?.state).toBeDefined();

    // Simulate mobile browser opening callback in a new tab/WebView with empty sessionStorage
    window.sessionStorage.clear();

    const refreshUserInfo = jest.fn().mockResolvedValue(undefined);
    const { getByText } = renderSocialCallback({
      searchParams: `?state=${createCallPayload!.state}&code=qq-auth-code`,
      pageContext: { refreshUserInfo },
    });

    await waitFor(() => {
      expect(verifySocialVerification).toHaveBeenCalledWith('access-token', {
        verificationRecordId: 'roundtrip-verification-record-id',
        // eslint-disable-next-line @typescript-eslint/no-unsafe-assignment -- Jest asymmetric matcher
        connectorData: expect.objectContaining({
          state: createCallPayload!.state,
          code: 'qq-auth-code',
        }),
      });
    });

    await waitFor(() => {
      expect(linkSocialIdentity).toHaveBeenCalledWith(
        'access-token',
        'roundtrip-verification-record-id'
      );
    });

    await waitFor(() => {
      expect(refreshUserInfo).toHaveBeenCalled();
      expect(getByText('Social success page')).toBeTruthy();
    });

    expect(getSocialRedirectFallbackContextByState(createCallPayload!.state)).toBeUndefined();
    expect(accountStorage.pendingReturn.get()).toBe('http://localhost/account/security');
    expect(accountStorage.uiLocales.get()).toBe('zh-CN');
  });

  it('recovers change flow from localStorage fallback and replaces identity', async () => {
    const refreshUserInfo = jest.fn().mockResolvedValue(undefined);
    storeSocialRedirectFallbackContext({
      state: mockState,
      connectorId,
      verificationRecordId: 'fallback-change-record-id',
      expiresAt: new Date(Date.now() + 600_000).toISOString(),
      mode: 'change',
      pendingReturn: 'http://localhost/account/security',
      showSuccess: true,
    });

    const { getByText } = renderSocialCallback({
      pageContext: {
        refreshUserInfo,
        userInfo: {
          ...mockUserInfo,
          identities: { qq: { userId: 'qq-user-id', details: {} } },
        },
      },
    });

    await waitFor(() => {
      expect(replaceSocialIdentity).toHaveBeenCalledWith(
        'access-token',
        'fallback-change-record-id'
      );
    });

    await waitFor(() => {
      expect(refreshUserInfo).toHaveBeenCalled();
      expect(getByText('Social success page')).toBeTruthy();
    });
    expect(getSocialRedirectFallbackContextByState(mockState)).toBeUndefined();
    expect(accountStorage.showSuccess.get()).toBe(true);
  });

  it('does not consult localStorage fallback on sessionStorage state mismatch', async () => {
    const setToast = jest.fn();
    const expiresAt = new Date(Date.now() + 600_000).toISOString();

    accountStorage.socialFlow.setPending(connectorId, {
      verificationRecordId: 'session-record-id',
      expiresAt,
      state: 'ac_different_state',
      mode: 'add',
    });
    storeSocialRedirectFallbackContext({
      state: mockState,
      connectorId,
      verificationRecordId: 'fallback-record-id',
      expiresAt,
      mode: 'add',
    });

    const { getByText } = renderSocialCallback({ pageContext: { setToast } });

    await waitFor(() => {
      expect(setToast).toHaveBeenCalledWith('error.invalid_connector_auth');
      expect(getByText('Security page')).toBeTruthy();
    });
    expect(verifySocialVerification).not.toHaveBeenCalled();
    expect(linkSocialIdentity).not.toHaveBeenCalled();
    expect(getSocialRedirectFallbackContextByState(mockState)).toBeDefined();
  });

  it('rejects fallback when connectorId does not match the callback connector', async () => {
    const setToast = jest.fn();

    storeSocialRedirectFallbackContext({
      state: mockState,
      connectorId: 'other-connector',
      verificationRecordId: 'fallback-record-id',
      expiresAt: new Date(Date.now() + 600_000).toISOString(),
      mode: 'add',
      pendingReturn: 'http://localhost/account/security',
    });

    const { getByText } = renderSocialCallback({ pageContext: { setToast } });

    await waitFor(() => {
      expect(setToast).toHaveBeenCalledWith('error.invalid_connector_auth');
      expect(getByText('Security page')).toBeTruthy();
    });
    expect(verifySocialVerification).not.toHaveBeenCalled();
    expect(getSocialRedirectFallbackContextByState(mockState)).toBeUndefined();
    expect(accountStorage.pendingReturn.get()).toBeUndefined();
  });

  it('does not consume localStorage fallback while experience settings are still loading', () => {
    storeSocialRedirectFallbackContext({
      state: mockState,
      connectorId,
      verificationRecordId: 'fallback-record-id',
      expiresAt: new Date(Date.now() + 600_000).toISOString(),
      mode: 'add',
    });

    renderSocialCallback({
      pageContext: {
        isLoadingExperience: true,
        experienceSettings: undefined,
      },
    });

    expect(getSocialRedirectFallbackContextByState(mockState)).toBeDefined();
    expect(verifySocialVerification).not.toHaveBeenCalled();
  });

  it('preserves error toast and navigates internally when a recovered flow fails with an internal pendingReturn', async () => {
    const setToast = jest.fn();
    storeSocialRedirectFallbackContext({
      state: mockState,
      connectorId,
      verificationRecordId: 'fallback-record-id',
      expiresAt: new Date(Date.now() + 600_000).toISOString(),
      mode: 'add',
      pendingReturn: 'http://localhost/account/security',
    });

    jest
      .mocked(linkSocialIdentity)
      .mockRejectedValue(
        createHttpError(
          'user.social_account_exists_in_profile',
          422,
          'Social account already exists'
        )
      );

    const { getByText } = renderSocialCallback({ pageContext: { setToast } });

    await waitFor(() => {
      expect(setToast).toHaveBeenCalledWith('Social account already exists');
      expect(getByText('Security page')).toBeTruthy();
    });
    expect(mockLocationAssign).not.toHaveBeenCalled();
    expect(accountStorage.pendingReturn.get()).toBeUndefined();
  });

  it('starts a step-up returning to the change route when a recovered change flow receives a challenge', async () => {
    mockRequestStepUp.mockResolvedValue(true);
    const setToast = jest.fn();
    storeSocialRedirectFallbackContext({
      state: mockState,
      connectorId,
      verificationRecordId: 'fallback-change-record-id',
      expiresAt: new Date(Date.now() + 600_000).toISOString(),
      mode: 'change',
    });

    jest.mocked(replaceSocialIdentity).mockRejectedValue(
      createHttpError('verification_record.permission_denied', 401, undefined, {
        'www-authenticate': challenge,
      })
    );

    renderSocialCallback({ pageContext: { setToast } });

    await waitFor(() => {
      expect(mockRequestStepUp).toHaveBeenCalledWith(
        expect.any(HTTPError),
        { type: 'enter-subpage' },
        { route: `/account${getSocialChangeRoute(connectorId)}` }
      );
    });
    expect(setToast).not.toHaveBeenCalled();
  });
});

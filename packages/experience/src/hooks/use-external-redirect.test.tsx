import { VerificationType } from '@logto/schemas';
import { act, renderHook } from '@testing-library/react';
import { type ReactNode, useContext } from 'react';
import { MemoryRouter } from 'react-router-dom';

import PageContextProvider from '@/Providers/PageContextProvider';
import PageContext from '@/Providers/PageContextProvider/PageContext';
import UserInteractionContextProvider from '@/Providers/UserInteractionContextProvider';
import UserInteractionContext from '@/Providers/UserInteractionContextProvider/UserInteractionContext';
import SettingsProvider from '@/__mocks__/RenderWithPageContext/SettingsProvider';
import { mockSocialConnectorData } from '@/__mocks__/logto';
import useSocial from '@/containers/SocialSignInList/use-social';

import { StorageKeys } from './use-session-storages';
import useSingleSignOn from './use-single-sign-on';

jest.mock('@/apis/experience', () => {
  const getAuthorizationUrl = jest.fn().mockResolvedValue({
    authorizationUri: 'https://provider.example.com/authorize',
    verificationId: 'verification-id',
  });

  return {
    initInteraction: jest.fn(),
    getSocialAuthorizationUrl: getAuthorizationUrl,
    getSsoAuthorizationUrl: getAuthorizationUrl,
  };
});

const wrapper = ({ children }: { readonly children: ReactNode }) => (
  <MemoryRouter>
    <PageContextProvider>
      <SettingsProvider>
        <UserInteractionContextProvider>{children}</UserInteractionContextProvider>
      </SettingsProvider>
    </PageContextProvider>
  </MemoryRouter>
);

const originalLocation = window.location;
const assign = jest.fn();
const verificationIdsKey = `logto:${originalLocation.origin}:${StorageKeys.verificationIds}`;

const mockGestureEvent = () => {
  // eslint-disable-next-line @silverhand/fp/no-mutating-methods -- jsdom does not expose WebKit's GestureEvent.
  Object.defineProperty(window, 'GestureEvent', { configurable: true, value: Event });
};

const startRedirect = async (target: string) => {
  const { result } = renderHook(
    () => ({
      loading: useContext(PageContext).loading,
      setHasEnteredPassword: useContext(UserInteractionContext).setHasEnteredPassword,
      social: useSocial().invokeSocialSignIn,
      sso: useSingleSignOn(),
    }),
    { wrapper }
  );
  const onSettled = jest.fn();

  // A previous password step must not make an intermediate redirect stop at Continue to app.
  sessionStorage.setItem('confirm_redirect_policy', 'password');
  await act(async () => {
    result.current.setHasEnteredPassword(true);
    const redirect =
      target === 'sso'
        ? result.current.sso('sso-connector')
        : result.current.social({ ...mockSocialConnectorData, target });
    void redirect.then(onSettled);
  });

  expect(assign).toHaveBeenCalledWith('https://provider.example.com/authorize');
  expect(result.current.loading).toBe(true);
  expect(onSettled).not.toHaveBeenCalled();
  return { result, onSettled };
};

describe('external redirects', () => {
  beforeEach(() => {
    jest.useFakeTimers();
    // eslint-disable-next-line @silverhand/fp/no-mutating-methods -- Simulate a navigation that leaves the document in place.
    Object.defineProperty(window, 'location', {
      value: { origin: originalLocation.origin, assign },
      writable: true,
    });
  });

  afterEach(() => {
    Reflect.deleteProperty(window, 'GestureEvent');
    // eslint-disable-next-line @silverhand/fp/no-mutating-methods -- Restore jsdom's original location.
    Object.defineProperty(window, 'location', { value: originalLocation });
    jest.useRealTimers();
    jest.clearAllMocks();
    sessionStorage.clear();
    localStorage.clear();
  });

  it('unlocks Apple after three seconds with GestureEvent and keeps the pending verification', async () => {
    mockGestureEvent();
    const { result, onSettled } = await startRedirect('apple');
    await act(async () => {
      jest.advanceTimersByTime(2999);
    });
    expect(result.current.loading).toBe(true);
    expect(onSettled).not.toHaveBeenCalled();

    await act(async () => {
      jest.advanceTimersByTime(1);
    });
    expect(result.current.loading).toBe(false);
    expect(onSettled).toHaveBeenCalledTimes(1);
    expect(sessionStorage.getItem(verificationIdsKey)).toBe(
      JSON.stringify({ [VerificationType.Social]: 'verification-id' })
    );
  });

  it('cancels the Apple timeout on pagehide but still unlocks on a BFCache restore', async () => {
    mockGestureEvent();
    const { result, onSettled } = await startRedirect('apple');
    await act(async () => {
      window.dispatchEvent(new PageTransitionEvent('pagehide', { persisted: true }));
      jest.advanceTimersByTime(3000);
    });
    expect(result.current.loading).toBe(true);
    expect(onSettled).not.toHaveBeenCalled();

    await act(async () => {
      window.dispatchEvent(new PageTransitionEvent('pageshow', { persisted: true }));
    });
    expect(result.current.loading).toBe(false);
    expect(onSettled).toHaveBeenCalledTimes(1);
  });

  it.each([
    { target: 'apple', hasGestureEvent: false },
    { target: 'google', hasGestureEvent: true },
    { target: 'sso', hasGestureEvent: true },
  ])(
    'keeps a slow $target redirect locked until a BFCache restore (GestureEvent: $hasGestureEvent)',
    async ({ target, hasGestureEvent }) => {
      if (hasGestureEvent) {
        mockGestureEvent();
      }

      const { result, onSettled } = await startRedirect(target);
      await act(async () => {
        window.dispatchEvent(new PageTransitionEvent('pageshow', { persisted: false }));
        jest.advanceTimersByTime(10_000);
      });
      expect(result.current.loading).toBe(true);
      expect(onSettled).not.toHaveBeenCalled();

      await act(async () => {
        window.dispatchEvent(new PageTransitionEvent('pageshow', { persisted: true }));
      });
      expect(result.current.loading).toBe(false);
      expect(onSettled).toHaveBeenCalledTimes(1);
      const type = target === 'sso' ? VerificationType.EnterpriseSso : VerificationType.Social;
      expect(sessionStorage.getItem(verificationIdsKey)).toBe(
        JSON.stringify({ [type]: 'verification-id' })
      );
    }
  );
});

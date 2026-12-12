import { noop } from '@react-spring/shared';
import { useCallback, useContext, useEffect, useRef } from 'react';

import PageContext from '@/Providers/PageContextProvider/PageContext';
import UserInteractionContext from '@/Providers/UserInteractionContextProvider/UserInteractionContext';
import useNavigateWithPreservedSearchParams from '@/hooks/use-navigate-with-preserved-search-params';
import { confirmRedirectPolicyKey } from '@/shared/utils/search-parameters';

/** The route of the "Continue to app" page that holds the redirect for `confirm_redirect_policy`. */
export const continueToAppPath = 'continue-to-app';

const externalRedirectResetTimeout = 2000;

type Options = {
  /**
   * Whether to clear the interaction context session storage before redirecting.
   * Defaults to `true`.
   * Set to `false` if this redirection is not the final redirection in the sign-in process (not the sign-in successful redirection).
   */
  shouldClearInteractionContextSession?: boolean;
  /**
   * Whether to use `window.location.replace` instead of `window.location.assign` for the redirection.
   * Defaults to `true`.
   * Use `false` if this is a 3rd-party URL redirection (social sign-in or single sign-on redirection) that should be added to the browser history.
   */
  isReplace?: boolean;
  /**
   * Whether the `confirm_redirect_policy` sign-in parameter may hold this redirect on the "Continue to
   * app" page. Defaults to `true`.
   * Set to `false` for the redirect from the "Continue to app" page itself.
   */
  canConfirmRedirect?: boolean;
};

/**
 * Hook for global redirection to 3rd-party URLs (e.g., social sign-in, single sign-on, and the final redirection to the
 * app redirect URI after successful sign-in).
 *
 * Final redirects (`isReplace: true`) keep a global loading state and never settle, so the button
 * that finished sign-in stays loading until the page leaves. Third-party redirects
 * (`isReplace: false`) recover their loading state if the browser keeps or restores the page, such
 * as when WebKit's native Sign in with Apple sheet is dismissed or the page returns from bfcache.
 */
function useGlobalRedirectTo({
  shouldClearInteractionContextSession = true,
  isReplace = true,
  canConfirmRedirect = true,
}: Options = {}) {
  const { setLoading } = useContext(PageContext);
  const { clearInteractionContextSessionStorage, hasEnteredPassword } =
    useContext(UserInteractionContext);
  const navigate = useNavigateWithPreservedSearchParams();
  const activeControllersRef = useRef(new Set<AbortController>());

  useEffect(() => {
    const controllers = activeControllersRef.current;

    return () => {
      for (const controller of controllers) {
        controller.abort();
      }
      controllers.clear();
    };
  }, []);

  const redirectTo = useCallback(
    async (url: string | URL): Promise<void> => {
      for (const controller of activeControllersRef.current) {
        controller.abort();
      }
      activeControllersRef.current.clear();

      /**
       * Hold the final sign-in redirect on the "Continue to app" page when the client asks for it
       * with `confirm_redirect_policy` (see `ExtraParamsKey.ConfirmRedirectPolicy`). It works around iOS
       * `ASWebAuthenticationSession`, which closes on the callback URL and dismisses the "Save
       * Password" prompt. The page redirects through this hook once the user taps "Continue".
       */
      const policy = sessionStorage.getItem(confirmRedirectPolicyKey);
      const shouldConfirmRedirect =
        canConfirmRedirect &&
        shouldClearInteractionContextSession &&
        policy === 'password' &&
        hasEnteredPassword();

      if (shouldConfirmRedirect) {
        navigate(`/${continueToAppPath}`, { replace: true, state: { redirectTo: url.toString() } });
        return new Promise<never>(noop);
      }

      // Set the global loading state to prevent further user interaction during the redirect
      setLoading(true);

      // The identifier cache is session-isolated, so clear it once the interaction is submitted
      if (shouldClearInteractionContextSession) {
        clearInteractionContextSessionStorage();
      }

      if (isReplace) {
        window.location.replace(url);
        // Never resolve, so the caller keeps its loading state until the page leaves
        return new Promise<never>(noop);
      }

      window.location.assign(url);

      return new Promise<void>((resolve) => {
        const controller = new AbortController();
        const { signal } = controller;
        activeControllersRef.current.add(controller);

        const reset = () => {
          if (signal.aborted) {
            return;
          }

          controller.abort();
          activeControllersRef.current.delete(controller);
          setLoading(false);
          resolve();
        };

        const resetTimer = window.setTimeout(reset, externalRedirectResetTimeout);

        signal.addEventListener(
          'abort',
          () => {
            window.clearTimeout(resetTimer);
          },
          { once: true }
        );

        window.addEventListener('pageshow', reset, { signal });
      });
    },
    [
      canConfirmRedirect,
      clearInteractionContextSessionStorage,
      hasEnteredPassword,
      isReplace,
      navigate,
      setLoading,
      shouldClearInteractionContextSession,
    ]
  );

  return redirectTo;
}

export default useGlobalRedirectTo;

import { noop } from '@react-spring/shared';
import { useCallback, useContext } from 'react';

import PageContext from '@/Providers/PageContextProvider/PageContext';
import UserInteractionContext from '@/Providers/UserInteractionContextProvider/UserInteractionContext';
import useNavigateWithPreservedSearchParams from '@/hooks/use-navigate-with-preserved-search-params';
import { confirmRedirectPolicyKey } from '@/shared/utils/search-parameters';

/** The route of the "Continue to app" page that holds the redirect for `confirm_redirect_policy`. */
export const continueToAppPath = 'continue-to-app';

type Options = {
  /**
   * Whether the `confirm_redirect_policy` sign-in parameter may hold this redirect on the "Continue to
   * app" page. Defaults to `true`.
   * Set to `false` for the redirect from the "Continue to app" page itself.
   */
  canConfirmRedirect?: boolean;
};

/**
 * Finish the interaction and redirect to the app. For a round trip to an identity provider,
 * use `useExternalRedirect` instead: the callback still needs the interaction context.
 */
function useGlobalRedirectTo({ canConfirmRedirect = true }: Options = {}) {
  const { setLoading } = useContext(PageContext);
  const { clearInteractionContextSessionStorage, hasEnteredPassword } =
    useContext(UserInteractionContext);
  const navigate = useNavigateWithPreservedSearchParams();

  return useCallback(
    async (url: string | URL): Promise<never> => {
      /**
       * Hold the final sign-in redirect on the "Continue to app" page when the client asks for it
       * with `confirm_redirect_policy` (see `ExtraParamsKey.ConfirmRedirectPolicy`). It works around iOS
       * `ASWebAuthenticationSession`, which closes on the callback URL and dismisses the "Save
       * Password" prompt. The page redirects through this hook once the user taps "Continue".
       */
      const policy = sessionStorage.getItem(confirmRedirectPolicyKey);
      const shouldConfirmRedirect =
        canConfirmRedirect && policy === 'password' && hasEnteredPassword();

      if (shouldConfirmRedirect) {
        void navigate(`/${continueToAppPath}`, {
          replace: true,
          state: { redirectTo: url.toString() },
        });
      } else {
        setLoading(true);
        clearInteractionContextSessionStorage();
        window.location.replace(url);
      }

      // Keep the submitting button locked until the page leaves or switches to Continue to app.
      return new Promise<never>(noop);
    },
    [
      canConfirmRedirect,
      clearInteractionContextSessionStorage,
      hasEnteredPassword,
      navigate,
      setLoading,
    ]
  );
}

export default useGlobalRedirectTo;

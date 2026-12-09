import { type LogtoErrorCode } from '@logto/phrases';
import { experience } from '@logto/schemas';
import { useCallback } from 'react';
import { type NavigateOptions } from 'react-router-dom';

import useAbortDirectSignIn from './use-abort-direct-sign-in';
import useNavigateWithPreservedSearchParams from './use-navigate-with-preserved-search-params';
import useToast from './use-toast';

/**
 * The error of a request that carries no interaction session, typically because it has expired.
 * The hosted sign-in page cannot work without a session either, so falling back to it leaves the
 * user on a form that can never submit.
 */
const sessionNotFoundErrorCode = 'session.not_found' satisfies LogtoErrorCode;

type NavigateToSignInOptions = NavigateOptions & {
  /** The error message to show on the hosted sign-in page. */
  readonly toast?: string;
};

/**
 * Returns the terminal fallback navigation for sign-in errors.
 *
 * A failed direct sign-in is finished back at the client that started it: the client owns the
 * sign-in UI, and there is no meaningful hosted page to fall back to. The direct sign-in state is
 * read from the interaction on the server, so a hosted sign-in started later in the same tab keeps
 * the normal fallback. Everything else navigates to the hosted sign-in page as before.
 *
 * When the error says the session is gone, the sign-in route is loaded as a document instead
 * of a client-side navigation. The server-side session guard then handles the request like any
 * other arrival without a session: it redirects to the unknown session redirect URL of the
 * sign-in experience when one is set, and to the unknown session page otherwise.
 *
 * `options.toast` is shown only with the hosted fallback, so an aborted direct sign-in does not
 * flash the error before leaving for the client. The navigate options default to
 * `{ replace: true }`; callers that previously pushed the sign-in page pass `{ replace: false }`
 * to keep the current page in the history.
 */
const useNavigateToSignIn = () => {
  const navigate = useNavigateWithPreservedSearchParams();
  const abortDirectSignIn = useAbortDirectSignIn();
  const { setToast } = useToast();

  return useCallback(
    (errorCode?: string, { toast, ...options }: NavigateToSignInOptions = {}) => {
      void (async () => {
        if (errorCode === sessionNotFoundErrorCode) {
          window.location.replace('/' + experience.routes.signIn);
          return;
        }

        if (await abortDirectSignIn(errorCode)) {
          return;
        }

        if (toast) {
          setToast(toast);
        }

        navigate('/' + experience.routes.signIn, { replace: true, ...options });
      })();
    },
    [abortDirectSignIn, navigate, setToast]
  );
};

export default useNavigateToSignIn;

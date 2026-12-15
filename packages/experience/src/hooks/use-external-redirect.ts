import { useCallback, useContext, useEffect, useRef } from 'react';

import PageContext from '@/Providers/PageContextProvider/PageContext';

/**
 * Visit an identity provider without clearing the pending interaction. Release the caller's
 * loading state on a BFCache restore or when the optional fallback timer expires.
 */
const useExternalRedirect = () => {
  const { setLoading } = useContext(PageContext);
  const cleanupRef = useRef<() => void>();

  useEffect(() => () => cleanupRef.current?.(), []);

  return useCallback(
    async (url: string, { resetTimeout }: { resetTimeout?: number } = {}) => {
      cleanupRef.current?.();
      setLoading(true);
      window.location.assign(url);

      return new Promise<void>((resolve) => {
        const reset = () => {
          cleanupRef.current?.();
          setLoading(false);
          resolve();
        };
        const onPageShow = (event: PageTransitionEvent) => {
          if (event.persisted) {
            reset();
          }
        };

        window.addEventListener('pageshow', onPageShow);
        const timer =
          resetTimeout === undefined ? undefined : window.setTimeout(reset, resetTimeout);
        const clearTimer = () => {
          window.clearTimeout(timer);
        };

        if (timer !== undefined) {
          window.addEventListener('pagehide', clearTimer, { once: true });
        }

        // eslint-disable-next-line @silverhand/fp/no-mutation -- Only the latest redirect owns the listeners and timer.
        cleanupRef.current = () => {
          window.removeEventListener('pageshow', onPageShow);
          window.removeEventListener('pagehide', clearTimer);
          clearTimer();
        };
      });
    },
    [setLoading]
  );
};

export default useExternalRedirect;

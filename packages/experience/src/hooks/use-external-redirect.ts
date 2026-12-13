import { useCallback, useContext, useEffect, useRef } from 'react';

import PageContext from '@/Providers/PageContextProvider/PageContext';

/**
 * Visit an identity provider without clearing the pending interaction. Resolve when the
 * browser restores the page so the caller can release its own loading state too.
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

        // eslint-disable-next-line @silverhand/fp/no-mutation -- Only the latest redirect owns the listener and timer.
        cleanupRef.current = () => {
          window.removeEventListener('pageshow', onPageShow);
          window.clearTimeout(timer);
        };
      });
    },
    [setLoading]
  );
};

export default useExternalRedirect;

import { CaptchaType, RecaptchaEnterpriseMode, Theme } from '@logto/schemas';
import { useMemo, useContext, useCallback, useEffect, useRef } from 'react';
import { useTranslation } from 'react-i18next';
import { useLocation } from 'react-router-dom';

import useToast from '@/hooks/use-toast';

import PageContext from '../PageContextProvider/PageContext';

import CaptchaContext, { type CaptchaContextType } from './CaptchaContext';
import { loadCapWidget, solveCapWidget } from './cap';
import { scriptId } from './constant';
import { FCaptchaSession } from './fcaptcha';
import { loadFriendlyCaptchaSdk, solveFriendlyCaptchaWidget } from './friendly-captcha';
import { executeGeetest, loadGeetest } from './geetest';
import { getScript } from './utils';

type Props = {
  readonly children: React.ReactNode;
};

const CaptchaContextProvider = ({ children }: Props) => {
  const { experienceSettings, theme } = useContext(PageContext);
  const widgetRef = useRef<HTMLDivElement>(null);
  const fCaptcha = useRef<FCaptchaSession>();
  const { key } = useLocation();
  const { setToast } = useToast();
  const { t, i18n } = useTranslation();

  const captchaPolicy = experienceSettings?.captchaPolicy;
  const captchaConfig = experienceSettings?.captchaConfig;

  const isCaptchaRequired = Boolean(captchaPolicy?.enabled);

  useEffect(() => {
    if (
      isCaptchaRequired &&
      captchaConfig?.type === CaptchaType.FCaptcha &&
      captchaConfig.endpoint
    ) {
      const session = new FCaptchaSession(captchaConfig.siteKey, captchaConfig.endpoint);
      // eslint-disable-next-line @silverhand/fp/no-mutation -- Keep the current route's session outside render state.
      fCaptcha.current = session;

      return () => {
        // eslint-disable-next-line @silverhand/fp/no-mutation -- Drop the session before the next route submits.
        fCaptcha.current = undefined;
        session.destroy();
      };
    }
  }, [captchaConfig, isCaptchaRequired, key]);

  const initCaptcha = useCallback(() => {
    if (!isCaptchaRequired || !captchaConfig || captchaConfig.type === CaptchaType.FCaptcha) {
      return;
    }

    if (captchaConfig.type === CaptchaType.Cap) {
      void loadCapWidget();
      return;
    }

    if (captchaConfig.type === CaptchaType.FriendlyCaptcha) {
      // Load ahead of the first submission; failures surface when the CAPTCHA is executed
      void (async () => {
        try {
          await loadFriendlyCaptchaSdk();
        } catch {
          // The error is surfaced when the user submits and `executeCaptcha` rejects
        }
      })();
      return;
    }

    if (captchaConfig.type === CaptchaType.Geetest) {
      // Load ahead of the first submission; failures surface when the CAPTCHA is executed
      void (async () => {
        try {
          await loadGeetest(captchaConfig.siteKey, i18n.language);
        } catch {
          // The error is surfaced when the user submits and `executeCaptcha` rejects
        }
      })();
      return;
    }

    if (document.querySelector(`#${scriptId}`)) {
      return;
    }

    const script = document.createElement('script');
    /* eslint-disable @silverhand/fp/no-mutation */
    script.src = getScript(captchaConfig);
    script.id = scriptId;
    script.async = true;
    /* eslint-enable @silverhand/fp/no-mutation */

    document.body.append(script);
  }, [isCaptchaRequired, captchaConfig, i18n.language]);

  const executeCaptcha = useCallback(async () => {
    if (!isCaptchaRequired || !captchaConfig) {
      return;
    }

    if (captchaConfig.type === CaptchaType.FCaptcha) {
      try {
        if (!fCaptcha.current) {
          throw new Error('FCaptcha is not initialized');
        }

        return await fCaptcha.current.execute();
      } catch (error: unknown) {
        if (!(error instanceof DOMException && error.name === 'AbortError')) {
          setToast(t('error.captcha_verification_failed'));
        }
        throw error;
      }
    }

    if (captchaConfig.type === CaptchaType.Cap) {
      if (!widgetRef.current) {
        return;
      }

      try {
        return await solveCapWidget(widgetRef.current);
      } catch (error: unknown) {
        setToast(t('error.captcha_verification_failed'));
        throw error;
      }
    }

    if (captchaConfig.type === CaptchaType.FriendlyCaptcha) {
      if (!widgetRef.current) {
        return;
      }

      try {
        return await solveFriendlyCaptchaWidget(widgetRef.current);
      } catch (error: unknown) {
        setToast(t('error.captcha_verification_failed'));
        throw error;
      }
    }

    if (captchaConfig.type === CaptchaType.Geetest) {
      try {
        return await executeGeetest(captchaConfig.siteKey, i18n.language);
      } catch (error: unknown) {
        setToast(t('error.captcha_verification_failed'));
        throw error;
      }
    }

    if (captchaConfig.type === CaptchaType.Turnstile) {
      return new Promise<string | undefined>((resolve, reject) => {
        if (!window.turnstile || !widgetRef.current) {
          resolve(undefined);
          return;
        }

        // Clear the dom element first
        // eslint-disable-next-line @silverhand/fp/no-mutation
        widgetRef.current.innerHTML = '';

        window.turnstile.render(widgetRef.current, {
          sitekey: captchaConfig.siteKey,
          theme: theme === Theme.Light ? 'light' : 'dark',
          callback: (token: string) => {
            resolve(token);
          },
          'error-callback': (errorCode) => {
            setToast(t('error.captcha_verification_failed'));
            reject(new Error(`Turnstile error: ${errorCode}`));
          },
          size: 'flexible',
        });
      });
    }

    if (!window.grecaptcha?.enterprise) {
      return;
    }

    // Handle checkbox mode for reCAPTCHA Enterprise
    if (captchaConfig.mode === RecaptchaEnterpriseMode.Checkbox) {
      return new Promise<string | undefined>((resolve, reject) => {
        if (!window.grecaptcha || !widgetRef.current) {
          resolve(undefined);
          return;
        }

        // Clear the dom element first
        // eslint-disable-next-line @silverhand/fp/no-mutation
        widgetRef.current.innerHTML = '';

        window.grecaptcha.enterprise.render(widgetRef.current, {
          sitekey: captchaConfig.siteKey,
          theme: theme === Theme.Light ? 'light' : 'dark',
          callback: (token: string) => {
            resolve(token);
          },
          'error-callback': (errorCode) => {
            setToast(t('error.captcha_verification_failed'));
            reject(new Error(`reCAPTCHA error: ${errorCode}`));
          },
        });
      });
    }

    // Default invisible mode
    return window.grecaptcha.enterprise.execute(captchaConfig.siteKey, {
      action: 'interaction',
    });
  }, [isCaptchaRequired, captchaConfig, theme, setToast, t, i18n.language]);

  useEffect(() => {
    initCaptcha();
  }, [initCaptcha]);

  const captchaContext = useMemo<CaptchaContextType>(
    () => ({
      isCaptchaRequired,
      executeCaptcha,
      captchaConfig,
      widgetRef,
    }),
    [isCaptchaRequired, executeCaptcha, captchaConfig, widgetRef]
  );

  return <CaptchaContext.Provider value={captchaContext}>{children}</CaptchaContext.Provider>;
};

export default CaptchaContextProvider;

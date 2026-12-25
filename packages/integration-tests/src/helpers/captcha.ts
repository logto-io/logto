import { turnstileAlwaysFailConfig, turnstileAlwaysPassConfig } from '@logto/schemas';

import { updateCaptchaProvider } from '#src/api/captcha-provider.js';

export const setAlwaysPassCaptcha = async () =>
  updateCaptchaProvider({ config: turnstileAlwaysPassConfig });

export const setAlwaysFailCaptcha = async () =>
  updateCaptchaProvider({ config: turnstileAlwaysFailConfig });

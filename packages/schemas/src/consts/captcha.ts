import { CaptchaType, type TurnstileConfig } from '../foundations/jsonb-types/captcha.js';

/**
 * Public Turnstile test keys that always pass.
 * @see {@link https://developers.cloudflare.com/turnstile/troubleshooting/testing/}
 */
export const turnstileAlwaysPassConfig = Object.freeze({
  type: CaptchaType.Turnstile,
  siteKey: '1x00000000000000000000AA',
  secretKey: '1x0000000000000000000000000000000AA',
} satisfies TurnstileConfig);

/**
 * Public Turnstile test keys that always fail.
 * @see {@link https://developers.cloudflare.com/turnstile/troubleshooting/testing/}
 */
export const turnstileAlwaysFailConfig = Object.freeze({
  type: CaptchaType.Turnstile,
  siteKey: '2x00000000000000000000AB',
  secretKey: '2x0000000000000000000000000000000AA',
} satisfies TurnstileConfig);

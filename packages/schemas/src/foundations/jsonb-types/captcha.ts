import { z } from 'zod';

import { classify } from '../schema-classification.js';

const captchaSecretKeyGuard = classify(z.string(), { type: 'credential' });

export enum CaptchaType {
  RecaptchaEnterprise = 'RecaptchaEnterprise',
  Turnstile = 'Turnstile',
  Cap = 'Cap',
  Geetest = 'Geetest',
  FriendlyCaptcha = 'FriendlyCaptcha',
  FCaptcha = 'FCaptcha',
}

export enum RecaptchaEnterpriseMode {
  Invisible = 'invisible',
  Checkbox = 'checkbox',
}

export const turnstileConfigGuard = z.object({
  type: z.literal(CaptchaType.Turnstile),
  siteKey: z.string(),
  secretKey: captchaSecretKeyGuard,
});

export type TurnstileConfig = z.infer<typeof turnstileConfigGuard>;

export const recaptchaEnterpriseConfigGuard = z.object({
  type: z.literal(CaptchaType.RecaptchaEnterprise),
  siteKey: z.string(),
  secretKey: captchaSecretKeyGuard,
  projectId: z.string(),
  domain: z.string().optional(),
  mode: z.nativeEnum(RecaptchaEnterpriseMode).optional(),
  scoreThreshold: z.number().min(0).max(1).optional(),
});

export type RecaptchaEnterpriseConfig = z.infer<typeof recaptchaEnterpriseConfigGuard>;

/**
 * Config of a self-hosted Cap Standalone instance.
 *
 * @see https://capjs.js.org/guide/standalone/
 */
export const capConfigGuard = z.object({
  type: z.literal(CaptchaType.Cap),
  /** The public base URL of the Cap Standalone instance, e.g. `https://cap.example.com`. */
  endpoint: z
    .string()
    .url()
    .refine((value) => ['http:', 'https:'].includes(new URL(value).protocol), {
      message: 'The endpoint must be an HTTP(S) URL.',
    }),
  siteKey: z.string(),
  secretKey: captchaSecretKeyGuard,
});

export type CapConfig = z.infer<typeof capConfigGuard>;

/**
 * Config of GeeTest CAPTCHA v4.
 *
 * @see https://docs.geetest.com/BehaviorVerification/overview/start
 */
export const geetestConfigGuard = z.object({
  type: z.literal(CaptchaType.Geetest),
  /** The CAPTCHA ID (`captcha_id`) from the GeeTest dashboard. */
  siteKey: z.string(),
  /** The CAPTCHA key (`captcha_key`) from the GeeTest dashboard. */
  secretKey: captchaSecretKeyGuard,
});

export type GeetestConfig = z.infer<typeof geetestConfigGuard>;

/**
 * The Friendly Captcha API endpoint used by both the widget and siteverify.
 *
 * @see https://developer.friendlycaptcha.com/docs/v2/guides/eu-endpoint
 */
export enum FriendlyCaptchaApiEndpoint {
  Global = 'global',
  Eu = 'eu',
}

/**
 * Config of Friendly Captcha v2.
 *
 * @see https://developer.friendlycaptcha.com/docs/v2/getting-started/setup
 */
export const friendlyCaptchaConfigGuard = z.object({
  type: z.literal(CaptchaType.FriendlyCaptcha),
  /** The sitekey from the Friendly Captcha dashboard. */
  siteKey: z.string(),
  /** The API key from the Friendly Captcha dashboard. */
  secretKey: captchaSecretKeyGuard,
  /** Defaults to {@link FriendlyCaptchaApiEndpoint.Global}. */
  apiEndpoint: z.nativeEnum(FriendlyCaptchaApiEndpoint).optional(),
});

export type FriendlyCaptchaConfig = z.infer<typeof friendlyCaptchaConfigGuard>;

export const fCaptchaEndpointGuard = z
  .string()
  .url()
  .transform((value, context) => {
    const { username, password, hostname } = new URL(value);
    if (
      !/^https?:\/\/[^/]/i.test(value) ||
      /[\s#*?\\]/.test(value) ||
      username ||
      password ||
      /[*,;]/.test(hostname)
    ) {
      context.addIssue({
        code: z.ZodIssueCode.custom,
        message: 'Expected an HTTP(S) base URL without credentials, wildcards, query or fragment.',
      });
      return z.NEVER;
    }

    return value;
  });

const fCaptchaKeyGuard = z.string().min(1).regex(/\S/);

export const fCaptchaConfigGuard = z.object({
  type: z.literal(CaptchaType.FCaptcha),
  endpoint: fCaptchaEndpointGuard,
  siteKey: fCaptchaKeyGuard,
  secretKey: classify(fCaptchaKeyGuard, { type: 'credential' }),
});

export type FCaptchaConfig = z.infer<typeof fCaptchaConfigGuard>;

export const releasedCaptchaConfigGuard = z.discriminatedUnion('type', [
  turnstileConfigGuard,
  recaptchaEnterpriseConfigGuard,
  capConfigGuard,
  geetestConfigGuard,
  friendlyCaptchaConfigGuard,
]);

export const captchaConfigGuard = z.discriminatedUnion('type', [
  ...releasedCaptchaConfigGuard.options,
  fCaptchaConfigGuard,
]);

export type CaptchaConfig = z.infer<typeof captchaConfigGuard>;

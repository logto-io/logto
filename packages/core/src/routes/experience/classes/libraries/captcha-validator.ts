import { createHmac } from 'node:crypto';

import {
  type CapConfig,
  CaptchaType,
  type FCaptchaConfig,
  FriendlyCaptchaApiEndpoint,
  type FriendlyCaptchaConfig,
  type GeetestConfig,
  RecaptchaEnterpriseMode,
  type CaptchaProvider,
  type RecaptchaEnterpriseConfig,
  type TurnstileConfig,
} from '@logto/schemas';
import ky from 'ky';
import { z } from 'zod';

import { type LogEntry } from '#src/middleware/koa-audit-log.js';
import { ssrfProtectedFetch } from '#src/utils/outbound-request.js';

const DEFAULT_SCORE_THRESHOLD = 0.5;

/**
 * The validation result returned by GeeTest CAPTCHA v4 on the client side.
 *
 * @see https://docs.geetest.com/BehaviorVerification/apirefer/api/web#getvalidate
 */
const geetestValidateGuard = z.object({
  lot_number: z.string(),
  captcha_output: z.string(),
  pass_token: z.string(),
  gen_time: z.string(),
});

type ScorePassParams = {
  valid: boolean;
  score: number;
  mode?: RecaptchaEnterpriseMode;
  scoreThreshold?: number;
};

/**
 * Decide whether a reCAPTCHA Enterprise assessment passes.
 * Checkbox challenges are interactive and provide binary pass/fail, so the score
 * threshold is skipped in checkbox mode.
 */
export const isScorePass = ({ valid, score, mode, scoreThreshold }: ScorePassParams) =>
  mode === RecaptchaEnterpriseMode.Checkbox
    ? valid
    : valid && score >= (scoreThreshold ?? DEFAULT_SCORE_THRESHOLD);

export class CaptchaValidator {
  constructor(
    private readonly captchaProvider: CaptchaProvider,
    private readonly log: LogEntry
  ) {}

  public async verifyCaptcha(captchaToken: string, hostname?: string): Promise<boolean> {
    const { config } = this.captchaProvider;

    switch (config.type) {
      case CaptchaType.RecaptchaEnterprise: {
        return this.verifyRecaptchaEnterprise(config, captchaToken);
      }
      case CaptchaType.Turnstile: {
        return this.verifyTurnstile(config, captchaToken);
      }
      case CaptchaType.Cap: {
        return this.verifyCap(config, captchaToken);
      }
      case CaptchaType.FCaptcha: {
        return this.verifyFCaptcha(config, captchaToken, hostname);
      }
      case CaptchaType.Geetest: {
        return this.verifyGeetest(config, captchaToken);
      }
      case CaptchaType.FriendlyCaptcha: {
        return this.verifyFriendlyCaptcha(config, captchaToken);
      }
    }
  }

  private async verifyTurnstile(config: TurnstileConfig, captchaToken: string) {
    try {
      const result = await ky
        .post('https://challenges.cloudflare.com/turnstile/v0/siteverify', {
          headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
          body: new URLSearchParams({
            secret: config.secretKey,
            response: captchaToken,
          }),
        })
        .json();

      const responseGuard = z.object({
        success: z.boolean(),
        'error-codes': z.array(z.string()).optional(),
      });

      const response = responseGuard.parse(result);

      this.log.append({
        success: response.success,
        errorMessage: response['error-codes']?.join(', '),
      });

      return response.success;
    } catch {
      this.log.append({
        success: false,
        errorMessage: 'Failed to get the result from Cloudflare Turnstile',
      });

      return false;
    }
  }

  /**
   * Verify the token against the GeeTest CAPTCHA v4 secondary validation API.
   *
   * The client sends the four fields returned by `getValidate()` as a JSON string to keep the
   * public `captchaToken` contract unchanged.
   *
   * @see https://docs.geetest.com/BehaviorVerification/deploy/server/node
   */
  private async verifyGeetest(config: GeetestConfig, captchaToken: string) {
    try {
      const validate = geetestValidateGuard.parse(JSON.parse(captchaToken));
      const signToken = createHmac('sha256', config.secretKey)
        .update(validate.lot_number)
        .digest('hex');

      const result = await ky
        .post(
          `https://gcaptcha4.geetest.com/validate?captcha_id=${encodeURIComponent(config.siteKey)}`,
          {
            headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
            body: new URLSearchParams({
              lot_number: validate.lot_number,
              captcha_output: validate.captcha_output,
              pass_token: validate.pass_token,
              gen_time: validate.gen_time,
              sign_token: signToken,
            }),
            retry: 0,
            timeout: 10_000,
            // Keep the outbound call on the same guarded fetch path as other captcha providers.
            fetch: ssrfProtectedFetch,
          }
        )
        .json();

      const responseGuard = z.object({
        result: z.string(),
        reason: z.string().optional(),
      });
      const response = responseGuard.parse(result);
      const success = response.result === 'success';

      this.log.append({
        success,
        errorMessage: success ? undefined : response.reason,
      });

      return success;
    } catch {
      this.log.append({
        success: false,
        errorMessage: 'Failed to get the result from GeeTest',
      });

      return false;
    }
  }

  /**
   * Verify the token against the tenant's self-hosted Cap Standalone instance.
   *
   * @see https://capjs.js.org/guide/standalone/#server-side
   */
  private async verifyCap(config: CapConfig, captchaToken: string) {
    try {
      const url = `${config.endpoint.replace(/\/+$/, '')}/${encodeURIComponent(
        config.siteKey
      )}/siteverify`;

      const result = await ky
        .post(url, {
          json: { secret: config.secretKey, response: captchaToken },
          // Cap responds with a 4xx status and an error message for invalid or expired tokens.
          throwHttpErrors: false,
          retry: 0,
          timeout: 10_000,
          // The endpoint is tenant-supplied; keep the request off the deployment's private network.
          fetch: ssrfProtectedFetch,
        })
        .json();

      const responseGuard = z.object({
        success: z.boolean(),
        error: z.string().optional(),
      });

      const response = responseGuard.parse(result);

      this.log.append({
        success: response.success,
        errorMessage: response.error,
      });

      return response.success;
    } catch {
      this.log.append({
        success: false,
        errorMessage: 'Failed to get the result from Cap',
      });

      return false;
    }
  }

  private async verifyFCaptcha(config: FCaptchaConfig, captchaToken: string, hostname?: string) {
    try {
      const response = await ssrfProtectedFetch(
        `${config.endpoint.replace(/\/+$/, '')}/siteverify`,
        {
          method: 'POST',
          body: new URLSearchParams({ secret: config.secretKey, response: captchaToken }),
          redirect: 'error',
          signal: AbortSignal.timeout(10_000),
        }
      );

      if (response.status !== 200) {
        throw new Error('Unexpected FCaptcha response status');
      }

      // Hosted observe mode can report success even for a rejected submission.
      const result = z
        .object({
          success: z.literal(true),
          hostname: z.string().min(1),
          action: z.literal('interaction'),
          'error-codes': z.array(z.string()).max(0).optional(),
          would_reject: z.literal(false).optional(),
        })
        .safeParse(await response.json());
      const success = result.success && result.data.hostname === hostname;
      this.log.append({ success });

      return success;
    } catch {
      this.log.append({ success: false, errorMessage: 'Failed to get the result from FCaptcha' });
      return false;
    }
  }

  /**
   * Verify the token against the Friendly Captcha v2 siteverify API.
   *
   * @see https://developer.friendlycaptcha.com/docs/v2/server-side-validation/siteverify
   */
  private async verifyFriendlyCaptcha(config: FriendlyCaptchaConfig, captchaToken: string) {
    const { apiEndpoint = FriendlyCaptchaApiEndpoint.Global } = config;

    try {
      const result = await ky
        .post(`https://${apiEndpoint}.frcapi.com/api/v2/captcha/siteverify`, {
          headers: { 'X-API-Key': config.secretKey },
          json: {
            response: captchaToken,
            sitekey: config.siteKey,
          },
          // Friendly Captcha returns 4xx JSON error payloads for invalid API keys or sitekeys.
          throwHttpErrors: false,
          retry: 0,
          timeout: 10_000,
          fetch: ssrfProtectedFetch,
        })
        .json();

      const responseGuard = z.object({
        success: z.boolean(),
        error: z
          .object({
            error_code: z.string(),
            detail: z.string().optional(),
          })
          .optional(),
      });

      const response = responseGuard.parse(result);
      const { error } = response;
      const errorMessage =
        !response.success && error
          ? [error.error_code, error.detail].filter(Boolean).join(': ')
          : undefined;

      this.log.append({
        success: response.success,
        errorMessage,
      });

      return response.success;
    } catch {
      this.log.append({
        success: false,
        errorMessage: 'Failed to get the result from Friendly Captcha',
      });

      return false;
    }
  }

  private async verifyRecaptchaEnterprise(config: RecaptchaEnterpriseConfig, captchaToken: string) {
    try {
      const result = await ky
        .post(
          `https://recaptchaenterprise.googleapis.com/v1/projects/${config.projectId}/assessments?key=${config.secretKey}`,
          {
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              event: {
                token: captchaToken,
                siteKey: config.siteKey,
                // We can't decide the action here, because the interaction event may change after the user interaction.
                // So we use a fixed action here.
                expectedAction: 'interaction',
              },
            }),
          }
        )
        .json();

      const responseGuard = z.object({
        tokenProperties: z.object({
          valid: z.boolean(),
        }),
        riskAnalysis: z.object({
          score: z.number(),
        }),
      });

      const {
        tokenProperties: { valid },
        riskAnalysis: { score },
      } = responseGuard.parse(result);

      const success = isScorePass({
        valid,
        score,
        mode: config.mode,
        scoreThreshold: config.scoreThreshold,
      });

      this.log.append({
        success,
        score,
        mode: config.mode ?? RecaptchaEnterpriseMode.Invisible,
      });

      return success;
    } catch {
      this.log.append({
        success: false,
        errorMessage: 'Failed to get the result from Google Recaptcha Enterprise',
      });

      return false;
    }
  }
}

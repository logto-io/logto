import { z } from 'zod';

// Only log documented codes from the tenant-supplied endpoint.
const errorCodeGuard = z.enum([
  'missing-input-secret',
  'invalid-input-secret',
  'missing-input-response',
  'invalid-input-response',
  'bad-request',
  'timeout-or-duplicate',
  'internal-error',
]);

const responseGuard = z.object({
  success: z.boolean(),
  hostname: z.string().optional(),
  action: z.string().optional(),
  would_reject: z.boolean().optional(),
  'error-codes': z.array(errorCodeGuard).optional(),
});

export const getFCaptchaError = (response: unknown, hostname?: string) => {
  const result = responseGuard.safeParse(response);
  if (!result.success) {
    return 'Invalid FCaptcha response';
  }

  const { data } = result;
  if (data['error-codes']?.length) {
    return data['error-codes'].join(', ');
  }

  if (!data.success) {
    return 'FCaptcha rejected the token';
  }

  // Hosted observe mode can report success even for a rejected submission.
  if (data.would_reject) {
    return 'FCaptcha flagged the token in observe mode';
  }

  if (!data.hostname || data.hostname !== hostname) {
    return 'FCaptcha hostname mismatch';
  }

  if (data.action !== 'interaction') {
    return 'FCaptcha action mismatch';
  }
};

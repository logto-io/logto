import { z } from 'zod';

import type { ManagedVerification, VerificationCodeCheckResult } from '@logto/connector-kit';

export const logtoSmsConfigGuard = z.object({});

export type LogtoSmsConfig = z.infer<typeof logtoSmsConfigGuard>;

export const sendResponseGuard = z.object({
  reference: z.string().min(1).max(128),
}) satisfies z.ZodType<Awaited<ReturnType<ManagedVerification['send']>>>;

export const checkResponseGuard = z.object({
  result: z.enum(['approved', 'incorrect', 'expired', 'attempts_exceeded']),
}) satisfies z.ZodType<{ result: VerificationCodeCheckResult }>;

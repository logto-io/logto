import { z } from 'zod';

export const logtoSmsConfigGuard = z.object({});

export type LogtoSmsConfig = z.infer<typeof logtoSmsConfigGuard>;

import { z } from 'zod';

import { urlRegEx, type ToZodObject } from '@logto/connector-kit';

/**
 * Maximum UTF-16 code units allowed for `brandName` so every localized verification template fits
 * within the 70-code-unit UCS-2 single-segment SMS budget.
 */
export const maxBrandNameLength = 20;

const controlCharRegEx = /[\p{Cc}\p{Zl}\p{Zp}]/u;

export type LogtoSmsConfig = {
  brandName?: string;
};

const brandNameGuard = z.preprocess(
  (value) => {
    if (typeof value !== 'string') {
      return value;
    }

    const trimmed = value.trim();

    return trimmed === '' ? undefined : trimmed;
  },
  z
    .string()
    .max(maxBrandNameLength, `Brand name must be at most ${maxBrandNameLength} characters.`)
    .refine(
      (value) => !controlCharRegEx.test(value),
      'Control characters are not allowed in brand name.'
    )
    .refine((value) => !urlRegEx.test(value), 'URL is not allowed in brand name.')
    .optional()
);

export const logtoSmsConfigGuard = z.object({
  brandName: brandNameGuard,
}) satisfies ToZodObject<LogtoSmsConfig>;

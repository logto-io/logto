import { z } from 'zod';

import { TemplateType, templateTypeGuard } from '@logto/connector-kit';

/** International number without `+`: country code first, 8 to 15 digits, no leading zero. */
export const internationalNumber = /^[1-9]\d{7,14}$/;
/** A numeric sender of up to 15 digits, or an alphanumeric sender of up to 11 printable ASCII characters. */
const sender = /^(?:\d{1,15}|[ -~]{1,11})$/;
/** API error codes and request IDs are short tokens. Anything else is not copied into errors. */
export const safeToken = /^[\w.:-]{1,100}$/;

const templateGuard = z.object({
  // Native enum issues include the submitted value in diagnostics.
  usageType: z.string().refine((value) => templateTypeGuard.safeParse(value).success),
  content: z.string().regex(/\S/),
});

export const wayvzConfigGuard = z.object({
  apiKey: z.string().trim().regex(/^\S+$/),
  sender: z
    .string()
    .trim()
    .transform((value) => value.replace(/^\+/, ''))
    .refine((value) => sender.test(value), 'Invalid sender.'),
  templates: z
    .array(templateGuard)
    .refine(
      (templates) => templates.some(({ usageType }) => usageType === TemplateType.Generic),
      'A Generic template is required.'
    ),
});

export type WayvzConfig = z.infer<typeof wayvzConfigGuard>;

export const wayvzResponseGuard = z.object({
  messages: z
    .array(
      z.object({
        messageId: z.string().trim().min(1),
        status: z.object({ groupName: z.string(), name: z.string().optional() }).optional(),
      })
    )
    .length(1),
});

export const wayvzErrorGuard = z.object({
  error: z.object({
    code: z.string().optional(),
    requestId: z.string().optional(),
  }),
});

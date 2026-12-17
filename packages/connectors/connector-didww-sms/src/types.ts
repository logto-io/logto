import { z } from 'zod';

import { optionalNonEmptyStringGuard, TemplateType, templateTypeGuard } from '@logto/connector-kit';

export const internationalNumber = /^[1-9]\d{6,14}$/;
const senderId = /^(?=.*[A-Za-z])[\dA-Za-z]{2,11}$/;

const templateGuard = z.object({
  // Native enum issues include the submitted value in diagnostics.
  usageType: z.string().refine((value) => templateTypeGuard.safeParse(value).success),
  content: z.string().regex(/\S/),
});

export const didwwConfigGuard = z
  .object({
    username: z
      .string()
      .trim()
      .min(1)
      .regex(/^[^\n\r:]+$/),
    password: z.string().regex(/\S/),
    source: optionalNonEmptyStringGuard.refine(
      (value) => !value || internationalNumber.test(value) || senderId.test(value),
      'Invalid DID number or Sender ID.'
    ),
    campaignId: optionalNonEmptyStringGuard.pipe(z.string().uuid().optional()),
    templates: z
      .array(templateGuard)
      .refine(
        (templates) => templates.some(({ usageType }) => usageType === TemplateType.Generic),
        'A Generic template is required.'
      ),
  })
  .refine(({ source, campaignId }) => Boolean(source) !== Boolean(campaignId), {
    message: 'Provide either a Sender ID or a campaign ID, not both.',
  });

export const didwwResponseGuard = z.object({
  data: z.object({ type: z.literal('outbound_messages'), id: z.string().trim().min(1) }),
  errors: z.never().optional(),
});

import { z } from 'zod';

import { TemplateType, templateTypeGuard } from '@logto/connector-kit';

const requiredTemplateTypes = [
  TemplateType.Register,
  TemplateType.SignIn,
  TemplateType.ForgotPassword,
  TemplateType.Generic,
];

const nonEmptyString = z
  .string()
  .min(1)
  .refine((value) => value === value.trim());

const templateGuard = z.object({
  usageType: templateTypeGuard,
  template: nonEmptyString,
});

export const senderyEmailConfigGuard = z.object({
  apiKey: nonEmptyString,
  supportedLocales: z.string().optional(),
  templates: z
    .array(templateGuard)
    .refine(
      (templates) =>
        requiredTemplateTypes.every((type) =>
          templates.some(({ usageType }) => usageType === type)
        ),
      { message: 'Templates for Register, SignIn, ForgotPassword, and Generic must be provided.' }
    ),
});

export type SenderyEmailConfig = z.infer<typeof senderyEmailConfigGuard>;

export const senderyEmailResponseGuard = z.object({
  id: z.string().min(1),
  status: z.string().min(1),
});

export const senderyCapacityErrorGuard = z.object({
  code: z.literal('email_capacity_exceeded'),
});

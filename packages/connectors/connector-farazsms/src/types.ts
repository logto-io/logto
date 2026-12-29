import { z } from 'zod';

import { TemplateType, templateTypeGuard } from '@logto/connector-kit';

/**
 * @doc https://docs.farazsms.com
 */

export type PatternSendParameters = {
  code: string;
  recipient: string;
  attributes: Record<string, string>;
  line_number: string;
  number_format: 'english';
};

export type SimpleSendParameters = {
  text: string;
  recipients: string[];
  line_number: string;
  number_format: 'english';
};

export const farazSmsResponseGuard = z
  .object({
    status: z.enum(['success', 'error']),
    message: z.unknown().optional(),
    data: z.unknown().optional(),
  })
  .passthrough();

export type FarazSmsResponse = z.infer<typeof farazSmsResponseGuard>;

const requiredTemplateUsageTypes: TemplateType[] = [
  TemplateType.Register,
  TemplateType.SignIn,
  TemplateType.ForgotPassword,
  TemplateType.Generic,
];

const optionalNonEmptyString = z
  .string()
  .trim()
  .optional()
  .transform((value) => (value === '' ? undefined : value));

export const templateGuard = z
  .object({
    usageType: templateTypeGuard,
    patternCode: optionalNonEmptyString,
    codeVariable: optionalNonEmptyString,
    content: optionalNonEmptyString,
  })
  .refine((template) => Boolean(template.patternCode) || Boolean(template.content), {
    message: 'Each template must provide patternCode or content.',
  });

export type FarazSmsTemplate = z.infer<typeof templateGuard>;

export const farazSmsConfigGuard = z.object({
  apiKey: z.string().trim().min(1),
  lineNumber: z.string().trim().min(1),
  templates: z.array(templateGuard).refine(
    (templates) =>
      requiredTemplateUsageTypes.every((requiredType) =>
        templates.map((template) => template.usageType).includes(requiredType)
      ),
    (templates) => ({
      message: `Template with UsageType (${requiredTemplateUsageTypes
        .filter(
          (requiredType) => !templates.map((template) => template.usageType).includes(requiredType)
        )
        .join(', ')}) should be provided!`,
    })
  ),
});

export type FarazSmsConfig = z.infer<typeof farazSmsConfigGuard>;

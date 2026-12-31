import { z } from 'zod';

import { TemplateType, templateTypeGuard } from '@logto/connector-kit';

/**
 * @doc https://mailkite.dev/docs/sending
 */

export enum ContentType {
  Text = 'text/plain',
  Html = 'text/html',
}

/**
 * MailKite send API request payload (`POST /v1/send`).
 */
export type MailKiteEmailRequest = {
  from: string;
  to: string[];
  subject: string;
  html?: string;
  text?: string;
  replyTo?: string;
};

/**
 * Template configuration for different usage types
 */
const templateGuard = z.object({
  usageType: templateTypeGuard,
  type: z.nativeEnum(ContentType),
  subject: z.string(),
  content: z.string(), // With variable {{code}}, supports HTML
});

const requiredTemplateTypes = [
  TemplateType.Register,
  TemplateType.SignIn,
  TemplateType.ForgotPassword,
  TemplateType.Generic,
];

/**
 * MailKite connector configuration
 */
export const mailKiteEmailConfigGuard = z.object({
  apiKey: z.string().min(1),
  sender: z.string().email(),
  senderName: z.string().optional(),
  templates: z.array(templateGuard).refine(
    (templates) =>
      requiredTemplateTypes.every((requiredType) =>
        templates.some((template) => template.usageType === requiredType)
      ),
    (templates) => ({
      message: `Template with UsageType (${requiredTemplateTypes
        .filter(
          (requiredType) => !templates.some((template) => template.usageType === requiredType)
        )
        .join(', ')}) should be provided!`,
    })
  ),
});

export type MailKiteEmailConfig = z.infer<typeof mailKiteEmailConfigGuard>;

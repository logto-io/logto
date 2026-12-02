import { z } from 'zod';

import { templateTypeGuard, TemplateType } from '@logto/connector-kit';

/**
 * @doc https://resend.com/docs/api-reference/emails/send-email
 */

export enum ContentType {
  Text = 'text/plain',
  Html = 'text/html',
}

/**
 * Resend API request payload
 */
export type ResendEmailRequest = {
  from: string;
  to: string[];
  subject: string;
  html?: string;
  text?: string;
  reply_to?: string;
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

/**
 * Resend connector configuration
 */
export const resendEmailConfigGuard = z.object({
  apiKey: z.string(),
  sender: z.string().email(),
  senderName: z.string().optional(),
  templates: z.array(templateGuard).refine(
    (templates) =>
      [
        TemplateType.Register,
        TemplateType.SignIn,
        TemplateType.ForgotPassword,
        TemplateType.Generic,
      ].every((requiredType) =>
        templates.map((template) => template.usageType).includes(requiredType)
      ),
    (templates) => ({
      message: `Template with UsageType (${[
        TemplateType.Register,
        TemplateType.SignIn,
        TemplateType.ForgotPassword,
        TemplateType.Generic,
      ]
        .filter(
          (requiredType) => !templates.map((template) => template.usageType).includes(requiredType)
        )
        .join(', ')}) should be provided!`,
    })
  ),
});

export type ResendEmailConfig = z.infer<typeof resendEmailConfigGuard>;

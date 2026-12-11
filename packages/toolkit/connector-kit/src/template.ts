import { z, type ZodType, type ZodTypeDef } from 'zod';

import {
  type EmailMailbox,
  hasUnresolvedHandlebar,
  parseMailbox,
  stripHeaderControlChars,
} from './smtp-mailbox.js';
import { type EmailTemplateDetails, type SendMessagePayload } from './types/index.js';

export const getValue = (object: Record<string, unknown>, path: string): unknown | undefined => {
  return path.split('.').reduce<unknown | undefined>((current, part) => {
    // Return undefined if the current value is not an object
    if (!current || typeof current !== 'object') {
      return;
    }

    // eslint-disable-next-line no-restricted-syntax -- indexing an already-checked object record by path segment
    return (current as Record<string, unknown>)[part];
  }, object);
};

/**
 * Replace all handlebars that match the keys in {@link SendMessagePayload} with the payload
 * values.
 *
 * - If the payload does not contain the root property, the handlebars will not be replaced.
 * - If the payload contains the root property but does not contain the nested property,
 *  the handlebars will be replaced with an empty string.
 *
 * @param template The template to replace the handlebars with.
 * @param payload The payload to replace the handlebars with.
 * @returns The replaced template.
 *
 * @example
 * ```ts
 * replaceSendMessageHandlebars('Your verification code is {{code}}', { code: '123456' });
 * // 'Your verification code is 123456'
 *
 * replaceSendMessageHandlebars('Your application name is {{application.name}}', { application: { name: 'Logto' } });
 * // 'Your application name is Logto'
 *
 * replaceSendMessageHandlebars('Your application name is {{application.name}}', { application: {}});
 * // 'Your application name is '
 * ```
 *
 * @example
 * ```ts
 * replaceSendMessageHandlebars('Your verification code is {{code}}', {});
 * // 'Your verification code is {{code}}'
 *
 * replaceSendMessageHandlebars('Your application name is {{application.name}}', {});
 * // 'Your application name is {{application.name}}'
 * ```
 */
export const replaceSendMessageHandlebars = (
  template: string,
  payload: SendMessagePayload
): string => {
  const regex = /{{\s*([\w.]+)\s*}}/g;

  return template.replaceAll(regex, (handleBar, key: string) => {
    const baseKey = key.split('.')[0];
    // If the root variable does not exist in the payload, return the original key
    if (!(baseKey && baseKey in payload)) {
      return handleBar;
    }

    const value = getValue(payload, key);

    return String(value ?? '');
  });
};

/**
 * Parses an optional rendered string, trimming whitespace and converting empty or
 * whitespace-only strings to `undefined`.
 */
export const optionalNonEmptyStringGuard = z
  .string()
  .transform((value) => {
    const trimmed = value.trim();
    return trimmed.length > 0 ? trimmed : undefined;
  })
  .optional();

/**
 * Parses an optional rendered header value (such as a sender display name or subject),
 * stripping ASCII control characters, trimming whitespace, and converting empty results
 * to `undefined`.
 */
export const optionalHeaderStringGuard = z
  .string()
  .transform((value) => {
    const sanitized = stripHeaderControlChars(value).trim();
    return sanitized.length > 0 ? sanitized : undefined;
  })
  .optional();

/**
 * Parses an optional rendered sender (`sendFrom`) value, stripping ASCII control characters,
 * trimming whitespace, and returning `undefined` when empty or retaining unresolved placeholders.
 */
export const optionalSendFromGuard = z
  .string()
  .transform((value) => {
    const sanitized = stripHeaderControlChars(value).trim();
    return sanitized.length > 0 && !hasUnresolvedHandlebar(sanitized) ? sanitized : undefined;
  })
  .optional();

/**
 * Parses an optional rendered RFC 5322 mailbox (`email`, `Name <email>`, or `email (Name)`).
 * Returns `undefined` when the rendered value is empty, retains unresolved placeholders, or is
 * not a valid email address.
 */
export const optionalMailboxGuard = z
  .string()
  .transform((value) => parseMailbox(value))
  .optional();

/**
 * Parses an optional rendered RFC 5322 mailbox or mailbox list header (such as `Reply-To`) for
 * providers that validate addresses themselves (preserving unquoted comma names, comments,
 * comma-separated lists, `localhost`, and non-ASCII addresses). Returns `undefined` when empty,
 * missing `@`, or retaining unresolved placeholders.
 */
export const optionalMailboxListGuard = z
  .string()
  .transform((value) => {
    const sanitized = stripHeaderControlChars(value).trim();
    return sanitized.includes('@') && !hasUnresolvedHandlebar(sanitized) ? sanitized : undefined;
  })
  .optional();

export type RenderedEmailTemplate = {
  subject: string;
  content: string;
  contentType?: 'text/html' | 'text/plain';
  replyTo?: EmailMailbox;
  sendFrom?: string;
};

export const renderedEmailTemplateGuard = z.object({
  subject: z.string(),
  content: z.string(),
  contentType: z.union([z.literal('text/html'), z.literal('text/plain')]).optional(),
  replyTo: optionalMailboxGuard,
  sendFrom: optionalSendFromGuard,
}) satisfies z.ZodType<RenderedEmailTemplate, z.ZodTypeDef, unknown>;

/**
 * Interpolate all top-level string fields of a template object with `payload` via
 * {@link replaceSendMessageHandlebars}, then parse and normalize the rendered object with
 * `guard`.
 *
 * Validating after interpolation ensures optional fields that render to empty strings,
 * whitespace, or invalid formats resolve to `undefined` instead of leaking into provider
 * requests.
 */
export const renderTemplate = <Output>(
  template: Record<string, unknown>,
  payload: SendMessagePayload,
  guard: ZodType<Output, ZodTypeDef, unknown>
): Output => {
  const interpolated = Object.fromEntries(
    Object.entries(template).map(([key, value]) => [
      key,
      typeof value === 'string' ? replaceSendMessageHandlebars(value, payload) : value,
    ])
  );

  return guard.parse(interpolated);
};

/**
 * Render an {@link EmailTemplateDetails} (or compatible connector template) with `payload`
 * in a single call: interpolates all template fields first, then validates and normalizes
 * optional fields (`replyTo`, `sendFrom`) so empty or invalid rendered values resolve to
 * `undefined`.
 */
export const renderEmailTemplate = (
  template: Pick<EmailTemplateDetails, 'subject' | 'content'> & Partial<EmailTemplateDetails>,
  payload: SendMessagePayload
): RenderedEmailTemplate => renderTemplate(template, payload, renderedEmailTemplateGuard);

import { assert, conditional, trySafe } from '@silverhand/essentials';
import { got, HTTPError } from 'got';
import { z } from 'zod';

import type {
  GetConnectorConfig,
  SendMessageFunction,
  CreateConnector,
  EmailConnector,
  SendMessagePayload,
  GetI18nEmailTemplate,
  EmailTemplateDetails,
} from '@logto/connector-kit';
import {
  ConnectorError,
  ConnectorErrorCodes,
  ConnectorType,
  formatMailbox,
  optionalHeaderStringGuard,
  optionalMailboxListGuard,
  optionalNonEmptyStringGuard,
  parseSendFrom,
  renderedEmailTemplateGuard,
  renderTemplate,
  validateConfig,
  TemplateType,
} from '@logto/connector-kit';

import { defaultMetadata } from './constant.js';
import { type DeliveryConfig, mailgunConfigGuard } from './types.js';

const removeUndefinedKeys = (object: Record<string, unknown>) =>
  Object.fromEntries(Object.entries(object).filter(([, value]) => value !== undefined));

const renderedDeliveryConfigGuard = z.union([
  z.object({
    template: z.string(),
    variables: z.record(z.unknown()).optional(),
    subject: optionalHeaderStringGuard,
    replyTo: optionalMailboxListGuard,
  }),
  z.object({
    html: z.string(),
    text: optionalNonEmptyStringGuard,
    subject: optionalHeaderStringGuard,
    replyTo: optionalMailboxListGuard,
  }),
]);

const renderedCustomTemplateGuard = renderedEmailTemplateGuard.extend({
  replyTo: optionalMailboxListGuard,
});

const getDataFromDeliveryConfig = (
  deliveryConfig: DeliveryConfig,
  payload: SendMessagePayload
): Record<string, string | undefined> => {
  const { subject, replyTo, ...rest } = renderTemplate(
    deliveryConfig,
    payload,
    renderedDeliveryConfigGuard
  );
  const commonData = {
    subject,
    'h:Reply-To': replyTo,
  };

  if ('template' in rest) {
    return {
      ...commonData,
      template: rest.template,
      'h:X-Mailgun-Variables': JSON.stringify({ ...rest.variables, ...payload }),
    };
  }

  return {
    ...commonData,
    html: rest.html,
    text: rest.text,
  };
};

const getDataFromCustomTemplate = (
  template: EmailTemplateDetails,
  payload: SendMessagePayload,
  fallbackFrom: string
): Record<string, string | undefined> => {
  const {
    replyTo,
    subject,
    content,
    contentType = 'text/html',
    sendFrom,
  } = renderTemplate(template, payload, renderedCustomTemplateGuard);
  const from = sendFrom
    ? parseSendFrom(sendFrom, fallbackFrom, undefined, { loose: true })
    : undefined;

  return {
    subject,
    'h:Reply-To': replyTo,
    // Since html can render plain text, we always send the content as html
    html: conditional(content),
    // If contentType is text/plain, we will use text instead of html
    text: conditional(contentType === 'text/plain' && content),
    // If provided this value will override the from value in the config
    from: from && formatMailbox(from.email, from.name),
  };
};

const sendMessage = (
  getConfig: GetConnectorConfig,
  getI18nEmailTemplate?: GetI18nEmailTemplate
): SendMessageFunction => {
  return async ({ to, type, payload }, inputConfig) => {
    const config = inputConfig ?? (await getConfig(defaultMetadata.id));
    validateConfig(config, mailgunConfigGuard);

    const { endpoint, domain, apiKey, from, deliveries } = config;

    const customTemplate = await trySafe(async () => getI18nEmailTemplate?.(type, payload.locale));
    const template = deliveries[type] ?? deliveries[TemplateType.Generic];

    const data = customTemplate
      ? getDataFromCustomTemplate(customTemplate, payload, from)
      : // Fallback to the default template if the custom i18n template is not found.
        template && getDataFromDeliveryConfig(template, payload);

    assert(data, new ConnectorError(ConnectorErrorCodes.TemplateNotFound));

    try {
      return await got.post(
        new URL(`/v3/${domain}/messages`, endpoint ?? 'https://api.mailgun.net').toString(),
        {
          username: 'api',
          password: apiKey,
          form: {
            from,
            to,
            ...removeUndefinedKeys(data),
          },
        }
      );
    } catch (error) {
      if (error instanceof HTTPError) {
        const {
          response: { body, statusCode },
        } = error;

        throw new ConnectorError(ConnectorErrorCodes.General, { statusCode, body });
      }
      throw new ConnectorError(ConnectorErrorCodes.General, error);
    }
  };
};

const createMailgunMailConnector: CreateConnector<EmailConnector> = async ({
  getConfig,
  getI18nEmailTemplate,
}) => {
  return {
    metadata: defaultMetadata,
    type: ConnectorType.Email,
    configGuard: mailgunConfigGuard,
    sendMessage: sendMessage(getConfig, getI18nEmailTemplate),
  };
};

export default createMailgunMailConnector;

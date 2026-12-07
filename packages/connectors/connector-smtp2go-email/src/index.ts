import { assert, conditional, trySafe } from '@silverhand/essentials';
import { got, HTTPError } from 'got';

import type {
  GetConnectorConfig,
  SendMessageFunction,
  CreateConnector,
  EmailConnector,
  GetI18nEmailTemplate,
  EmailTemplateDetails,
  SendMessagePayload,
} from '@logto/connector-kit';
import {
  ConnectorError,
  ConnectorErrorCodes,
  validateConfig,
  ConnectorType,
  getConfigTemplateByType,
  formatMailbox,
  optionalMailboxListGuard,
  parseSendFrom,
  renderEmailTemplate,
  renderedEmailTemplateGuard,
  renderTemplate,
} from '@logto/connector-kit';

import { defaultMetadata, endpoint } from './constant.js';
import { ContentType, smtp2goEmailConfigGuard } from './types.js';
import type { Smtp2goEmailConfig, Smtp2goEmailRequest } from './types.js';

const renderedCustomTemplateGuard = renderedEmailTemplateGuard.extend({
  replyTo: optionalMailboxListGuard,
});

const buildRequestFromDefaultTemplate = (
  to: string,
  config: Smtp2goEmailConfig,
  template: Smtp2goEmailConfig['templates'][0],
  payload: SendMessagePayload
): Smtp2goEmailRequest => {
  const { subject, content } = renderEmailTemplate(
    { subject: template.subject, content: template.content },
    payload
  );

  return {
    api_key: config.apiKey,
    to: [to],
    sender: formatMailbox(config.sender, config.senderName),
    subject,
    ...(template.type === ContentType.Html ? { html_body: content } : { text_body: content }),
  };
};

const buildRequestFromCustomTemplate = (
  to: string,
  config: Smtp2goEmailConfig,
  template: EmailTemplateDetails,
  payload: SendMessagePayload
): Smtp2goEmailRequest => {
  const {
    subject,
    content,
    sendFrom,
    replyTo,
    contentType = 'text/html',
  } = renderTemplate(template, payload, renderedCustomTemplateGuard);
  const { email: senderEmail, name: senderName } = sendFrom
    ? parseSendFrom(sendFrom, config.sender, config.senderName, { loose: true })
    : { email: config.sender, name: config.senderName };

  return {
    api_key: config.apiKey,
    to: [to],
    sender: formatMailbox(senderEmail, senderName),
    subject,
    ...(contentType === 'text/html' ? { html_body: content } : { text_body: content }),
    ...conditional(
      replyTo && {
        custom_headers: [{ header: 'Reply-To', value: replyTo }],
      }
    ),
  };
};

const sendMessage =
  (
    getConfig: GetConnectorConfig,
    getI18nEmailTemplate?: GetI18nEmailTemplate
  ): SendMessageFunction =>
  async (data, inputConfig) => {
    const { to, type, payload } = data;
    const config = inputConfig ?? (await getConfig(defaultMetadata.id));
    validateConfig(config, smtp2goEmailConfigGuard);

    const customTemplate = await trySafe(async () => getI18nEmailTemplate?.(type, payload.locale));

    const template = getConfigTemplateByType(type, config);

    const requestPayload = customTemplate
      ? buildRequestFromCustomTemplate(to, config, customTemplate, payload)
      : template && buildRequestFromDefaultTemplate(to, config, template, payload);

    assert(requestPayload, new ConnectorError(ConnectorErrorCodes.TemplateNotFound));

    try {
      return await got.post(endpoint, {
        json: requestPayload,
        responseType: 'json',
      });
    } catch (error: unknown) {
      if (error instanceof HTTPError) {
        const {
          response: { body, statusCode },
        } = error;

        throw new ConnectorError(ConnectorErrorCodes.General, { statusCode, body });
      }

      // Re-throw if already a ConnectorError
      if (error instanceof ConnectorError) {
        throw error;
      }

      throw new ConnectorError(ConnectorErrorCodes.General, error);
    }
  };

const createSmtp2goEmailConnector: CreateConnector<EmailConnector> = async ({
  getConfig,
  getI18nEmailTemplate,
}) => {
  return {
    metadata: defaultMetadata,
    type: ConnectorType.Email,
    configGuard: smtp2goEmailConfigGuard,
    sendMessage: sendMessage(getConfig, getI18nEmailTemplate),
  };
};

export default createSmtp2goEmailConnector;

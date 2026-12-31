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
  parseSendFrom,
  renderEmailTemplate,
} from '@logto/connector-kit';

import { defaultMetadata, defaultTimeout, endpoint } from './constant.js';
import { ContentType, mailKiteEmailConfigGuard } from './types.js';
import type { MailKiteEmailConfig, MailKiteEmailRequest } from './types.js';

const buildRequestFromDefaultTemplate = (
  to: string,
  config: MailKiteEmailConfig,
  template: MailKiteEmailConfig['templates'][0],
  payload: SendMessagePayload
): MailKiteEmailRequest => {
  const { subject, content } = renderEmailTemplate(
    { subject: template.subject, content: template.content },
    payload
  );

  return {
    from: formatMailbox(config.sender, config.senderName),
    to: [to],
    subject,
    ...(template.type === ContentType.Html ? { html: content } : { text: content }),
  };
};

const buildRequestFromCustomTemplate = (
  to: string,
  config: MailKiteEmailConfig,
  template: EmailTemplateDetails,
  payload: SendMessagePayload
): MailKiteEmailRequest => {
  const {
    subject,
    content,
    sendFrom,
    replyTo,
    contentType = 'text/html',
  } = renderEmailTemplate(template, payload);
  const { email: senderEmail, name: senderName } = sendFrom
    ? parseSendFrom(sendFrom, config.sender, config.senderName, { loose: true })
    : { email: config.sender, name: config.senderName };

  return {
    from: formatMailbox(senderEmail, senderName),
    to: [to],
    subject,
    ...(contentType === 'text/html' ? { html: content } : { text: content }),
    ...conditional(replyTo && { replyTo: formatMailbox(replyTo.email, replyTo.name) }),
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
    validateConfig(config, mailKiteEmailConfigGuard);

    const customTemplate = await trySafe(async () => getI18nEmailTemplate?.(type, payload.locale));

    const template = getConfigTemplateByType(type, config);

    const requestPayload = customTemplate
      ? buildRequestFromCustomTemplate(to, config, customTemplate, payload)
      : template && buildRequestFromDefaultTemplate(to, config, template, payload);

    assert(requestPayload, new ConnectorError(ConnectorErrorCodes.TemplateNotFound));

    try {
      return await got.post(endpoint, {
        headers: {
          Authorization: `Bearer ${config.apiKey}`,
        },
        json: requestPayload,
        responseType: 'json',
        timeout: { request: defaultTimeout },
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

const createMailKiteEmailConnector: CreateConnector<EmailConnector> = async ({
  getConfig,
  getI18nEmailTemplate,
}) => {
  return {
    metadata: defaultMetadata,
    type: ConnectorType.Email,
    configGuard: mailKiteEmailConfigGuard,
    sendMessage: sendMessage(getConfig, getI18nEmailTemplate),
  };
};

export default createMailKiteEmailConnector;

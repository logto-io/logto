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
  replaceSendMessageHandlebars,
  getConfigTemplateByType,
  formatMailbox,
  parseSendFrom,
  stripHeaderControlChars,
} from '@logto/connector-kit';

import { defaultMetadata, defaultTimeout, endpoint } from './constant.js';
import { ContentType, resendEmailConfigGuard } from './types.js';
import type { ResendEmailConfig, ResendEmailRequest } from './types.js';

const buildRequestFromDefaultTemplate = (
  to: string,
  config: ResendEmailConfig,
  template: ResendEmailConfig['templates'][0],
  payload: SendMessagePayload
): ResendEmailRequest => {
  const subject = replaceSendMessageHandlebars(template.subject, payload);
  const content = replaceSendMessageHandlebars(template.content, payload);

  return {
    from: formatMailbox(config.sender, config.senderName),
    to: [to],
    subject,
    ...(template.type === ContentType.Html ? { html: content } : { text: content }),
  };
};

const buildRequestFromCustomTemplate = (
  to: string,
  config: ResendEmailConfig,
  { subject, content, sendFrom, replyTo, contentType = 'text/html' }: EmailTemplateDetails,
  payload: SendMessagePayload
): ResendEmailRequest => {
  const processedSubject = replaceSendMessageHandlebars(subject, payload);
  const processedContent = replaceSendMessageHandlebars(content, payload);
  const renderedSendFrom = sendFrom ? replaceSendMessageHandlebars(sendFrom, payload) : undefined;
  const { email: senderEmail, name: senderName } = renderedSendFrom
    ? parseSendFrom(renderedSendFrom, config.sender, config.senderName)
    : { email: config.sender, name: config.senderName };
  const processedReplyTo = replyTo
    ? stripHeaderControlChars(replaceSendMessageHandlebars(replyTo, payload)).trim()
    : undefined;

  return {
    from: formatMailbox(senderEmail, senderName),
    to: [to],
    subject: processedSubject,
    ...(contentType === 'text/html' ? { html: processedContent } : { text: processedContent }),
    ...conditional(processedReplyTo && { reply_to: processedReplyTo }),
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
    validateConfig(config, resendEmailConfigGuard);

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

const createResendEmailConnector: CreateConnector<EmailConnector> = async ({
  getConfig,
  getI18nEmailTemplate,
}) => {
  return {
    metadata: defaultMetadata,
    type: ConnectorType.Email,
    configGuard: resendEmailConfigGuard,
    sendMessage: sendMessage(getConfig, getI18nEmailTemplate),
  };
};

export default createResendEmailConnector;

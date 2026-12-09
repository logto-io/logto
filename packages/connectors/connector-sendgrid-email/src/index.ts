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
  renderEmailTemplate,
} from '@logto/connector-kit';

import { defaultMetadata, endpoint } from './constant.js';
import { ContextType, sendGridMailConfigGuard } from './types.js';
import type { PublicParameters, SendGridMailConfig } from './types.js';

const buildParametersFromDefaultTemplate = (
  to: string,
  config: SendGridMailConfig,
  template: SendGridMailConfig['templates'][0],
  payload: SendMessagePayload
): PublicParameters => {
  const { subject, content } = renderEmailTemplate(
    { subject: template.subject, content: template.content },
    payload
  );

  return {
    personalizations: [{ to: [{ email: to }] }],
    from: {
      email: config.fromEmail,
      ...conditional(config.fromName && { name: config.fromName }),
    },
    subject,
    content: [
      {
        type: template.type,
        value: content,
      },
    ],
  };
};

const buildParametersFromCustomTemplate = (
  to: string,
  config: SendGridMailConfig,
  template: EmailTemplateDetails,
  payload: SendMessagePayload
): PublicParameters => {
  const {
    subject,
    content,
    sendFrom,
    replyTo,
    contentType = 'text/html',
  } = renderEmailTemplate(template, payload);
  const fromName = sendFrom ?? config.fromName;

  return {
    personalizations: [{ to: [{ email: to }] }],
    from: {
      email: config.fromEmail,
      ...conditional(fromName && { name: fromName }),
    },
    ...conditional(replyTo && { reply_to: replyTo }),
    subject,
    content: [
      {
        type: contentType === 'text/html' ? ContextType.Html : ContextType.Text,
        value: content,
      },
    ],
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
    validateConfig(config, sendGridMailConfigGuard);
    const { apiKey } = config;

    const customTemplate = await trySafe(async () => getI18nEmailTemplate?.(type, payload.locale));

    const template = getConfigTemplateByType(type, config);

    const parameters = customTemplate
      ? buildParametersFromCustomTemplate(to, config, customTemplate, payload)
      : template && buildParametersFromDefaultTemplate(to, config, template, payload);

    assert(parameters, new ConnectorError(ConnectorErrorCodes.TemplateNotFound));

    try {
      return await got.post(endpoint, {
        headers: {
          Authorization: 'Bearer ' + apiKey,
          'Content-Type': 'application/json',
        },
        json: parameters,
      });
    } catch (error: unknown) {
      if (error instanceof HTTPError) {
        const {
          response: { body: rawBody },
        } = error;

        assert(
          typeof rawBody === 'string',
          new ConnectorError(
            ConnectorErrorCodes.InvalidResponse,
            `Invalid response raw body type: ${typeof rawBody}`
          )
        );

        throw new ConnectorError(ConnectorErrorCodes.General, rawBody);
      }

      throw new ConnectorError(ConnectorErrorCodes.General, error);
    }
  };

const createSendGridMailConnector: CreateConnector<EmailConnector> = async ({
  getConfig,
  getI18nEmailTemplate,
}) => {
  return {
    metadata: defaultMetadata,
    type: ConnectorType.Email,
    configGuard: sendGridMailConfigGuard,
    sendMessage: sendMessage(getConfig, getI18nEmailTemplate),
  };
};

export default createSendGridMailConnector;

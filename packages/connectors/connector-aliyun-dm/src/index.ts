import { assert, trySafe } from '@silverhand/essentials';
import { HTTPError } from 'got';
import { z } from 'zod';

import type {
  CreateConnector,
  EmailConnector,
  GetConnectorConfig,
  GetI18nEmailTemplate,
  SendMessageFunction,
} from '@logto/connector-kit';
import {
  ConnectorError,
  ConnectorErrorCodes,
  ConnectorType,
  validateConfig,
  parseJson,
  renderEmailTemplate,
  getConfigTemplateByType,
} from '@logto/connector-kit';

import { defaultMetadata, defaultRegionId } from './constant.js';
import { singleSendMail } from './single-send-mail.js';
import {
  aliyunDmConfigGuard,
  sendEmailResponseGuard,
  sendMailErrorResponseGuard,
} from './types.js';

// Aliyun rejects a `ReplyAddress` with characters outside letters, digits, `_`, `.` and `-`
// (e.g. `+`) as `InvalidReplyAddress.Malformed`, so validate it before sending.
const replyAddressGuard = z.string().regex(/^[\w.-]+@[\w-]+(\.[\w-]+)+$/);

const resolveAliyunReplyAddress = (email?: string): string | undefined =>
  email && replyAddressGuard.safeParse(email).success ? email : undefined;

const sendMessage =
  (
    getConfig: GetConnectorConfig,
    getI18nEmailTemplate?: GetI18nEmailTemplate
  ): SendMessageFunction =>
  async (data, inputConfig) => {
    const { to, type, payload } = data;
    const config = inputConfig ?? (await getConfig(defaultMetadata.id));
    validateConfig(config, aliyunDmConfigGuard);
    const {
      accessKeyId,
      accessKeySecret,
      accountName,
      fromAlias,
      regionId = defaultRegionId,
    } = config;

    const customTemplate = await trySafe(async () => getI18nEmailTemplate?.(type, payload.locale));

    const template = customTemplate ?? getConfigTemplateByType(type, config);

    assert(
      template,
      new ConnectorError(
        ConnectorErrorCodes.TemplateNotFound,
        `Cannot find template for type: ${type}`
      )
    );

    const {
      subject,
      content,
      sendFrom,
      replyTo,
      contentType = 'text/html',
    } = renderEmailTemplate(
      customTemplate ?? { subject: template.subject, content: template.content },
      payload
    );
    // The i18n email template may customize the reply-to address. Skip it unless it also satisfies
    // Aliyun's stricter address character set (e.g. a `+` alias is rejected).
    const replyAddress = resolveAliyunReplyAddress(replyTo?.email);

    try {
      const httpResponse = await singleSendMail(
        {
          AccessKeyId: accessKeyId,
          RegionId: regionId,
          AccountName: accountName,
          ReplyToAddress: replyAddress ? 'true' : 'false',
          ...(replyAddress && { ReplyAddress: replyAddress }),
          AddressType: '1',
          ToAddress: to,
          FromAlias: sendFrom ?? fromAlias,
          Subject: subject,
          ...(contentType === 'text/plain' ? { TextBody: content } : { HtmlBody: content }),
        },
        accessKeySecret
      );

      const result = sendEmailResponseGuard.safeParse(parseJson(httpResponse.body));

      if (!result.success) {
        throw new ConnectorError(ConnectorErrorCodes.InvalidResponse, result.error);
      }

      return result.data;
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

        errorHandler(rawBody);
      }

      throw error;
    }
  };

const errorHandler = (errorResponseBody: string) => {
  const result = sendMailErrorResponseGuard.safeParse(parseJson(errorResponseBody));

  if (!result.success) {
    throw new ConnectorError(ConnectorErrorCodes.InvalidResponse, result.error);
  }

  const { Message: errorDescription, ...rest } = result.data;

  throw new ConnectorError(ConnectorErrorCodes.General, { errorDescription, ...rest });
};

const createAliyunDmConnector: CreateConnector<EmailConnector> = async ({
  getConfig,
  getI18nEmailTemplate,
}) => {
  return {
    metadata: defaultMetadata,
    type: ConnectorType.Email,
    configGuard: aliyunDmConfigGuard,
    sendMessage: sendMessage(getConfig, getI18nEmailTemplate),
  };
};

export default createAliyunDmConnector;

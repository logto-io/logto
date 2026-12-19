import { assert, trySafe } from '@silverhand/essentials';
import { got, TimeoutError } from 'got';

import {
  ConnectorError,
  ConnectorErrorCodes,
  ConnectorType,
  type CreateConnector,
  getConfigTemplateByType,
  replaceSendMessageHandlebars,
  type SmsConnector,
} from '@logto/connector-kit';

import { defaultMetadata, endpoint, requestTimeout } from './constant.js';
import { didwwConfigGuard, didwwResponseGuard, internationalNumber } from './types.js';

const parseResponse = (status: number, body: string) => {
  if (status === 429) {
    throw new ConnectorError(ConnectorErrorCodes.RateLimitExceeded, {
      status,
      errorDescription: 'DIDWW request rate limit reached.',
    });
  }

  if (status >= 400) {
    throw new ConnectorError(ConnectorErrorCodes.General, {
      status,
      errorDescription:
        status === 401 || status === 403
          ? 'Check the DIDWW trunk credentials and allowed IP addresses.'
          : 'DIDWW returned an error while submitting the message.',
    });
  }

  const result = didwwResponseGuard.safeParse(trySafe((): unknown => JSON.parse(body)));
  if (status !== 201 || !result.success) {
    throw new ConnectorError(ConnectorErrorCodes.InvalidResponse, {
      status,
      errorDescription: 'Unexpected DIDWW response. Message acceptance is unknown.',
    });
  }

  return { messageId: result.data.data.id };
};

const createDidwwSmsConnector: CreateConnector<SmsConnector> = async ({ getConfig }) => ({
  metadata: defaultMetadata,
  type: ConnectorType.Sms,
  configGuard: didwwConfigGuard,
  async sendMessage({ to, type, payload }, inputConfig) {
    const config = didwwConfigGuard.safeParse(inputConfig ?? (await getConfig(defaultMetadata.id)));
    assert(config.success, new ConnectorError(ConnectorErrorCodes.InvalidConfig));

    const { username, password, source, campaignId } = config.data;
    const template = getConfigTemplateByType(type, config.data);
    assert(template, new ConnectorError(ConnectorErrorCodes.TemplateNotFound));

    const destination = to.replace(/^(?:\+|00)/, '');
    assert(
      internationalNumber.test(destination),
      new ConnectorError(ConnectorErrorCodes.InvalidRequestParameters, {
        errorDescription: 'Use an international phone number with country code.',
      })
    );

    const content = replaceSendMessageHandlebars(template.content, payload);
    assert(
      content.trim(),
      new ConnectorError(ConnectorErrorCodes.InvalidConfig, {
        errorDescription: 'The rendered SMS must not be empty.',
      })
    );

    const { statusCode, body } = await got
      .post(endpoint, {
        headers: {
          Authorization: `Basic ${Buffer.from(`${username}:${password}`).toString('base64')}`,
          'Content-Type': 'application/vnd.api+json',
          Accept: 'application/vnd.api+json',
        },
        json: {
          data: {
            type: 'outbound_messages',
            attributes: {
              destination,
              content,
              ...(source ? { source } : { campaign_id: campaignId }),
            },
          },
        },
        timeout: { request: requestTimeout },
        retry: { limit: 0 },
        followRedirect: false,
        throwHttpErrors: false,
      })
      .catch((error: unknown) => {
        // Transport errors can contain the Authorization header and the entire SMS.
        throw new ConnectorError(ConnectorErrorCodes.General, {
          errorDescription:
            error instanceof TimeoutError
              ? 'DIDWW request timed out. Message acceptance is unknown.'
              : 'DIDWW request failed. Message acceptance is unknown.',
        });
      });

    return parseResponse(statusCode, body);
  },
});

export default createDidwwSmsConnector;

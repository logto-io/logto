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
import {
  internationalNumber,
  safeToken,
  wayvzConfigGuard,
  wayvzErrorGuard,
  wayvzResponseGuard,
} from './types.js';

const pickSafe = (value?: string) => (value && safeToken.test(value) ? value : undefined);

const throwApiError = (status: number, parsed: unknown): never => {
  // Only the error code and request ID are kept: the message text may echo the request.
  const apiError = wayvzErrorGuard.safeParse(parsed);
  const code = pickSafe(apiError.success ? apiError.data.error.code : undefined);
  const requestId = pickSafe(apiError.success ? apiError.data.error.requestId : undefined);
  const details = { status, ...(code && { code }), ...(requestId && { requestId }) };

  if (status === 429) {
    throw new ConnectorError(ConnectorErrorCodes.RateLimitExceeded, {
      ...details,
      errorDescription: 'WAYVZ request rate limit reached.',
    });
  }

  throw new ConnectorError(ConnectorErrorCodes.General, {
    ...details,
    errorDescription:
      status === 401 || status === 403
        ? 'Check the WAYVZ API key.'
        : 'WAYVZ returned an error while submitting the message.',
  });
};

const parseResponse = (status: number, body: string) => {
  const parsed = trySafe((): unknown => JSON.parse(body));

  if (status >= 400) {
    throwApiError(status, parsed);
  }

  const result = wayvzResponseGuard.safeParse(parsed);
  if (status < 200 || status >= 300 || !result.success) {
    throw new ConnectorError(ConnectorErrorCodes.InvalidResponse, {
      status,
      errorDescription: 'Unexpected WAYVZ response. Message acceptance is unknown.',
    });
  }

  const [message] = result.data.messages;
  if (message?.status?.groupName === 'REJECTED') {
    const reason = pickSafe(message.status.name);
    throw new ConnectorError(ConnectorErrorCodes.General, {
      status,
      ...(reason && { reason }),
      errorDescription: 'WAYVZ rejected the message.',
    });
  }

  return { messageId: message?.messageId };
};

const createWayvzSmsConnector: CreateConnector<SmsConnector> = async ({ getConfig }) => ({
  metadata: defaultMetadata,
  type: ConnectorType.Sms,
  configGuard: wayvzConfigGuard,
  async sendMessage({ to, type, payload }, inputConfig) {
    const config = wayvzConfigGuard.safeParse(inputConfig ?? (await getConfig(defaultMetadata.id)));
    assert(config.success, new ConnectorError(ConnectorErrorCodes.InvalidConfig));

    const { apiKey, sender } = config.data;
    const template = getConfigTemplateByType(type, config.data);
    assert(template, new ConnectorError(ConnectorErrorCodes.TemplateNotFound));

    const destination = to.replace(/^(?:\+|00)/, '');
    assert(
      internationalNumber.test(destination),
      new ConnectorError(ConnectorErrorCodes.InvalidRequestParameters, {
        errorDescription: 'Use an international phone number with country code.',
      })
    );

    const text = replaceSendMessageHandlebars(template.content, payload);
    assert(
      text.trim(),
      new ConnectorError(ConnectorErrorCodes.InvalidConfig, {
        errorDescription: 'The rendered SMS must not be empty.',
      })
    );

    const { statusCode, body } = await got
      .post(endpoint, {
        headers: {
          Authorization: `Bearer ${apiKey}`,
          Accept: 'application/json',
        },
        json: {
          messages: [{ sender, destinations: [{ to: destination }], content: { text } }],
          options: { type: 'transactional' },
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
              ? 'WAYVZ request timed out. Message acceptance is unknown.'
              : 'WAYVZ request failed. Message acceptance is unknown.',
        });
      });

    return parseResponse(statusCode, body);
  },
});

export default createWayvzSmsConnector;

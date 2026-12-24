import { assert, trySafe } from '@silverhand/essentials';
import { got, HTTPError, ParseError, RequestError } from 'got';

import type {
  CreateConnector,
  GetConnectorConfig,
  SendMessageFunction,
  SmsConnector,
} from '@logto/connector-kit';
import {
  ConnectorError,
  ConnectorErrorCodes,
  ConnectorType,
  getConfigTemplateByType,
  replaceSendMessageHandlebars,
  validateConfig,
} from '@logto/connector-kit';

import {
  defaultCodeVariable,
  defaultMetadata,
  defaultTimeout,
  patternEndpoint,
  simpleEndpoint,
} from './constant.js';
import type { FarazSmsResponse, PatternSendParameters, SimpleSendParameters } from './types.js';
import { farazSmsConfigGuard, farazSmsResponseGuard } from './types.js';

const iranianMobile = /^09\d{9}$/;

/**
 * Faraz SMS expects Iranian local numbers (`09xxxxxxxxx`). Convert Persian and Arabic-Indic
 * digits, drop punctuation, then map `+98` / `0098` / `98` prefixes onto a leading `0`.
 */
export const normalizeRecipient = (phoneNumber: string) => {
  const digits = phoneNumber
    .replaceAll(/[٠-٩]/g, (digit) => String((digit.codePointAt(0) ?? 0x06_60) - 0x06_60))
    .replaceAll(/[۰-۹]/g, (digit) => String((digit.codePointAt(0) ?? 0x06_f0) - 0x06_f0))
    .replaceAll(/\D/g, '')
    .replace(/^00/, '');

  if (digits.startsWith('98') && digits.length === 12) {
    return `0${digits.slice(2)}`;
  }

  if (digits.startsWith('9') && digits.length === 10) {
    return `0${digits}`;
  }

  return digits;
};

const formatApiMessage = (message: unknown): string => {
  if (typeof message === 'string' && message.trim()) {
    return message;
  }

  if (Array.isArray(message) && message.length > 0) {
    return message.map(String).join(', ');
  }

  if (message && typeof message === 'object') {
    return JSON.stringify(message);
  }

  return 'Faraz SMS request failed';
};

const toConnectorError = (statusCode: number, body: unknown): ConnectorError => {
  const parsed = farazSmsResponseGuard.safeParse(body);
  const message = parsed.success ? formatApiMessage(parsed.data.message) : JSON.stringify(body);

  if (statusCode === 429) {
    return new ConnectorError(ConnectorErrorCodes.RateLimitExceeded, {
      status: statusCode,
      errorDescription: message,
    });
  }

  if (!parsed.success && statusCode >= 400) {
    return new ConnectorError(ConnectorErrorCodes.InvalidResponse, {
      status: statusCode,
      errorDescription: typeof body === 'string' ? body : JSON.stringify(body),
    });
  }

  return new ConnectorError(ConnectorErrorCodes.General, {
    status: statusCode,
    errorDescription: message,
  });
};

const parseResponseBody = (rawBody: string): unknown =>
  trySafe((): unknown => JSON.parse(rawBody)) ?? rawBody;

const assertSuccess = (statusCode: number, body: unknown): FarazSmsResponse => {
  const parsed = farazSmsResponseGuard.safeParse(body);

  if (statusCode >= 400 || (parsed.success && parsed.data.status === 'error')) {
    throw toConnectorError(statusCode, body);
  }

  if (!parsed.success || parsed.data.status !== 'success') {
    throw new ConnectorError(ConnectorErrorCodes.InvalidResponse, {
      status: statusCode,
      errorDescription: typeof body === 'string' ? body : JSON.stringify(body),
    });
  }

  return parsed.data;
};

const requestHeaders = (apiKey: string) => ({
  'Api-Key': apiKey,
  'Content-Type': 'application/json',
  Accept: 'application/json',
});

const postJson = async (
  url: string,
  apiKey: string,
  json: PatternSendParameters | SimpleSendParameters
) => {
  try {
    const { statusCode, body } = await got.post(url, {
      headers: requestHeaders(apiKey),
      json,
      timeout: { request: defaultTimeout },
      retry: { limit: 0 },
      throwHttpErrors: false,
      responseType: 'text',
    });

    return assertSuccess(statusCode, parseResponseBody(body));
  } catch (error: unknown) {
    if (error instanceof ConnectorError) {
      throw error;
    }

    if (error instanceof HTTPError) {
      const rawBody = error.response.body;
      throw toConnectorError(
        error.response.statusCode,
        typeof rawBody === 'string' ? parseResponseBody(rawBody) : rawBody
      );
    }

    if (error instanceof ParseError) {
      throw new ConnectorError(ConnectorErrorCodes.InvalidResponse, String(error.response.body));
    }

    if (error instanceof RequestError) {
      throw new ConnectorError(ConnectorErrorCodes.General, {
        errorDescription: `Faraz SMS request failed: ${error.message}`,
      });
    }

    throw new ConnectorError(
      ConnectorErrorCodes.General,
      error instanceof Error ? error.message : String(error)
    );
  }
};

const sendMessage =
  (getConfig: GetConnectorConfig): SendMessageFunction =>
  async (data, inputConfig) => {
    const { to, type, payload } = data;
    const config = inputConfig ?? (await getConfig(defaultMetadata.id));
    validateConfig(config, farazSmsConfigGuard);
    const { apiKey, lineNumber } = farazSmsConfigGuard.parse(config);
    const template = getConfigTemplateByType(type, farazSmsConfigGuard.parse(config));

    assert(
      template,
      new ConnectorError(
        ConnectorErrorCodes.TemplateNotFound,
        `Cannot find template for type: ${type}`
      )
    );

    const recipient = normalizeRecipient(to);

    assert(
      iranianMobile.test(recipient),
      new ConnectorError(ConnectorErrorCodes.InvalidRequestParameters, {
        errorDescription: 'Use an Iranian mobile number in the form 09xxxxxxxxx.',
      })
    );

    if (template.patternCode) {
      const parameters: PatternSendParameters = {
        code: template.patternCode,
        recipient,
        attributes: {
          [template.codeVariable ?? defaultCodeVariable]: String(payload.code ?? ''),
        },
        line_number: lineNumber,
        number_format: 'english',
      };

      return postJson(patternEndpoint, apiKey, parameters);
    }

    assert(
      template.content,
      new ConnectorError(
        ConnectorErrorCodes.TemplateNotFound,
        `Cannot find template content for type: ${type}`
      )
    );

    const parameters: SimpleSendParameters = {
      text: replaceSendMessageHandlebars(template.content, payload),
      recipients: [recipient],
      line_number: lineNumber,
      number_format: 'english',
    };

    return postJson(simpleEndpoint, apiKey, parameters);
  };

const createFarazSmsConnector: CreateConnector<SmsConnector> = async ({ getConfig }) => {
  return {
    metadata: defaultMetadata,
    type: ConnectorType.Sms,
    configGuard: farazSmsConfigGuard,
    sendMessage: sendMessage(getConfig),
  };
};

export default createFarazSmsConnector;

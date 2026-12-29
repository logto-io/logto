import { got, HTTPError, ParseError } from 'got';
import { randomUUID } from 'node:crypto';

import type {
  CreateConnector,
  EmailConnector,
  GetConnectorConfig,
  SendMessageFunction,
  SendMessagePayload,
} from '@logto/connector-kit';
import {
  ConnectorError,
  ConnectorErrorCodes,
  ConnectorType,
  TemplateType,
  getConfigTemplateByType,
  getValue,
  validateConfig,
} from '@logto/connector-kit';

import { defaultMetadata, defaultTimeout, endpoint } from './constant.js';
import {
  senderyCapacityErrorGuard,
  senderyEmailConfigGuard,
  senderyEmailResponseGuard,
} from './types.js';

const toConnectorError = (error: unknown): ConnectorError => {
  if (error instanceof ConnectorError) {
    return error;
  }

  if (error instanceof HTTPError) {
    const { statusCode } = error.response;
    if (statusCode === 401 || statusCode === 403) {
      return new ConnectorError(ConnectorErrorCodes.General, {
        statusCode,
        errorDescription: 'Sendery rejected the API key or project permissions.',
      });
    }
    if (statusCode === 429) {
      return new ConnectorError(
        senderyCapacityErrorGuard.safeParse(error.response.body).success
          ? ConnectorErrorCodes.UsageLimitExceeded
          : ConnectorErrorCodes.RateLimitExceeded
      );
    }
    return new ConnectorError(ConnectorErrorCodes.General, { statusCode });
  }

  if (error instanceof ParseError) {
    return new ConnectorError(ConnectorErrorCodes.InvalidResponse);
  }

  return new ConnectorError(ConnectorErrorCodes.General, 'Sendery request failed.');
};

const getTemplateData = (payload: SendMessagePayload) => {
  // Expose names without forwarding profiles or branding. Explicit template variables take precedence.
  const variables = {
    application_name: getValue(payload, 'application.name'),
    user_name: getValue(payload, 'user.name'),
    organization_name: getValue(payload, 'organization.name'),
    inviter_name: getValue(payload, 'inviter.name'),
    ...payload,
  };

  return Object.fromEntries(
    Object.entries(variables).filter(
      ([, value]) => value === null || ['string', 'number', 'boolean'].includes(typeof value)
    )
  );
};

const sendMessage =
  (getConfig: GetConnectorConfig): SendMessageFunction =>
  async ({ to, type, payload }, inputConfig) => {
    const config = inputConfig ?? (await getConfig(defaultMetadata.id));
    validateConfig(config, senderyEmailConfigGuard);

    const template = getConfigTemplateByType(type, config);

    // Invitations need a link template; a generic verification-code template cannot replace it.
    if (
      !template ||
      (type === TemplateType.OrganizationInvitation && template.usageType !== type)
    ) {
      throw new ConnectorError(ConnectorErrorCodes.TemplateNotFound);
    }

    const { locale } = payload;
    const useLocale =
      locale &&
      config.supportedLocales
        ?.split(',')
        .some((tag) => tag.trim().toLowerCase() === locale.toLowerCase());

    try {
      const response = await got.post(endpoint, {
        headers: {
          authorization: `Bearer ${config.apiKey}`,
          accept: 'application/json',
          'idempotency-key': randomUUID(),
        },
        json: {
          to,
          template: template.template,
          data: getTemplateData(payload),
          ...(useLocale && { locale }),
        },
        responseType: 'json',
        timeout: { request: defaultTimeout },
        retry: { limit: 0 },
        followRedirect: false,
      });
      const result = senderyEmailResponseGuard.safeParse(response.body);

      if (!result.success) {
        throw new ConnectorError(ConnectorErrorCodes.InvalidResponse);
      }

      return result.data;
    } catch (error: unknown) {
      throw toConnectorError(error);
    }
  };

const createSenderyEmailConnector: CreateConnector<EmailConnector> = async ({ getConfig }) => ({
  metadata: defaultMetadata,
  type: ConnectorType.Email,
  configGuard: senderyEmailConfigGuard,
  sendMessage: sendMessage(getConfig),
});

export default createSenderyEmailConnector;

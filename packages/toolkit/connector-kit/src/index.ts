import { trySafe } from '@silverhand/essentials';
import { type Json, type JsonObject } from '@withtyped/server';
import ky, { HTTPError } from 'ky';
import { z, type ZodType, type ZodTypeDef } from 'zod';

import {
  ConnectorError,
  ConnectorErrorCodes,
  ConnectorType,
  TemplateType,
  jsonGuard,
  jsonObjectGuard,
  tokenResponseGuard,
} from './types/index.js';

export * from './types/index.js';
export * from './smtp-mailbox.js';
export * from './template.js';

export function validateConfig<Output, Input = Output>(
  config: unknown,
  guard: ZodType<Output, ZodTypeDef, Input>
): asserts config is Output {
  const result = guard.safeParse(config);

  if (!result.success) {
    throw new ConnectorError(ConnectorErrorCodes.InvalidConfig, result.error);
  }
}

export const parseJson = (
  jsonString: string,
  errorCode: ConnectorErrorCodes = ConnectorErrorCodes.InvalidResponse,
  errorPayload?: unknown
): Json => {
  try {
    return jsonGuard.parse(JSON.parse(jsonString));
  } catch {
    throw new ConnectorError(errorCode, errorPayload ?? jsonString);
  }
};

export const parseJsonObject = (
  ...[jsonString, errorCode = ConnectorErrorCodes.InvalidResponse, errorPayload]: Parameters<
    typeof parseJson
  >
): JsonObject => {
  try {
    return jsonObjectGuard.parse(JSON.parse(jsonString));
  } catch {
    throw new ConnectorError(errorCode, errorPayload ?? jsonString);
  }
};

/**
 * The file paths for storing the mock sms/email connector records. You can use these file paths to
 * read the records for testing.
 */
export const mockConnectorFilePaths = Object.freeze({
  [ConnectorType.Sms]: '/tmp/logto/mock_sms_record.txt',
  [ConnectorType.Email]: '/tmp/logto/mock_email_record.txt',
});

const invalidGrantResponseGuard = z.object({ error: z.literal('invalid_grant') });

/** Checks whether an OAuth token endpoint rejected a grant with an HTTP 4xx JSON response. */
export const isInvalidGrantResponse = (status: number, body: string): boolean =>
  status >= 400 &&
  status < 500 &&
  invalidGrantResponseGuard.safeParse(trySafe((): unknown => JSON.parse(body))).success;

type ConnectorConfig = {
  clientId: string;
  clientSecret: string;
  tokenEndpoint: string;
};

/** Exchanges a refresh token at an OAuth/OIDC provider's token endpoint. */
export const getAccessTokenByRefreshToken = async (
  { clientId, clientSecret, tokenEndpoint }: ConnectorConfig,
  refreshToken: string
) => {
  const tokenRequestParameters = new URLSearchParams({
    grant_type: 'refresh_token',
    refresh_token: refreshToken,
  });

  const headers = {
    Authorization: `Basic ${Buffer.from(`${clientId}:${clientSecret}`, 'utf8').toString('base64')}`,
    'Content-Type': 'application/x-www-form-urlencoded',
  };

  try {
    const httpResponse = await ky
      .post(tokenEndpoint, {
        body: tokenRequestParameters.toString(),
        headers,
      })
      .json();

    const result = tokenResponseGuard.safeParse(httpResponse);

    if (!result.success) {
      throw new ConnectorError(ConnectorErrorCodes.InvalidResponse, result.error);
    }

    return result.data;
  } catch (error: unknown) {
    if (error instanceof HTTPError) {
      const body = await error.response.text();
      if (isInvalidGrantResponse(error.response.status, body)) {
        throw new ConnectorError(ConnectorErrorCodes.AuthorizationFailed);
      }

      throw new ConnectorError(ConnectorErrorCodes.General, body);
    }

    throw error;
  }
};

export function getConfigTemplateByType<Template extends { usageType: string }>(
  type: string,
  config: { templates?: Template[] }
): Template | undefined {
  const { templates } = config;

  if (!templates) {
    return;
  }

  return (
    templates.find((template) => template.usageType === type) ??
    templates.find((template) => template.usageType === TemplateType.Generic)
  );
}

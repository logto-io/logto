import type router from '@logto/cloud/routes';
import {
  ConnectorError,
  ConnectorErrorCodes,
  HostedMessagingError,
  HostedMessagingErrorReason,
} from '@logto/connector-kit';
import { trySafe } from '@silverhand/essentials';
import Client from '@withtyped/client';
import { z } from 'zod';

import { type CloudConnectionLibrary } from './cloud-connection.js';

const hostedMessagingErrorDetailsGuard = z.object({
  reason: z.string().nullish(),
  message: z.string().nullish(),
  errorDescription: z.string().nullish(),
  countryCode: z.string().nullish(),
});

const hostedMessagingErrorBodyGuard = hostedMessagingErrorDetailsGuard.extend({
  error: hostedMessagingErrorDetailsGuard.nullish(),
});

const hostedMessagingErrorReasonGuard = z.nativeEnum(HostedMessagingErrorReason);

type ResponseErrorLike = Error & {
  response: {
    status: number;
    json: () => Promise<unknown>;
    clone?: () => { json: () => Promise<unknown> };
  };
};

const isResponseErrorLike = (error: unknown): error is ResponseErrorLike =>
  error instanceof Error &&
  'response' in error &&
  typeof error.response === 'object' &&
  error.response !== null &&
  'status' in error.response &&
  typeof error.response.status === 'number' &&
  'json' in error.response &&
  typeof error.response.json === 'function';

const pickFirstString = (...values: unknown[]): string | undefined =>
  values.find((value): value is string => typeof value === 'string');

const parseHostedMessagingError = (body: unknown): HostedMessagingError | undefined => {
  const parsed = hostedMessagingErrorBodyGuard.safeParse(body);

  if (!parsed.success) {
    return;
  }

  const details = parsed.data.error ?? undefined;
  const reasonResult = hostedMessagingErrorReasonGuard.safeParse(
    details?.reason ?? parsed.data.reason
  );

  if (!reasonResult.success) {
    return;
  }

  return new HostedMessagingError({
    reason: reasonResult.data,
    countryCode: pickFirstString(details?.countryCode, parsed.data.countryCode),
    errorDescription: pickFirstString(
      details?.errorDescription,
      parsed.data.errorDescription,
      details?.message,
      parsed.data.message
    ),
  });
};

/**
 * Map a `@withtyped/client` `ResponseError` from Cloud's messaging gateways into a
 * {@link HostedMessagingError} (when a known {@link HostedMessagingErrorReason} is present at
 * top-level or under `@withtyped/server`'s `error` wrapper) or a generic
 * {@link ConnectorErrorCodes.UsageLimitExceeded} on plain 429 responses.
 */
export const mapHostedMessagingError = async (error: unknown): Promise<unknown> => {
  if (!isResponseErrorLike(error)) {
    return error;
  }

  const body: unknown = await trySafe(async () =>
    typeof error.response.clone === 'function'
      ? error.response.clone().json()
      : error.response.json()
  );
  const mapped = parseHostedMessagingError(body);

  if (mapped) {
    return mapped;
  }

  if (error.response.status === 429) {
    return new ConnectorError(ConnectorErrorCodes.UsageLimitExceeded);
  }

  return error;
};

/**
 * Create a `@withtyped/client` configured for Cloud's hosted messaging routes with bearer token
 * injection and gateway error mapping in `before.error`.
 */
export const createCloudMessagingClient = async (
  cloudConnection: Pick<CloudConnectionLibrary, 'getCloudConnectionData' | 'getAccessToken'>
): Promise<Client<typeof router>> => {
  const { endpoint } = await cloudConnection.getCloudConnectionData();

  return new Client<typeof router>({
    // TODO @sijie @darcy remove the 'api' appending in getCloudConnectionData()
    baseUrl: endpoint.replace('/api', ''),
    headers: async () => ({
      Authorization: `Bearer ${await cloudConnection.getAccessToken()}`,
    }),
    before: {
      error: mapHostedMessagingError,
    },
  });
};

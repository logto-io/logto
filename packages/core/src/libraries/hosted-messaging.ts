import {
  ConnectorError,
  ConnectorErrorCodes,
  HostedMessagingError,
  HostedMessagingErrorReason,
} from '@logto/connector-kit';
import { trySafe } from '@silverhand/essentials';
import { ResponseError } from '@withtyped/client';
import { z } from 'zod';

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
  if (!(error instanceof ResponseError)) {
    return error;
  }

  const body: unknown = await trySafe(async () => error.response.clone().json());
  const mapped = parseHostedMessagingError(body);

  if (mapped) {
    return mapped;
  }

  if (error.response.status === 429) {
    return new ConnectorError(ConnectorErrorCodes.UsageLimitExceeded);
  }

  return error;
};

import {
  ConnectorError,
  ConnectorErrorCodes,
  type HostedMessagingClient,
  HostedMessagingError,
  HostedMessagingErrorReason,
  type HostedMessagingUsage,
  TemplateType,
} from '@logto/connector-kit';
import { appendPath, conditional, trySafe } from '@silverhand/essentials';
import ky, { HTTPError } from 'ky';
import { z } from 'zod';

import { type CloudConnectionLibrary } from './cloud-connection.js';

const hostedMessagingErrorBodyGuard = z.object({
  reason: z.string().nullish(),
  message: z.string().nullish(),
  errorDescription: z.string().nullish(),
  countryCode: z.string().nullish(),
});

const hostedMessagingErrorReasonGuard = z.nativeEnum(HostedMessagingErrorReason);

const hostedMessagingEmailUsageGuard = z.object({
  count: z.number(),
  allowance: z.number().nullable().optional(),
  overageCount: z.number().optional(),
  overageCostMicroUsd: z.number().optional(),
  overageRateMicroUsd: z.number().optional(),
});

const hostedMessagingSmsUsageGuard = z.object({
  isEligible: z.boolean().optional(),
  allowedCountries: z.array(z.string()).optional(),
});

const hostedMessagingWalletSummaryGuard = z.object({
  paidBalanceMicroUsd: z.number(),
  smsDailySpendMicroUsd: z.number().optional(),
  smsDailySpendLimitMicroUsd: z.number().nullable().optional(),
  emailDailySpendMicroUsd: z.number().optional(),
  emailDailySpendLimitMicroUsd: z.number().nullable().optional(),
});

const hostedMessagingUsageGuard = z.object({
  email: hostedMessagingEmailUsageGuard.optional(),
  sms: hostedMessagingSmsUsageGuard.optional(),
  wallet: hostedMessagingWalletSummaryGuard.optional(),
}) satisfies z.ZodType<HostedMessagingUsage>;

const emailUsageResponseGuard = z.union([
  hostedMessagingEmailUsageGuard,
  hostedMessagingUsageGuard,
]);

const buildUrl = (endpoint: string, pathname: string): string =>
  appendPath(new URL(endpoint), pathname).toString();

const mapHostedMessagingError = async (error: unknown): Promise<unknown> => {
  if (!(error instanceof HTTPError)) {
    return error;
  }

  const body: unknown = await trySafe(async () =>
    typeof error.response.clone === 'function'
      ? error.response.clone().json()
      : error.response.json()
  );
  const parsed = hostedMessagingErrorBodyGuard.safeParse(body);

  if (parsed.success) {
    const { reason, message, errorDescription, countryCode } = parsed.data;
    const reasonResult = hostedMessagingErrorReasonGuard.safeParse(reason);

    if (reasonResult.success) {
      return new HostedMessagingError({
        reason: reasonResult.data,
        errorDescription: errorDescription ?? message ?? undefined,
        countryCode: countryCode ?? undefined,
      });
    }
  }

  if (error.response.status === 429) {
    return new ConnectorError(ConnectorErrorCodes.UsageLimitExceeded);
  }

  return error;
};

const withHostedMessagingError = async <T>(run: () => Promise<T>): Promise<T> => {
  try {
    return await run();
  } catch (error: unknown) {
    throw await mapHostedMessagingError(error);
  }
};

export const createCloudHostedMessagingClient = (
  cloudConnection: Pick<CloudConnectionLibrary, 'getCloudConnectionData' | 'getAccessToken'>
): HostedMessagingClient => {
  const getRequestContext = async () =>
    Promise.all([cloudConnection.getCloudConnectionData(), cloudConnection.getAccessToken()]);

  return {
    sendEmail: async ({ to, type, payload, ip }) =>
      withHostedMessagingError(async () => {
        const [{ endpoint }, accessToken] = await getRequestContext();

        await ky.post(buildUrl(endpoint, 'services/mails'), {
          headers: { Authorization: `Bearer ${accessToken}` },
          json: {
            data: {
              to,
              type,
              payload,
              // Forward the IP for invitations only, where it is the Management API caller's. For
              // other templates it is usually an end user's, which Logto Cloud does not need.
              ...conditional(type === TemplateType.OrganizationInvitation && ip && { ip }),
            },
          },
        });
      }),

    sendSms: async ({ to, type, payload }) =>
      withHostedMessagingError(async () => {
        const [{ endpoint }, accessToken] = await getRequestContext();

        await ky.post(buildUrl(endpoint, 'services/sms'), {
          headers: { Authorization: `Bearer ${accessToken}` },
          json: {
            data: {
              to,
              type,
              payload,
            },
          },
        });
      }),

    getUsage: async (options) =>
      withHostedMessagingError(async () => {
        const [{ endpoint }, accessToken] = await getRequestContext();

        if (options?.channel === 'sms') {
          const response = await ky
            .get(buildUrl(endpoint, 'services/sms/usage'), {
              headers: { Authorization: `Bearer ${accessToken}` },
            })
            .json();

          return hostedMessagingUsageGuard.parse(response);
        }

        const response = await ky
          .get(buildUrl(endpoint, 'services/mails/usage'), {
            headers: { Authorization: `Bearer ${accessToken}` },
            ...conditional(
              options?.startFrom && {
                searchParams: { from: options.startFrom.toISOString() },
              }
            ),
          })
          .json();

        const parsed = emailUsageResponseGuard.parse(response);

        return 'count' in parsed ? { email: parsed } : parsed;
      }),
  };
};

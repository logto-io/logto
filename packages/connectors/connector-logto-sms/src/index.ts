import { assert, conditional } from '@silverhand/essentials';

import type {
  CreateConnector,
  GetCloudServiceClient,
  GetConnectorConfig,
  SendMessageFunction,
  SendMessagePayload,
  SmsConnector,
  SmsServiceBranding,
  TemplateType,
} from '@logto/connector-kit';
import { ConnectorError, ConnectorErrorCodes, ConnectorType } from '@logto/connector-kit';
import type { BaseRoutes, PathGuard, RequestContext, Router } from '@withtyped/server';

import { defaultMetadata, smsEndpoint } from './constant.js';
import { logtoSmsConfigGuard } from './types.js';

// TODO(LOG-14890): import type router from '@logto/cloud/routes' once POST /api/services/sms is published.
type CloudSmsRouter = Router<
  RequestContext,
  RequestContext,
  BaseRoutes & {
    post: {
      '/api/services/sms': PathGuard<
        '/api/services/sms',
        unknown,
        {
          data: {
            to: string;
            type: TemplateType;
            payload: SendMessagePayload & SmsServiceBranding;
          };
        },
        undefined
      >;
    };
  },
  '/api'
>;

const sendMessage =
  (
    getConfig: GetConnectorConfig,
    getClient?: GetCloudServiceClient<CloudSmsRouter>
  ): SendMessageFunction =>
  async (data, inputConfig) => {
    const rawConfig = inputConfig ?? (await getConfig(defaultMetadata.id));
    const parsedConfig = logtoSmsConfigGuard.safeParse(rawConfig);

    if (!parsedConfig.success) {
      throw new ConnectorError(ConnectorErrorCodes.InvalidConfig, parsedConfig.error);
    }

    const { brandName } = parsedConfig.data;
    const { to, type, payload } = data;

    assert(getClient, new ConnectorError(ConnectorErrorCodes.NotImplemented));
    const client = await getClient();

    try {
      await client.post(`/api${smsEndpoint}`, {
        body: {
          data: {
            to,
            type,
            payload: {
              ...payload,
              ...conditional(brandName && { brandName }),
            },
          },
        },
      });
    } catch (error: unknown) {
      // Defensive fallback when a client does not map HTTP 429 in `before.error` (e.g. direct
      // `getClient()` injection). Mapped `HostedMessagingError` instances pass straight through.
      if (
        !(error instanceof ConnectorError) &&
        error instanceof Error &&
        'status' in error &&
        error.status === 429
      ) {
        throw new ConnectorError(ConnectorErrorCodes.UsageLimitExceeded);
      }

      throw error;
    }
  };

const createLogtoSmsConnector: CreateConnector<SmsConnector, CloudSmsRouter> = async ({
  getConfig,
  getCloudServiceClient: getClient,
}) => {
  return {
    metadata: defaultMetadata,
    type: ConnectorType.Sms,
    configGuard: logtoSmsConfigGuard,
    sendMessage: sendMessage(getConfig, getClient),
  };
};

export default createLogtoSmsConnector;

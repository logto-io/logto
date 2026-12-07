import { assert, conditional } from '@silverhand/essentials';

import type {
  CreateConnector,
  GetConnectorConfig,
  GetHostedMessagingClient,
  SendMessageFunction,
  SmsConnector,
} from '@logto/connector-kit';
import { ConnectorError, ConnectorErrorCodes, ConnectorType } from '@logto/connector-kit';

import { defaultMetadata } from './constant.js';
import { logtoSmsConfigGuard } from './types.js';

const sendMessage =
  (
    getConfig: GetConnectorConfig,
    getHostedMessagingClient?: GetHostedMessagingClient
  ): SendMessageFunction =>
  async (data, inputConfig) => {
    const rawConfig = inputConfig ?? (await getConfig(defaultMetadata.id));
    const parsedConfig = logtoSmsConfigGuard.safeParse(rawConfig);

    if (!parsedConfig.success) {
      throw new ConnectorError(ConnectorErrorCodes.InvalidConfig, parsedConfig.error);
    }

    const { brandName } = parsedConfig.data;
    const { to, type, payload, ip } = data;

    assert(getHostedMessagingClient, new ConnectorError(ConnectorErrorCodes.NotImplemented));
    const client = await getHostedMessagingClient();

    await client.sendSms({
      to,
      type,
      payload: {
        ...payload,
        ...conditional(brandName && { brandName }),
      },
      ip,
    });
  };

const createLogtoSmsConnector: CreateConnector<SmsConnector> = async ({
  getConfig,
  getHostedMessagingClient,
}) => {
  return {
    metadata: defaultMetadata,
    type: ConnectorType.Sms,
    configGuard: logtoSmsConfigGuard,
    sendMessage: sendMessage(getConfig, getHostedMessagingClient),
  };
};

export default createLogtoSmsConnector;

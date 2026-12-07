import { assert, conditional } from '@silverhand/essentials';

import type {
  CreateConnector,
  EmailConnector,
  GetConnectorConfig,
  GetHostedMessagingClient,
  GetUsageFunction,
  SendMessageFunction,
} from '@logto/connector-kit';
import {
  ConnectorType,
  validateConfig,
  ConnectorError,
  ConnectorErrorCodes,
} from '@logto/connector-kit';

import { defaultMetadata } from './constant.js';
import { logtoEmailConfigGuard } from './types.js';

const sendMessage =
  (
    getConfig: GetConnectorConfig,
    getHostedMessagingClient?: GetHostedMessagingClient
  ): SendMessageFunction =>
  async (data, inputConfig) => {
    const config = inputConfig ?? (await getConfig(defaultMetadata.id));
    validateConfig(config, logtoEmailConfigGuard);

    const { companyInformation, senderName, appLogo } = config;
    const { to, type, payload, ip } = data;

    assert(getHostedMessagingClient, new ConnectorError(ConnectorErrorCodes.NotImplemented));
    const client = await getHostedMessagingClient();

    await client.sendEmail({
      to,
      type,
      payload: {
        ...payload,
        ...conditional(senderName && { senderName }),
        ...conditional(companyInformation && { companyInformation }),
        ...conditional(appLogo && { appLogo }),
      },
      ip,
    });
  };

const getUsage =
  (
    getConfig: GetConnectorConfig,
    getHostedMessagingClient?: GetHostedMessagingClient
  ): GetUsageFunction =>
  async (startFrom?: Date) => {
    const config = await getConfig(defaultMetadata.id);
    validateConfig(config, logtoEmailConfigGuard);

    assert(getHostedMessagingClient, new ConnectorError(ConnectorErrorCodes.NotImplemented));
    const client = await getHostedMessagingClient();

    const usage = await client.getUsage({
      channel: 'email',
      ...conditional(startFrom && { startFrom }),
    });
    return usage.email?.count ?? 0;
  };

const createLogtoEmailConnector: CreateConnector<EmailConnector> = async ({
  getConfig,
  getHostedMessagingClient,
}) => {
  return {
    metadata: defaultMetadata,
    type: ConnectorType.Email,
    configGuard: logtoEmailConfigGuard,
    sendMessage: sendMessage(getConfig, getHostedMessagingClient),
    getUsage: getUsage(getConfig, getHostedMessagingClient),
  };
};

export default createLogtoEmailConnector;

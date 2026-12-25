import { assert } from '@silverhand/essentials';

import type {
  CreateConnector,
  ManagedSmsConnector,
  ManagedVerification,
  VerificationCodeCheckResult,
} from '@logto/connector-kit';
import {
  ConnectorError,
  ConnectorErrorCodes,
  ConnectorType,
  validateConfig,
} from '@logto/connector-kit';
import type { BaseRoutes, PathGuard, RequestContext, Router } from '@withtyped/server';

import {
  defaultMetadata,
  smsEndpoint,
  smsVerificationCheckEndpoint,
  verificationLimits,
} from './constant.js';
import { checkResponseGuard, logtoSmsConfigGuard, sendResponseGuard } from './types.js';

// TODO(LOG-14890): import type router from '@logto/cloud/routes' once these routes are published.
type CloudSmsRouter = Router<
  RequestContext,
  RequestContext,
  BaseRoutes & {
    post: {
      '/api/services/sms': PathGuard<
        '/api/services/sms',
        unknown,
        { data: Omit<Parameters<ManagedVerification['send']>[0], 'ip'> },
        { reference: string }
      >;
      '/api/services/sms/verifications/check': PathGuard<
        '/api/services/sms/verifications/check',
        unknown,
        Parameters<ManagedVerification['check']>[0],
        { result: VerificationCodeCheckResult }
      >;
    };
  },
  '/api'
>;

const createLogtoSmsConnector: CreateConnector<ManagedSmsConnector, CloudSmsRouter> = async ({
  getConfig,
  getCloudServiceClient,
}) => {
  const getClient = async () => {
    const config = await getConfig(defaultMetadata.id);
    validateConfig(config, logtoSmsConfigGuard);
    assert(getCloudServiceClient, new ConnectorError(ConnectorErrorCodes.NotImplemented));

    return getCloudServiceClient();
  };

  return {
    metadata: defaultMetadata,
    type: ConnectorType.Sms,
    configGuard: logtoSmsConfigGuard,
    managedVerification: {
      limits: verificationLimits,
      send: async ({ to, type, payload }) => {
        const client = await getClient();
        const response = await client.post(`/api${smsEndpoint}`, {
          body: { data: { to, type, payload } },
        });
        const result = sendResponseGuard.safeParse(response);
        if (!result.success) {
          throw new ConnectorError(ConnectorErrorCodes.InvalidResponse, result.error);
        }

        return result.data;
      },
      check: async ({ to, code, reference }) => {
        const client = await getClient();
        const response = await client.post(`/api${smsVerificationCheckEndpoint}`, {
          body: { to, code, reference },
        });
        const result = checkResponseGuard.safeParse(response);
        if (!result.success) {
          throw new ConnectorError(ConnectorErrorCodes.InvalidResponse, result.error);
        }

        return result.data.result;
      },
    },
  };
};

export default createLogtoSmsConnector;

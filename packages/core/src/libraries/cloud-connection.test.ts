import {
  HostedMessagingError,
  HostedMessagingErrorReason,
  TemplateType,
} from '@logto/connector-kit';
import { GlobalValues } from '@logto/shared';
import { createMockUtils } from '@logto/shared/esm';
import { HTTPError } from 'ky';
import nock from 'nock';

import { mockLogtoConfigsLibrary } from '#src/test-utils/mock-libraries.js';

import { type LogtoConfigLibrary } from './logto-config.js';

const { jest } = import.meta;
const { mockEsmWithActual } = createMockUtils(jest);

const adminEndpoint = 'http://mock.com';
const cloudEndpoint = 'https://cloud.logto.dev';
const mockAccessToken = 'mockAccessToken';
const getIsDevFeaturesEnabled = jest.fn(() => false);
await mockEsmWithActual('#src/env-set/index.js', () => ({
  EnvSet: {
    get values() {
      const values = new GlobalValues();

      return {
        ...values,
        isCloud: true,
        isDevFeaturesEnabled: getIsDevFeaturesEnabled(),
        adminUrlSet: {
          ...values.adminUrlSet,
          endpoint: new URL(adminEndpoint),
        },
        cloudUrlSet: {
          ...values.cloudUrlSet,
          endpoint: new URL(cloudEndpoint),
        },
      };
    },
  },
}));

const { createCloudConnectionLibrary } = await import('./cloud-connection.js');

const logtoConfigs: LogtoConfigLibrary = {
  ...mockLogtoConfigsLibrary,
  getCloudConnectionData: jest.fn().mockResolvedValue({
    appId: 'appId',
    appSecret: 'appSecret',
    resource: 'resource',
  }),
};

describe('getAccessToken()', () => {
  const { getAccessToken } = createCloudConnectionLibrary(logtoConfigs);

  beforeEach(() => {
    nock.cleanAll();
  });

  it('should get access token and cached', async () => {
    nock(adminEndpoint).post('/oidc/token').reply(200, {
      access_token: mockAccessToken,
      expires_in: 3600,
      token_type: 'Bearer',
    });
    const token = await getAccessToken();
    expect(token).toBe(mockAccessToken);

    nock(adminEndpoint).post('/oidc/token').reply(200, {
      access_token: 'anotherAccessToken',
      expires_in: 3600,
      token_type: 'Bearer',
    });
    const cachedToken = await getAccessToken();
    expect(cachedToken).toBe(mockAccessToken);
  });

  it('omits send:sms scope when isDevFeaturesEnabled is false', async () => {
    getIsDevFeaturesEnabled.mockReturnValue(false);
    const { getAccessToken: getFreshAccessToken } = createCloudConnectionLibrary(logtoConfigs);

    nock(adminEndpoint)
      .post(
        '/oidc/token',
        (body: Record<string, string>) =>
          typeof body.scope === 'string' && !body.scope.split(' ').includes('send:sms')
      )
      .reply(200, {
        access_token: mockAccessToken,
        expires_in: 3600,
        token_type: 'Bearer',
      });

    await expect(getFreshAccessToken()).resolves.toBe(mockAccessToken);
  });

  it('includes send:sms scope when isDevFeaturesEnabled is true', async () => {
    getIsDevFeaturesEnabled.mockReturnValue(true);
    const { getAccessToken: getFreshAccessToken } = createCloudConnectionLibrary(logtoConfigs);

    nock(adminEndpoint)
      .post(
        '/oidc/token',
        (body: Record<string, string>) =>
          typeof body.scope === 'string' && body.scope.split(' ').includes('send:sms')
      )
      .reply(200, {
        access_token: mockAccessToken,
        expires_in: 3600,
        token_type: 'Bearer',
      });

    await expect(getFreshAccessToken()).resolves.toBe(mockAccessToken);
    getIsDevFeaturesEnabled.mockReturnValue(false);
  });
});

describe('getMessagingClient()', () => {
  beforeEach(() => {
    nock.cleanAll();
    nock(adminEndpoint).post('/oidc/token').reply(200, {
      access_token: mockAccessToken,
      expires_in: 3600,
      token_type: 'Bearer',
    });
  });

  afterEach(() => {
    nock.cleanAll();
  });

  it('attaches bearer token and forwards requests to /api/services/mails', async () => {
    const { getMessagingClient } = createCloudConnectionLibrary(logtoConfigs);
    const client = await getMessagingClient();

    nock(cloudEndpoint, {
      reqheaders: { authorization: `Bearer ${mockAccessToken}` },
    })
      .post('/api/services/mails', {
        data: {
          to: 'user@example.com',
          type: TemplateType.SignIn,
          payload: { code: '123456', senderName: 'Logto' },
        },
      })
      .reply(204);

    await client.post('/api/services/mails', {
      body: {
        data: {
          to: 'user@example.com',
          type: TemplateType.SignIn,
          payload: { code: '123456', senderName: 'Logto' },
        },
      },
    });
  });

  it('maps 429 error responses via before.error hook', async () => {
    const { getMessagingClient } = createCloudConnectionLibrary(logtoConfigs);
    const client = await getMessagingClient();

    nock(cloudEndpoint)
      .post('/api/services/mails')
      .reply(429, {
        message: 'Wallet balance insufficient.',
        error: { reason: HostedMessagingErrorReason.InsufficientBalance },
      });

    await expect(
      client.post('/api/services/mails', {
        body: {
          data: {
            to: 'user@example.com',
            type: TemplateType.SignIn,
            payload: { code: '123456' },
          },
        },
      })
    ).rejects.toBeInstanceOf(HostedMessagingError);
  });

  it('preserves token endpoint 429 errors instead of mapping them to messaging usage limits', async () => {
    nock.cleanAll();
    nock(adminEndpoint).post('/oidc/token').reply(429, { message: 'Too many requests.' });

    const { getMessagingClient } = createCloudConnectionLibrary(logtoConfigs);
    const client = await getMessagingClient();

    await expect(
      client.post('/api/services/mails', {
        body: {
          data: {
            to: 'user@example.com',
            type: TemplateType.SignIn,
            payload: { code: '123456' },
          },
        },
      })
    ).rejects.toBeInstanceOf(HTTPError);
  });
});

describe('getWorkerAccessToken()', () => {
  const { getAccessToken, getWorkerAccessToken } = createCloudConnectionLibrary(logtoConfigs);
  const mockWorkerAccessToken = 'mockWorkerAccessToken';

  beforeEach(() => {
    // Drop interceptors the previous describe left unconsumed — nock matching is global FIFO.
    nock.cleanAll();
  });

  it('should mint the token for the worker resource and scope, cached separately', async () => {
    nock(adminEndpoint)
      .post(
        '/oidc/token',
        (body: Record<string, string>) =>
          body.resource === 'https://*.logto.workers.dev' &&
          body.scope === 'invoke:worker:script-run'
      )
      .reply(200, {
        access_token: mockWorkerAccessToken,
        expires_in: 3600,
        token_type: 'Bearer',
      });

    const token = await getWorkerAccessToken();
    expect(token).toBe(mockWorkerAccessToken);

    // The Cloud service token cache must not be shared — the audiences differ.
    nock(adminEndpoint)
      .post('/oidc/token', (body: Record<string, string>) => body.resource === 'resource')
      .reply(200, {
        access_token: mockAccessToken,
        expires_in: 3600,
        token_type: 'Bearer',
      });

    const cloudToken = await getAccessToken();
    expect(cloudToken).toBe(mockAccessToken);

    // Cached: no further request is mounted, so a miss would throw from nock.
    const cachedToken = await getWorkerAccessToken();
    expect(cachedToken).toBe(mockWorkerAccessToken);
  });

  it('should drop the cached token when invalidated', async () => {
    const { getWorkerAccessToken, invalidateWorkerAccessToken } =
      createCloudConnectionLibrary(logtoConfigs);

    nock(adminEndpoint).post('/oidc/token').reply(200, {
      access_token: mockWorkerAccessToken,
      expires_in: 3600,
      token_type: 'Bearer',
    });

    await expect(getWorkerAccessToken()).resolves.toBe(mockWorkerAccessToken);

    invalidateWorkerAccessToken();

    nock(adminEndpoint).post('/oidc/token').reply(200, {
      access_token: 'rotatedWorkerAccessToken',
      expires_in: 3600,
      token_type: 'Bearer',
    });

    await expect(getWorkerAccessToken()).resolves.toBe('rotatedWorkerAccessToken');
  });
});

import {
  ConnectorError,
  ConnectorErrorCodes,
  HostedMessagingError,
  HostedMessagingErrorReason,
  TemplateType,
} from '@logto/connector-kit';
import { ResponseError } from '@withtyped/client';
import nock from 'nock';

import { createCloudMessagingClient, mapHostedMessagingError } from './hosted-messaging.js';

const { jest } = import.meta;

const endpoint = 'https://cloud.logto.dev/api';
const accessToken = 'mock-access-token';

const cloudConnection = {
  getCloudConnectionData: jest.fn(async () => ({
    appId: 'app-id',
    appSecret: 'app-secret',
    resource: 'https://cloud.logto.dev/api',
    endpoint,
    tokenEndpoint: 'https://cloud.logto.dev/oidc/token',
  })),
  getAccessToken: jest.fn(async () => accessToken),
};

describe('mapHostedMessagingError()', () => {
  it('maps withtyped RequestError { message, error: { reason, countryCode } } body', async () => {
    const response = new Response(
      JSON.stringify({
        message: 'Region blocked.',
        error: {
          reason: HostedMessagingErrorReason.CountryNotAllowed,
          countryCode: 'GB',
        },
      }),
      { status: 400, headers: { 'content-type': 'application/json' } }
    );

    const mapped = await mapHostedMessagingError(new ResponseError(response));

    expect(mapped).toBeInstanceOf(HostedMessagingError);
    expect(mapped).toMatchObject({
      name: 'HostedMessagingError',
      code: ConnectorErrorCodes.UsageLimitExceeded,
      reason: HostedMessagingErrorReason.CountryNotAllowed,
      countryCode: 'GB',
      errorDescription: 'Region blocked.',
      data: undefined,
    });
  });

  it('maps top-level structured reason responses', async () => {
    const response = new Response(
      JSON.stringify({
        reason: HostedMessagingErrorReason.InsufficientBalance,
        errorDescription: 'Insufficient wallet balance.',
      }),
      { status: 429, headers: { 'content-type': 'application/json' } }
    );

    const mapped = await mapHostedMessagingError(new ResponseError(response));

    expect(mapped).toBeInstanceOf(HostedMessagingError);
    expect(mapped).toMatchObject({
      code: ConnectorErrorCodes.UsageLimitExceeded,
      reason: HostedMessagingErrorReason.InsufficientBalance,
      errorDescription: 'Insufficient wallet balance.',
    });
  });

  it('falls back to UsageLimitExceeded ConnectorError on plain 429 responses', async () => {
    const response = new Response(JSON.stringify({ message: 'Service usage limit reached.' }), {
      status: 429,
      headers: { 'content-type': 'application/json' },
    });

    const mapped = await mapHostedMessagingError(new ResponseError(response));

    expect(mapped).toMatchObject(new ConnectorError(ConnectorErrorCodes.UsageLimitExceeded));
  });

  it('returns other HTTP errors unchanged', async () => {
    const response = new Response(JSON.stringify({ message: 'Internal error' }), {
      status: 500,
      headers: { 'content-type': 'application/json' },
    });
    const original = new ResponseError(response);

    await expect(mapHostedMessagingError(original)).resolves.toBe(original);
  });
});

describe('createCloudMessagingClient()', () => {
  afterEach(() => {
    nock.cleanAll();
  });

  it('attaches bearer token and forwards requests to /api/services/mails', async () => {
    const client = await createCloudMessagingClient(cloudConnection);

    nock('https://cloud.logto.dev', {
      reqheaders: { authorization: `Bearer ${accessToken}` },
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
    const client = await createCloudMessagingClient(cloudConnection);

    nock('https://cloud.logto.dev')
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
});

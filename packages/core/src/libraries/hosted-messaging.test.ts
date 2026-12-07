import {
  ConnectorError,
  ConnectorErrorCodes,
  HostedMessagingError,
  HostedMessagingErrorReason,
  TemplateType,
} from '@logto/connector-kit';
import nock from 'nock';

import { createCloudHostedMessagingClient } from './hosted-messaging.js';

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

describe('createCloudHostedMessagingClient', () => {
  const client = createCloudHostedMessagingClient(cloudConnection);

  afterEach(() => {
    nock.cleanAll();
  });

  describe('sendEmail()', () => {
    it('posts to /services/mails and forwards ip only for organization invitations', async () => {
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

      await client.sendEmail({
        to: 'user@example.com',
        type: TemplateType.SignIn,
        payload: { code: '123456', senderName: 'Logto' },
        ip: '203.0.113.1',
      });

      nock('https://cloud.logto.dev', {
        reqheaders: { authorization: `Bearer ${accessToken}` },
      })
        .post('/api/services/mails', {
          data: {
            to: 'invitee@example.com',
            type: TemplateType.OrganizationInvitation,
            payload: { link: 'https://example.com/invite' },
            ip: '203.0.113.1',
          },
        })
        .reply(204);

      await client.sendEmail({
        to: 'invitee@example.com',
        type: TemplateType.OrganizationInvitation,
        payload: { link: 'https://example.com/invite' },
        ip: '203.0.113.1',
      });
    });
  });

  describe('sendSms()', () => {
    it('posts to /services/sms with data payload', async () => {
      nock('https://cloud.logto.dev', {
        reqheaders: { authorization: `Bearer ${accessToken}` },
      })
        .post('/api/services/sms', {
          data: {
            to: '+14155550100',
            type: TemplateType.SignIn,
            payload: { code: '123456', brandName: 'Acme' },
          },
        })
        .reply(204);

      await client.sendSms({
        to: '+14155550100',
        type: TemplateType.SignIn,
        payload: { code: '123456', brandName: 'Acme' },
        ip: '203.0.113.1',
      });
    });

    it('maps structured HostedMessagingErrorReason responses', async () => {
      nock('https://cloud.logto.dev').post('/api/services/sms').reply(400, {
        reason: HostedMessagingErrorReason.CountryNotAllowed,
        message: 'Country GB is not enabled.',
        countryCode: 'GB',
      });

      await expect(
        client.sendSms({
          to: '+447911123456',
          type: TemplateType.SignIn,
          payload: { code: '123456' },
        })
      ).rejects.toMatchObject({
        name: 'HostedMessagingError',
        code: ConnectorErrorCodes.InvalidRequestParameters,
        reason: HostedMessagingErrorReason.CountryNotAllowed,
        countryCode: 'GB',
        errorDescription: 'Country GB is not enabled.',
      });
    });

    it('maps insufficient balance reason to UsageLimitExceeded HostedMessagingError', async () => {
      nock('https://cloud.logto.dev').post('/api/services/sms').reply(429, {
        reason: HostedMessagingErrorReason.InsufficientBalance,
        errorDescription: 'Insufficient wallet balance.',
      });

      await expect(
        client.sendSms({
          to: '+14155550100',
          type: TemplateType.SignIn,
          payload: { code: '123456' },
        })
      ).rejects.toBeInstanceOf(HostedMessagingError);
    });

    it('falls back to UsageLimitExceeded ConnectorError on plain 429 responses', async () => {
      nock('https://cloud.logto.dev').post('/api/services/mails').reply(429, {
        message: 'Service usage limit reached.',
      });

      await expect(
        client.sendEmail({
          to: 'user@example.com',
          type: TemplateType.SignIn,
          payload: { code: '123456' },
        })
      ).rejects.toMatchObject(new ConnectorError(ConnectorErrorCodes.UsageLimitExceeded));
    });

    it('rethrows other HTTP errors', async () => {
      nock('https://cloud.logto.dev').post('/api/services/sms').reply(500, {
        message: 'Internal error',
      });

      await expect(
        client.sendSms({
          to: '+14155550100',
          type: TemplateType.SignIn,
          payload: { code: '123456' },
        })
      ).rejects.toMatchObject({ name: 'HTTPError' });
    });
  });

  describe('getUsage()', () => {
    it('fetches email usage with optional from query param', async () => {
      const startFrom = new Date('2026-12-01T00:00:00.000Z');
      nock('https://cloud.logto.dev', {
        reqheaders: { authorization: `Bearer ${accessToken}` },
      })
        .get('/api/services/mails/usage')
        .query({ from: startFrom.toISOString() })
        .reply(200, { count: 15 });

      await expect(client.getUsage({ channel: 'email', startFrom })).resolves.toEqual({
        email: { count: 15 },
      });
    });

    it('defaults to email channel when options are omitted', async () => {
      nock('https://cloud.logto.dev').get('/api/services/mails/usage').reply(200, { count: 7 });

      await expect(client.getUsage()).resolves.toEqual({
        email: { count: 7 },
      });
    });

    it('fetches sms usage from /services/sms/usage', async () => {
      const payload = {
        sms: { isEligible: true, allowedCountries: ['US', 'CA'] },
        wallet: { paidBalanceMicroUsd: 2_500_000, smsDailySpendMicroUsd: 10_000 },
      };

      nock('https://cloud.logto.dev', {
        reqheaders: { authorization: `Bearer ${accessToken}` },
      })
        .get('/api/services/sms/usage')
        .reply(200, payload);

      await expect(client.getUsage({ channel: 'sms' })).resolves.toEqual(payload);
    });
  });
});

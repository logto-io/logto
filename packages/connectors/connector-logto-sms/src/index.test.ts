import {
  ConnectorError,
  ConnectorErrorCodes,
  ConnectorType,
  HostedMessagingError,
  HostedMessagingErrorReason,
  ServiceConnector,
  TemplateType,
} from '@logto/connector-kit';

import createConnector from './index.js';
import { logtoSmsConfigGuard } from './types.js';

const getConfig = vi.fn().mockResolvedValue({});

describe('connector-logto-sms', () => {
  it('exposes expected zero-config metadata and type', async () => {
    const connector = await createConnector({ getConfig });
    expect(connector.type).toBe(ConnectorType.Sms);
    expect(connector.metadata.id).toBe(ServiceConnector.Sms);
    expect(connector.metadata.target).toBe(ServiceConnector.Sms);
    expect(connector.metadata.platform).toBeNull();
    expect(connector.metadata.name.en).toBe('Logto SMS service');
    expect(connector.metadata.formItems).toEqual([]);
  });

  describe('logtoSmsConfigGuard', () => {
    it('accepts an empty config object and rejects non-object values', () => {
      expect(logtoSmsConfigGuard.parse({})).toEqual({});
      expect(() => logtoSmsConfigGuard.parse('invalid')).toThrow();
    });
  });

  describe('sendMessage()', () => {
    it('throws NotImplemented when getCloudServiceClient is absent', async () => {
      const { sendMessage } = await createConnector({ getConfig });

      await expect(
        sendMessage({
          to: '+14155550100',
          type: TemplateType.SignIn,
          payload: { code: '123456' },
        })
      ).rejects.toMatchObject(new ConnectorError(ConnectorErrorCodes.NotImplemented));
    });

    it('throws InvalidConfig when config fails guard', async () => {
      const post = vi.fn();
      const { sendMessage } = await createConnector({
        getConfig,
        getCloudServiceClient: vi.fn().mockResolvedValue({ post }),
      });

      await expect(
        sendMessage(
          {
            to: '+14155550100',
            type: TemplateType.SignIn,
            payload: { code: '123456' },
          },
          'invalid-config'
        )
      ).rejects.toMatchObject({ code: ConnectorErrorCodes.InvalidConfig });
      expect(post).not.toHaveBeenCalled();
    });

    it('posts to /api/services/sms without ip', async () => {
      const post = vi.fn();
      const { sendMessage } = await createConnector({
        getConfig,
        getCloudServiceClient: vi.fn().mockResolvedValue({ post }),
      });

      await sendMessage({
        to: '+14155550100',
        type: TemplateType.SignIn,
        payload: { code: '123456', locale: 'en' },
        ip: '203.0.113.1',
      });

      expect(post).toHaveBeenCalledWith('/api/services/sms', {
        body: {
          data: {
            to: '+14155550100',
            type: TemplateType.SignIn,
            payload: { code: '123456', locale: 'en' },
          },
        },
      });
    });

    it('propagates HostedMessagingError and falls back on unmapped 429 errors', async () => {
      class HttpStatusError extends Error {
        constructor(
          message: string,
          public readonly status: number
        ) {
          super(message);
        }
      }

      const hostedError = new HostedMessagingError({
        reason: HostedMessagingErrorReason.CountryNotAllowed,
        countryCode: 'GB',
      });
      const post = vi
        .fn()
        .mockRejectedValueOnce(hostedError)
        .mockRejectedValueOnce(new HttpStatusError('Too Many Requests', 429));

      const { sendMessage } = await createConnector({
        getConfig,
        getCloudServiceClient: vi.fn().mockResolvedValue({ post }),
      });

      await expect(
        sendMessage({
          to: '+447911123456',
          type: TemplateType.SignIn,
          payload: { code: '123456' },
        })
      ).rejects.toBe(hostedError);

      await expect(
        sendMessage({
          to: '+14155550100',
          type: TemplateType.SignIn,
          payload: { code: '123456' },
        })
      ).rejects.toMatchObject(new ConnectorError(ConnectorErrorCodes.UsageLimitExceeded));
    });
  });

  describe('reportVerificationApproved()', () => {
    it('throws NotImplemented when getCloudServiceClient is absent', async () => {
      const { reportVerificationApproved } = await createConnector({ getConfig });

      await expect(reportVerificationApproved?.({ to: '+14155550100' })).rejects.toMatchObject(
        new ConnectorError(ConnectorErrorCodes.NotImplemented)
      );
    });

    it('posts to /api/services/sms/verifications/approve', async () => {
      const post = vi.fn();
      const { reportVerificationApproved } = await createConnector({
        getConfig,
        getCloudServiceClient: vi.fn().mockResolvedValue({ post }),
      });

      await reportVerificationApproved?.({ to: '+14155550100' });

      expect(post).toHaveBeenCalledWith('/api/services/sms/verifications/approve', {
        body: {
          to: '+14155550100',
        },
      });
    });
  });
});

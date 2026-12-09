import {
  ConnectorError,
  ConnectorErrorCodes,
  ConnectorType,
  HostedMessagingError,
  HostedMessagingErrorReason,
  maxSmsBrandNameLength,
  ServiceConnector,
  TemplateType,
} from '@logto/connector-kit';

import createConnector from './index.js';
import { logtoSmsConfigGuard } from './types.js';

const getConfig = vi.fn().mockResolvedValue({});

describe('connector-logto-sms', () => {
  it('exposes expected metadata and type', async () => {
    const connector = await createConnector({ getConfig });
    expect(connector.type).toBe(ConnectorType.Sms);
    expect(connector.metadata.id).toBe(ServiceConnector.Sms);
    expect(connector.metadata.target).toBe(ServiceConnector.Sms);
    expect(connector.metadata.platform).toBeNull();
    expect(connector.metadata.name.en).toBe('Logto SMS service');
    expect(connector.metadata.formItems).toEqual([
      {
        key: 'brandName',
        label: 'Brand Name',
        type: 'Text',
        required: false,
        placeholder: 'Your app or brand name',
      },
    ]);
  });

  describe('logtoSmsConfigGuard', () => {
    it('reuses connector-kit smsServiceBrandingGuard rules', () => {
      expect(logtoSmsConfigGuard.parse({})).toEqual({ brandName: undefined });
      expect(logtoSmsConfigGuard.parse({ brandName: '  Acme  ' })).toEqual({ brandName: 'Acme' });
      expect(() =>
        logtoSmsConfigGuard.parse({ brandName: 'A'.repeat(maxSmsBrandNameLength + 1) })
      ).toThrow();
      expect(() => logtoSmsConfigGuard.parse({ brandName: 'Call +18005550199' })).toThrow();
      expect(() => logtoSmsConfigGuard.parse({ brandName: 'Acme\u200BApp' })).toThrow();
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
          { brandName: 'https://evil.com' }
        )
      ).rejects.toMatchObject({ code: ConnectorErrorCodes.InvalidConfig });
      expect(post).not.toHaveBeenCalled();
    });

    it('posts to /api/services/sms with normalized brandName and without ip', async () => {
      const post = vi.fn();
      const { sendMessage } = await createConnector({
        getConfig: vi.fn().mockResolvedValue({ brandName: '  Logto  ' }),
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
            payload: { code: '123456', locale: 'en', brandName: 'Logto' },
          },
        },
      });
    });

    it('omits brandName when configured as empty or whitespace', async () => {
      const post = vi.fn();
      const { sendMessage } = await createConnector({
        getConfig,
        getCloudServiceClient: vi.fn().mockResolvedValue({ post }),
      });

      await sendMessage(
        {
          to: '+14155550100',
          type: TemplateType.Register,
          payload: { code: '654321' },
        },
        { brandName: '   ' }
      );

      expect(post).toHaveBeenCalledWith('/api/services/sms', {
        body: {
          data: {
            to: '+14155550100',
            type: TemplateType.Register,
            payload: { code: '654321' },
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
});

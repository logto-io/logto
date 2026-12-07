import {
  ConnectorError,
  ConnectorErrorCodes,
  ConnectorType,
  ServiceConnector,
  TemplateType,
} from '@logto/connector-kit';

import createConnector from './index.js';
import { logtoSmsConfigGuard, maxBrandNameLength } from './types.js';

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
    it('accepts empty config and trims or drops whitespace-only brandName', () => {
      expect(logtoSmsConfigGuard.parse({})).toEqual({ brandName: undefined });
      expect(logtoSmsConfigGuard.parse({ brandName: '' })).toEqual({ brandName: undefined });
      expect(logtoSmsConfigGuard.parse({ brandName: '   ' })).toEqual({ brandName: undefined });
      expect(logtoSmsConfigGuard.parse({ brandName: '  Acme  ' })).toEqual({ brandName: 'Acme' });
    });

    it('enforces UTF-16 code-unit length budget for ASCII and CJK/UCS-2 brand names', () => {
      const asciiExact = 'A'.repeat(maxBrandNameLength);
      const asciiOver = 'A'.repeat(maxBrandNameLength + 1);
      const cjkExact = '测'.repeat(maxBrandNameLength);
      const cjkOver = '测'.repeat(maxBrandNameLength + 1);

      expect(logtoSmsConfigGuard.parse({ brandName: asciiExact })).toEqual({
        brandName: asciiExact,
      });
      expect(logtoSmsConfigGuard.parse({ brandName: cjkExact })).toEqual({
        brandName: cjkExact,
      });
      expect(() => logtoSmsConfigGuard.parse({ brandName: asciiOver })).toThrow();
      expect(() => logtoSmsConfigGuard.parse({ brandName: cjkOver })).toThrow();
    });

    it('rejects URLs and control or newline characters', () => {
      for (const brandName of [
        'https://example.com',
        'example.com',
        'Acme\nCorp',
        'Acme\r\nCorp',
        'Acme\tCorp',
        'Acme\u0000Corp',
        'Acme\u2028Corp',
      ]) {
        expect(() => logtoSmsConfigGuard.parse({ brandName })).toThrow();
      }
    });
  });

  describe('sendMessage()', () => {
    it('throws NotImplemented when getHostedMessagingClient is absent', async () => {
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
      const sendSms = vi.fn();
      const { sendMessage } = await createConnector({
        getConfig,
        getHostedMessagingClient: vi.fn().mockResolvedValue({ sendSms }),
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
      expect(sendSms).not.toHaveBeenCalled();
    });

    it('calls client.sendSms with normalized brandName and payload', async () => {
      const sendSms = vi.fn();
      const { sendMessage } = await createConnector({
        getConfig: vi.fn().mockResolvedValue({ brandName: '  Logto  ' }),
        getHostedMessagingClient: vi.fn().mockResolvedValue({ sendSms }),
      });

      await sendMessage({
        to: '+14155550100',
        type: TemplateType.SignIn,
        payload: { code: '123456', locale: 'en' },
        ip: '203.0.113.1',
      });

      expect(sendSms).toHaveBeenCalledWith({
        to: '+14155550100',
        type: TemplateType.SignIn,
        payload: { code: '123456', locale: 'en', brandName: 'Logto' },
        ip: '203.0.113.1',
      });
    });

    it('omits brandName when configured as empty or whitespace', async () => {
      const sendSms = vi.fn();
      const { sendMessage } = await createConnector({
        getConfig,
        getHostedMessagingClient: vi.fn().mockResolvedValue({ sendSms }),
      });

      await sendMessage(
        {
          to: '+14155550100',
          type: TemplateType.Register,
          payload: { code: '654321' },
        },
        { brandName: '   ' }
      );

      expect(sendSms).toHaveBeenCalledWith({
        to: '+14155550100',
        type: TemplateType.Register,
        payload: { code: '654321' },
        ip: undefined,
      });
    });
  });
});

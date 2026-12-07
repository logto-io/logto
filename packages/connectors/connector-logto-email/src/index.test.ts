import {
  ConnectorError,
  ConnectorErrorCodes,
  HostedMessagingError,
  HostedMessagingErrorReason,
  TemplateType,
} from '@logto/connector-kit';

import createConnector from './index.js';

const getConfig = vi.fn().mockResolvedValue({});

describe('connector-logto-email', () => {
  describe('sendMessage()', () => {
    it('should throw NotImplemented when getHostedMessagingClient is absent', async () => {
      const { sendMessage } = await createConnector({ getConfig });

      await expect(
        sendMessage({
          to: 'wangsijie94@gmail.com',
          type: TemplateType.SignIn,
          payload: { code: '1234' },
        })
      ).rejects.toMatchObject(new ConnectorError(ConnectorErrorCodes.NotImplemented));
    });

    it('should call client.sendEmail with branding fields and ip', async () => {
      const sendEmail = vi.fn();
      const { sendMessage } = await createConnector({
        getConfig: vi.fn().mockResolvedValue({
          senderName: 'Logto',
          companyInformation: 'Silverhand Inc.',
          appLogo: 'https://example.com/logo.png',
        }),
        getHostedMessagingClient: vi.fn().mockResolvedValue({ sendEmail }),
      });

      await sendMessage({
        to: 'foo@logto.io',
        type: TemplateType.OrganizationInvitation,
        payload: { code: '1234' },
        ip: '203.0.113.1',
      });

      expect(sendEmail).toHaveBeenCalledWith({
        to: 'foo@logto.io',
        type: TemplateType.OrganizationInvitation,
        payload: {
          code: '1234',
          senderName: 'Logto',
          companyInformation: 'Silverhand Inc.',
          appLogo: 'https://example.com/logo.png',
        },
        ip: '203.0.113.1',
      });
    });

    it('should omit absent branding fields', async () => {
      const sendEmail = vi.fn();
      const { sendMessage } = await createConnector({
        getConfig,
        getHostedMessagingClient: vi.fn().mockResolvedValue({ sendEmail }),
      });

      await sendMessage({
        to: 'wangsijie94@gmail.com',
        type: TemplateType.SignIn,
        payload: { code: '1234' },
      });

      expect(sendEmail).toHaveBeenCalledWith({
        to: 'wangsijie94@gmail.com',
        type: TemplateType.SignIn,
        payload: { code: '1234' },
        ip: undefined,
      });
    });

    it('should propagate HostedMessagingError from client.sendEmail', async () => {
      const { sendMessage } = await createConnector({
        getConfig,
        getHostedMessagingClient: vi.fn().mockResolvedValue({
          sendEmail: vi.fn().mockRejectedValue(
            new HostedMessagingError({
              reason: HostedMessagingErrorReason.DailyCapExceeded,
              errorDescription: 'Service usage limit reached.',
            })
          ),
        }),
      });

      await expect(
        sendMessage({
          to: 'wangsijie94@gmail.com',
          type: TemplateType.SignIn,
          payload: { code: '1234' },
        })
      ).rejects.toMatchObject({ code: ConnectorErrorCodes.UsageLimitExceeded });
    });
  });

  describe('getUsage()', () => {
    it('should throw NotImplemented when getHostedMessagingClient is absent', async () => {
      const connector = await createConnector({ getConfig });
      expect(connector.getUsage).toBeDefined();

      await expect(connector.getUsage!(new Date())).rejects.toMatchObject(
        new ConnectorError(ConnectorErrorCodes.NotImplemented)
      );
    });

    it('should call client.getUsage with channel email and return count', async () => {
      const date = new Date();
      const getUsage = vi.fn().mockResolvedValue({ email: { count: 42 } });
      const connector = await createConnector({
        getConfig,
        getHostedMessagingClient: vi.fn().mockResolvedValue({ getUsage }),
      });

      expect(await connector.getUsage!(date)).toEqual(42);
      expect(getUsage).toHaveBeenCalledWith({ channel: 'email', startFrom: date });
    });

    it('should omit startFrom when undefined and fallback to 0 when email usage is absent', async () => {
      const getUsage = vi.fn().mockResolvedValue({});
      const connector = await createConnector({
        getConfig,
        getHostedMessagingClient: vi.fn().mockResolvedValue({ getUsage }),
      });

      expect(await connector.getUsage!()).toEqual(0);
      expect(getUsage).toHaveBeenCalledWith({ channel: 'email' });
    });
  });
});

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

const createManagedVerification = async (post = vi.fn(), config: unknown = {}) => {
  const { managedVerification } = await createConnector({
    getConfig: vi.fn().mockResolvedValue(config),
    getCloudServiceClient: vi.fn().mockResolvedValue({ post }),
  });

  return managedVerification;
};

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

  describe('managedVerification', () => {
    const sendData = {
      to: '+14155550100',
      type: TemplateType.SignIn,
      payload: { locale: 'en' },
      ip: '203.0.113.1',
    };
    const checkData = { to: '+14155550100', code: '123456', reference: 'log_id' };

    it('stops one check before the limit of Twilio Verify', async () => {
      const { limits } = await createManagedVerification();

      expect(limits).toEqual({ expirationDuration: 600, maxRetryAttempts: 4 });
    });

    it('throws NotImplemented when getCloudServiceClient is absent', async () => {
      const {
        managedVerification: { send, check },
      } = await createConnector({ getConfig });
      const error = new ConnectorError(ConnectorErrorCodes.NotImplemented);

      await expect(send(sendData)).rejects.toMatchObject(error);
      await expect(check(checkData)).rejects.toMatchObject(error);
    });

    it('throws InvalidConfig when config fails guard', async () => {
      const post = vi.fn();
      const { send, check } = await createManagedVerification(post, 'invalid-config');

      await expect(send(sendData)).rejects.toMatchObject({
        code: ConnectorErrorCodes.InvalidConfig,
      });
      await expect(check(checkData)).rejects.toMatchObject({
        code: ConnectorErrorCodes.InvalidConfig,
      });
      expect(post).not.toHaveBeenCalled();
    });

    it('sends without ip and returns the reference', async () => {
      const post = vi.fn().mockResolvedValue({ reference: 'log_id' });
      const { send } = await createManagedVerification(post);

      await expect(send(sendData)).resolves.toEqual({ reference: 'log_id' });
      expect(post).toHaveBeenCalledWith('/api/services/sms', {
        body: {
          data: { to: '+14155550100', type: TemplateType.SignIn, payload: { locale: 'en' } },
        },
      });
    });

    it.each(['approved', 'incorrect', 'expired', 'attempts_exceeded'])(
      'returns %s from a check',
      async (result) => {
        const post = vi.fn().mockResolvedValue({ result });
        const { check } = await createManagedVerification(post);

        await expect(check(checkData)).resolves.toBe(result);
        expect(post).toHaveBeenCalledWith('/api/services/sms/verifications/check', {
          body: checkData,
        });
      }
    );

    it.each([
      new HostedMessagingError({ reason: HostedMessagingErrorReason.SendRejected }),
      new Error('Response error 502: Bad Gateway'),
    ])('propagates "$message" unchanged', async (error) => {
      const { send, check } = await createManagedVerification(vi.fn().mockRejectedValue(error));

      await expect(send(sendData)).rejects.toBe(error);
      await expect(check(checkData)).rejects.toBe(error);
    });

    it.each([undefined, { reference: '' }, { reference: 'x'.repeat(129) }])(
      'rejects an unusable send response: %j',
      async (response) => {
        const { send } = await createManagedVerification(vi.fn().mockResolvedValue(response));

        await expect(send(sendData)).rejects.toMatchObject({
          code: ConnectorErrorCodes.InvalidResponse,
          data: { issues: [{ path: response === undefined ? [] : ['reference'] }] },
        });
      }
    );

    it('throws InvalidResponse for an unknown check result', async () => {
      const { check } = await createManagedVerification(
        vi.fn().mockResolvedValue({ result: 'pending' })
      );

      await expect(check(checkData)).rejects.toMatchObject({
        code: ConnectorErrorCodes.InvalidResponse,
        data: { issues: [{ path: ['result'] }] },
      });
    });
  });
});

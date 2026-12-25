import type { ConnectorFactory } from '@logto/cli/lib/connector/index.js';
import type router from '@logto/cloud/routes';
import {
  HostedMessagingError,
  HostedMessagingErrorReason,
  ServiceConnector,
  TemplateType,
} from '@logto/connector-kit';
import type { EmailConnector, ManagedSmsConnector, SmsConnector } from '@logto/connector-kit';
import { ConnectorType } from '@logto/schemas';
import { pickDefault, createMockUtils } from '@logto/shared/esm';

import { mockMetadata, mockConnectorFactory } from '#src/__mocks__/index.js';
import { EnvSet } from '#src/env-set/index.js';
import RequestError from '#src/errors/RequestError/index.js';
import koaErrorHandler from '#src/middleware/koa-error-handler.js';
import koaI18next from '#src/middleware/koa-i18next.js';
import { MockTenant } from '#src/test-utils/tenant.js';
import assertThat from '#src/utils/assert-that.js';
import type { LogtoConnector } from '#src/utils/connectors/types.js';
import { createRequester } from '#src/utils/test-utils.js';

const { jest } = import.meta;
const { mockEsmWithActual } = createMockUtils(jest);

// eslint-disable-next-line @typescript-eslint/ban-types
const getLogtoConnectors = jest.fn<Promise<LogtoConnector[]>, []>();

const { loadConnectorFactories } = await mockEsmWithActual(
  '#src/utils/connectors/index.js',
  () => ({
    loadConnectorFactories: jest.fn(),
  })
);

const { buildRawConnector } = await mockEsmWithActual('@logto/cli/lib/connector/index.js', () => ({
  buildRawConnector: jest.fn(),
}));

const tenantContext = new MockTenant(
  undefined,
  {},
  {
    getLogtoConnectors,
    getLogtoConnectorById: async (connectorId: string) => {
      const connectors = await getLogtoConnectors();
      const connector = connectors.find(({ dbEntry }) => dbEntry.id === connectorId);
      assertThat(
        connector,
        new RequestError({
          code: 'entity.not_found',
          connectorId,
          status: 404,
        })
      );

      return connector;
    },
  },
  {}
);

const connectorConfigTestingRoutes = await pickDefault(import('./config-testing.js'));

describe('connector services route', () => {
  const connectorRequest = createRequester({
    authedRoutes: connectorConfigTestingRoutes,
    middlewares: [koaI18next(), koaErrorHandler()],
    tenantContext,
  });

  describe('POST /connectors/:factoryId/test', () => {
    afterEach(() => {
      jest.clearAllMocks();
    });

    it('should get SMS connector and send test message', async () => {
      const sendMessage = jest.fn();
      const mockedSmsConnectorFactory: ConnectorFactory<typeof router, SmsConnector> = {
        ...mockConnectorFactory,
        metadata: mockMetadata,
        type: ConnectorType.Sms,
        createConnector: jest.fn(),
      };
      loadConnectorFactories.mockResolvedValueOnce([mockedSmsConnectorFactory]);
      buildRawConnector.mockResolvedValueOnce({ rawConnector: { sendMessage } });
      const response = await connectorRequest
        .post('/connectors/id/test')
        .send({ phone: '12345678901', config: { test: 123 } });
      expect(sendMessage).toHaveBeenCalledTimes(1);
      expect(sendMessage).toHaveBeenCalledWith(
        {
          to: '12345678901',
          type: TemplateType.Generic,
          payload: {
            code: '000000',
          },
          ip: '127.0.0.1',
        },
        { test: 123 }
      );
      expect(response).toHaveProperty('statusCode', 204);
      expect(buildRawConnector.mock.calls[0]?.[2]).toBeUndefined();
    });

    it('should get email connector and send test message', async () => {
      const sendMessage = jest.fn();
      const mockedEmailConnectorFactory: ConnectorFactory<typeof router, EmailConnector> = {
        ...mockConnectorFactory,
        metadata: mockMetadata,
        type: ConnectorType.Email,
        createConnector: jest.fn(),
      };
      loadConnectorFactories.mockResolvedValueOnce([mockedEmailConnectorFactory]);
      buildRawConnector.mockResolvedValueOnce({ rawConnector: { sendMessage } });
      const response = await connectorRequest
        .post('/connectors/id/test')
        .send({ email: 'test@email.com', config: { test: 123 } });
      expect(sendMessage).toHaveBeenCalledTimes(1);
      expect(sendMessage).toHaveBeenCalledWith(
        {
          to: 'test@email.com',
          type: TemplateType.Generic,
          payload: {
            code: '000000',
          },
          ip: '127.0.0.1',
        },
        { test: 123 }
      );
      expect(response).toHaveProperty('statusCode', 204);
      expect(buildRawConnector.mock.calls[0]?.[2]).toBeUndefined();
    });

    it('injects messaging client for built-in service SMS connector', async () => {
      const sendMessage = jest.fn();
      const mockedServiceSmsFactory: ConnectorFactory<typeof router, SmsConnector> = {
        ...mockConnectorFactory,
        metadata: { ...mockMetadata, id: ServiceConnector.Sms },
        type: ConnectorType.Sms,
        createConnector: jest.fn(),
      };
      loadConnectorFactories.mockResolvedValueOnce([mockedServiceSmsFactory]);
      buildRawConnector.mockResolvedValueOnce({ rawConnector: { sendMessage } });

      const response = await connectorRequest
        .post(`/connectors/${ServiceConnector.Sms}/test`)
        .send({ phone: '12345678901', config: {} });

      expect(response).toHaveProperty('statusCode', 204);
      expect(typeof buildRawConnector.mock.calls[0]?.[2]).toBe('function');
    });

    it('injects messaging client for built-in service email connector', async () => {
      const sendMessage = jest.fn();
      const mockedServiceEmailFactory: ConnectorFactory<typeof router, EmailConnector> = {
        ...mockConnectorFactory,
        metadata: { ...mockMetadata, id: ServiceConnector.Email },
        type: ConnectorType.Email,
        createConnector: jest.fn(),
      };
      loadConnectorFactories.mockResolvedValueOnce([mockedServiceEmailFactory]);
      buildRawConnector.mockResolvedValueOnce({ rawConnector: { sendMessage } });

      const response = await connectorRequest
        .post(`/connectors/${ServiceConnector.Email}/test`)
        .send({ email: 'test@email.com', config: {} });

      expect(response).toHaveProperty('statusCode', 204);
      expect(typeof buildRawConnector.mock.calls[0]?.[2]).toBe('function');
    });

    it('surfaces HostedMessagingError reason and countryCode on test failure', async () => {
      const sendMessage = jest.fn().mockRejectedValueOnce(
        new HostedMessagingError({
          reason: HostedMessagingErrorReason.CountryNotAllowed,
          countryCode: 'GB',
        })
      );
      const mockedServiceSmsFactory: ConnectorFactory<typeof router, SmsConnector> = {
        ...mockConnectorFactory,
        metadata: { ...mockMetadata, id: ServiceConnector.Sms },
        type: ConnectorType.Sms,
        createConnector: jest.fn(),
      };
      loadConnectorFactories.mockResolvedValueOnce([mockedServiceSmsFactory]);
      buildRawConnector.mockResolvedValueOnce({ rawConnector: { sendMessage } });

      const response = await connectorRequest
        .post(`/connectors/${ServiceConnector.Sms}/test`)
        .send({ phone: '447911123456', config: {} });

      expect(response).toHaveProperty('statusCode', 429);
      expect(response.body).toMatchObject({
        code: 'connector.usage_limit_exceeded',
        data: {
          reason: HostedMessagingErrorReason.CountryNotAllowed,
          countryCode: 'GB',
        },
      });
    });

    describe('managed SMS connector', () => {
      const { isDevFeaturesEnabled } = EnvSet.values;
      const send = jest.fn();
      const testManagedConnector = async () => {
        const mockedSmsConnectorFactory: ConnectorFactory<typeof router, ManagedSmsConnector> = {
          ...mockConnectorFactory,
          metadata: mockMetadata,
          type: ConnectorType.Sms,
          createConnector: jest.fn(),
        };
        loadConnectorFactories.mockResolvedValueOnce([mockedSmsConnectorFactory]);
        buildRawConnector.mockImplementationOnce(
          async (_factory: unknown, getConfig: (id: string) => Promise<unknown>) => ({
            rawConnector: {
              managedVerification: {
                send: async (data: unknown) => send(data, await getConfig('id')),
              },
            },
          })
        );

        return connectorRequest
          .post('/connectors/id/test')
          .send({ phone: '12345678901', config: { unsaved: true }, locale: 'fr' });
      };

      afterEach(() => {
        Reflect.set(EnvSet.values, 'isDevFeaturesEnabled', isDevFeaturesEnabled);
      });

      it('sends without a code and lets the connector read the unsaved config', async () => {
        Reflect.set(EnvSet.values, 'isDevFeaturesEnabled', true);

        await expect(testManagedConnector()).resolves.toHaveProperty('statusCode', 204);
        expect(send).toHaveBeenCalledWith(
          {
            to: '12345678901',
            type: TemplateType.Generic,
            payload: { locale: 'fr' },
            ip: '127.0.0.1',
          },
          { unsaved: true }
        );
      });

      it('does not send when dev features are disabled', async () => {
        Reflect.set(EnvSet.values, 'isDevFeaturesEnabled', false);

        await testManagedConnector();
        expect(send).not.toHaveBeenCalled();
      });
    });

    it('should throw when neither phone nor email is provided', async () => {
      const response = await connectorRequest.post('/connectors/id/test').send({});
      expect(response).toHaveProperty('statusCode', 400);
    });

    it('should throw when sms connector is not found', async () => {
      getLogtoConnectors.mockResolvedValueOnce([]);
      const response = await connectorRequest
        .post('/connectors/id/test')
        .send({ phone: '12345678901' });
      expect(response).toHaveProperty('statusCode', 400);
    });

    it('should throw when email connector is not found', async () => {
      getLogtoConnectors.mockResolvedValueOnce([]);
      const response = await connectorRequest
        .post('/connectors/id/test')
        .send({ email: 'test@email.com' });
      expect(response).toHaveProperty('statusCode', 400);
    });
  });
});

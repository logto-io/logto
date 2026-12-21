import { validateConfig } from '@logto/connector-kit';
import { ConnectorType } from '@logto/schemas';
import { pickDefault } from '@logto/shared/esm';
import { array, object, string } from 'zod';

import {
  mockMetadata,
  mockConnector,
  mockLogtoConnectorList,
  mockLogtoConnector,
} from '#src/__mocks__/index.js';
import RequestError from '#src/errors/RequestError/index.js';
import koaConnectorErrorHandler from '#src/middleware/koa-connector-error-handler.js';
import type Queries from '#src/tenants/Queries.js';
import { MockTenant } from '#src/test-utils/tenant.js';
import assertThat from '#src/utils/assert-that.js';
import type { LogtoConnector } from '#src/utils/connectors/types.js';
import { createRequester } from '#src/utils/test-utils.js';

const { jest } = import.meta;

const removeUnavailableSocialConnectorTargets = jest.fn();

const getLogtoConnectors: jest.MockedFunction<() => Promise<LogtoConnector[]>> = jest.fn();
const getLogtoConnectorById: jest.MockedFunction<(connectorId: string) => Promise<LogtoConnector>> =
  jest.fn(async (connectorId: string) => {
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

    return {
      ...connector,
      sendMessage: sendMessagePlaceHolder,
    };
  });

const sendMessagePlaceHolder = jest.fn();

const connectorQueries = {
  findConnectorById: jest.fn(),
  deleteConnectorById: jest.fn(),
  updateConnector: jest.fn(),
} satisfies Partial<Queries['connectors']>;
const { updateConnector } = connectorQueries;
const deleteTokenSetSecretsBySocialConnectorId = jest.fn();

const tenantContext = new MockTenant(
  undefined,
  { connectors: connectorQueries, secrets: { deleteTokenSetSecretsBySocialConnectorId } },
  {
    getLogtoConnectors,
    getLogtoConnectorById,
  },
  {
    signInExperiences: { removeUnavailableSocialConnectorTargets },
  }
);

const connectorDataRoutes = await pickDefault(import('./index.js'));

describe('connector data routes', () => {
  const connectorRequest = createRequester({
    authedRoutes: connectorDataRoutes,
    tenantContext,
    middlewares: [koaConnectorErrorHandler()],
  });

  describe('PATCH /connectors/:id', () => {
    afterEach(() => {
      jest.clearAllMocks();
    });

    it.each([true, false])('sets skipMfa to %s on a social connector', async (skipMfa) => {
      const social = {
        ...mockLogtoConnector,
        metadata: mockMetadata,
        type: ConnectorType.Social as const,
      };
      getLogtoConnectors
        .mockResolvedValueOnce([{ ...social, dbEntry: { ...mockConnector, skipMfa: !skipMfa } }])
        .mockResolvedValueOnce([{ ...social, dbEntry: { ...mockConnector, skipMfa } }]);

      const response = await connectorRequest.patch('/connectors/id').send({ skipMfa });
      expect(response.statusCode).toBe(200);
      expect(updateConnector.mock.calls[0]).toMatchObject([{ set: { skipMfa } }]);
      expect(response.body).toHaveProperty('skipMfa', skipMfa);
    });

    it.each([true, false])('rejects skipMfa=%s for SMS connectors', async (skipMfa) => {
      getLogtoConnectors.mockResolvedValueOnce(mockLogtoConnectorList);
      const response = await connectorRequest.patch('/connectors/id1').send({ skipMfa });
      expect(response.statusCode).toBe(422);
      expect(updateConnector).not.toHaveBeenCalled();
    });

    it('throws when connector can not be found by given connectorId (locally)', async () => {
      getLogtoConnectors.mockResolvedValueOnce(mockLogtoConnectorList.slice(0, 1));
      const response = await connectorRequest.patch('/connectors/findConnector').send({});
      expect(response).toHaveProperty('statusCode', 404);
    });

    it('throws when connector can not be found by given connectorId (remotely)', async () => {
      getLogtoConnectors.mockResolvedValueOnce([]);
      const response = await connectorRequest.patch('/connectors/id0').send({});
      expect(response).toHaveProperty('statusCode', 404);
    });

    it.each([{ clientId: 'id', customConfig: null }, { clientId: '' }])(
      'rejects invalid config %j before disabling token storage',
      async (config) => {
        const guard = object({ clientId: string(), customConfig: object({}).optional() });
        getLogtoConnectors.mockResolvedValueOnce([
          {
            dbEntry: mockConnector,
            metadata: { ...mockMetadata, isTokenStorageSupported: true },
            type: ConnectorType.Social,
            ...mockLogtoConnector,
            validateConfig: (value) => {
              validateConfig(value, guard);
            },
          },
        ]);
        const response = await connectorRequest
          .patch('/connectors/id')
          .send({ config, enableTokenStorage: false });
        expect(response.statusCode).toBe(400);
        expect(updateConnector).not.toHaveBeenCalled();
        expect(deleteTokenSetSecretsBySocialConnectorId).not.toHaveBeenCalled();
      }
    );

    it('throws when trying to update target', async () => {
      getLogtoConnectors.mockResolvedValue([
        {
          dbEntry: mockConnector,
          metadata: { ...mockMetadata, isStandard: true },
          type: ConnectorType.Social,
          ...mockLogtoConnector,
        },
      ]);
      const response = await connectorRequest.patch('/connectors/id').send({
        metadata: {
          target: 'target',
        },
      });
      expect(response).toHaveProperty('statusCode', 400);
    });

    it('throws when updates non-standard connector metadata', async () => {
      getLogtoConnectors.mockResolvedValue([
        {
          dbEntry: mockConnector,
          metadata: { ...mockMetadata },
          type: ConnectorType.Social,
          ...mockLogtoConnector,
        },
      ]);
      const response = await connectorRequest.patch('/connectors/id').send({
        metadata: {
          target: 'connector',
          name: { en: 'connector_name', fr: 'connector_name' },
          logo: 'new_logo.png',
        },
      });
      expect(response).toHaveProperty('statusCode', 400);
    });

    it('throws when set syncProfile to `true` and with non-social connector', async () => {
      getLogtoConnectors.mockResolvedValueOnce([
        {
          dbEntry: mockConnector,
          metadata: mockMetadata,
          type: ConnectorType.Sms,
          ...mockLogtoConnector,
        },
      ]);
      const response = await connectorRequest.patch('/connectors/id').send({ syncProfile: true });
      expect(response).toHaveProperty('statusCode', 422);
      expect(updateConnector).toHaveBeenCalledTimes(0);
    });

    it('drops empty nested objects and blank template rows when replacing the email connector config', async () => {
      const guard = object({
        host: string(),
        auth: object({ user: string().optional(), pass: string().optional() }).optional(),
        dkim: object({
          domainName: string(),
          keySelector: string(),
          privateKey: string(),
        }).optional(),
        templates: array(object({ usageType: string(), content: string() })),
      });
      getLogtoConnectors.mockResolvedValue([
        {
          dbEntry: mockConnector,
          metadata: mockMetadata,
          type: ConnectorType.Email,
          ...mockLogtoConnector,
          validateConfig: (value) => {
            validateConfig(value, guard);
          },
        },
      ]);
      const response = await connectorRequest.patch('/connectors/id').send({
        config: {
          host: 'relay',
          auth: {},
          dkim: { domainName: '', keySelector: '', privateKey: '' },
          templates: [
            { usageType: 'Register', content: 'ok' },
            { usageType: '', content: '' },
          ],
        },
      });
      expect(response).toHaveProperty('statusCode', 200);
      expect(updateConnector).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { id: 'id' },
          set: {
            config: {
              host: 'relay',
              templates: [{ usageType: 'Register', content: 'ok' }],
            },
          },
          jsonbMode: 'replace',
        })
      );
    });

    it('preserves top-level empty config when cleaning empties all fields', async () => {
      const guard = object({ endpoint: string().optional() });
      const spyValidateConfig = jest.fn((value: unknown) => {
        validateConfig(value, guard);
      });
      getLogtoConnectors.mockResolvedValueOnce([
        {
          dbEntry: mockConnector,
          metadata: mockMetadata,
          type: ConnectorType.Email,
          ...mockLogtoConnector,
          validateConfig: spyValidateConfig,
        },
      ]);
      const response = await connectorRequest.patch('/connectors/id').send({
        config: { endpoint: '' },
      });
      expect(response).toHaveProperty('statusCode', 200);
      expect(spyValidateConfig).toHaveBeenNthCalledWith(1, { endpoint: '' });
      expect(spyValidateConfig).toHaveBeenNthCalledWith(2, {});
      expect(updateConnector).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { id: 'id' },
          set: {
            config: {},
          },
          jsonbMode: 'replace',
        })
      );
    });

    it('successfully reset connector config', async () => {
      getLogtoConnectors.mockResolvedValue([
        {
          dbEntry: mockConnector,
          metadata: { ...mockMetadata, isStandard: true },
          type: ConnectorType.Social,
          ...mockLogtoConnector,
        },
      ]);
      updateConnector.mockResolvedValueOnce({
        ...mockConnector,
        config: {},
      });
      const response = await connectorRequest.patch('/connectors/id').send({
        config: {},
      });
      expect(response).toHaveProperty('statusCode', 200);
      expect(updateConnector).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { id: 'id' },
          set: {
            config: {},
          },
          jsonbMode: 'replace',
        })
      );
    });

    it('successfully updates connector config and metadata', async () => {
      getLogtoConnectors.mockResolvedValue([
        {
          dbEntry: mockConnector,
          metadata: { ...mockMetadata, isStandard: true },
          type: ConnectorType.Social,
          ...mockLogtoConnector,
        },
      ]);
      updateConnector.mockResolvedValueOnce({
        ...mockConnector,
        metadata: {
          target: 'connector',
          name: { en: 'connector_name', fr: 'connector_name' },
          logo: 'new_logo.png',
        },
      });
      const response = await connectorRequest.patch('/connectors/id').send({
        config: { cliend_id: 'client_id', client_secret: 'client_secret' },
        metadata: {
          name: { en: 'connector_name', fr: 'connector_name' },
          logo: 'new_logo.png',
          logoDark: null,
          target: 'connector',
        },
      });
      expect(updateConnector).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { id: 'id' },
          set: {
            config: { cliend_id: 'client_id', client_secret: 'client_secret' },
            metadata: {
              name: { en: 'connector_name', fr: 'connector_name' },
              logo: 'new_logo.png',
              target: 'connector',
            },
          },
          jsonbMode: 'replace',
        })
      );
      expect(response).toHaveProperty('statusCode', 200);
    });

    it('successfully clear connector config metadata', async () => {
      getLogtoConnectors.mockResolvedValueOnce([
        {
          dbEntry: mockConnector,
          metadata: { ...mockMetadata, isStandard: true },
          type: ConnectorType.Social,
          ...mockLogtoConnector,
        },
      ]);
      updateConnector.mockResolvedValueOnce({
        ...mockConnector,
        metadata: {
          target: 'connector',
        },
      });
      const response = await connectorRequest.patch('/connectors/id').send({
        metadata: { target: 'connector', name: { en: '' }, logo: '', logoDark: '' },
      });
      expect(updateConnector).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { id: 'id' },
          set: {
            metadata: { target: 'connector' },
          },
          jsonbMode: 'replace',
        })
      );
      expect(response).toHaveProperty('statusCode', 200);
    });

    it('successfully set syncProfile to `true` and with social connector', async () => {
      getLogtoConnectors.mockResolvedValue([
        {
          dbEntry: { ...mockConnector, syncProfile: false },
          metadata: mockMetadata,
          type: ConnectorType.Social,
          ...mockLogtoConnector,
        },
      ]);
      const response = await connectorRequest.patch('/connectors/id').send({ syncProfile: true });
      expect(mockLogtoConnector.validateConfig).not.toHaveBeenCalled();
      expect(updateConnector).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { id: 'id' },
          set: { syncProfile: true },
          jsonbMode: 'replace',
        })
      );
      expect(response).toHaveProperty('statusCode', 200);
    });

    it('successfully set syncProfile to `false`', async () => {
      getLogtoConnectors.mockResolvedValue([
        {
          dbEntry: { ...mockConnector, syncProfile: false },
          metadata: mockMetadata,
          type: ConnectorType.Social,
          ...mockLogtoConnector,
        },
      ]);
      const response = await connectorRequest.patch('/connectors/id').send({ syncProfile: false });
      expect(updateConnector).toHaveBeenCalledWith(
        expect.objectContaining({
          where: { id: 'id' },
          set: { syncProfile: false },
          jsonbMode: 'replace',
        })
      );
      expect(response).toHaveProperty('statusCode', 200);
    });
  });
});

import { ConnectorPlatform } from '@logto/connector-kit';
import type { Connector } from '@logto/schemas';
import { ConnectorType } from '@logto/schemas';
import { pickDefault, createMockUtils } from '@logto/shared/esm';
import { type Nullable } from '@silverhand/essentials';
import { array, object, string } from 'zod';

import {
  mockMetadata,
  mockConnector,
  mockConnectorFactory,
  mockLogtoConnector,
} from '#src/__mocks__/index.js';
import RequestError from '#src/errors/RequestError/index.js';
import koaConnectorErrorHandler from '#src/middleware/koa-connector-error-handler.js';
import type Queries from '#src/tenants/Queries.js';
import { createMockQuotaLibrary } from '#src/test-utils/quota.js';
import { MockTenant } from '#src/test-utils/tenant.js';
import assertThat from '#src/utils/assert-that.js';
import type { LogtoConnector } from '#src/utils/connectors/types.js';
import { createRequester } from '#src/utils/test-utils.js';

const { jest } = import.meta;
const { mockEsmWithActual } = createMockUtils(jest);

const connectorQueries = {
  countConnectorByConnectorId: jest.fn(),
  deleteConnectorByIds: jest.fn(),
  insertConnector: jest.fn(async (body) => body as Connector),
  replaceConnectorsByType: jest.fn(),
} satisfies Partial<Queries['connectors']>;
const { countConnectorByConnectorId, insertConnector, replaceConnectorsByType } = connectorQueries;

// eslint-disable-next-line @typescript-eslint/ban-types
const getLogtoConnectors = jest.fn<Promise<LogtoConnector[]>, []>();

const { loadConnectorFactories } = await mockEsmWithActual(
  '#src/utils/connectors/index.js',
  () => ({
    loadConnectorFactories: jest.fn(),
  })
);

const tenantContext = new MockTenant(
  undefined,
  { connectors: connectorQueries },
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
    getLogtoConnectorByTargetAndPlatform: async (
      target: string,
      platform: Nullable<ConnectorPlatform>
    ) => {
      const connectors = await getLogtoConnectors();

      return connectors.find(({ type, metadata }) => {
        return (
          type === ConnectorType.Social &&
          metadata.target === target &&
          metadata.platform === platform
        );
      });
    },
  },
  {
    quota: createMockQuotaLibrary(),
  }
);

const connectorDataRoutes = await pickDefault(import('./index.js'));

describe('connector data route', () => {
  const connectorRequest = createRequester({
    authedRoutes: connectorDataRoutes,
    tenantContext,
    middlewares: [koaConnectorErrorHandler()],
  });

  describe('POST /connectors', () => {
    afterEach(() => {
      jest.clearAllMocks();
    });

    it.each([true, false])('rejects skipMfa=%s for email connectors', async (skipMfa) => {
      loadConnectorFactories.mockResolvedValueOnce([
        { ...mockConnectorFactory, type: ConnectorType.Email },
      ]);
      const response = await connectorRequest
        .post('/connectors')
        .send({ connectorId: mockMetadata.id, skipMfa });
      expect(response.statusCode).toBe(422);
      expect(insertConnector).not.toHaveBeenCalled();
      expect(replaceConnectorsByType).not.toHaveBeenCalled();
    });

    it('should post a new connector record', async () => {
      loadConnectorFactories.mockResolvedValueOnce([
        {
          ...mockConnectorFactory,
          metadata: { ...mockConnectorFactory.metadata, id: 'connectorId' },
        },
      ]);
      countConnectorByConnectorId.mockResolvedValueOnce({ count: 0 });
      getLogtoConnectors.mockResolvedValueOnce([]).mockResolvedValueOnce([
        {
          dbEntry: { ...mockConnector, connectorId: 'connectorId' },
          metadata: { ...mockMetadata, id: 'connectorId' },
          type: ConnectorType.Social,
          ...mockLogtoConnector,
        },
      ]);
      const response = await connectorRequest.post('/connectors').send({
        id: mockConnector.id,
        connectorId: 'connectorId',
        config: { clientId: 'client_id', customConfig: {} },
      });
      expect(response.statusCode).toBe(200);
      expect(insertConnector).toHaveBeenCalledWith(
        expect.objectContaining({
          connectorId: 'connectorId',
          config: { clientId: 'client_id' },
        })
      );
    });

    it('preserves empty config and skipMfa when creating a social connector', async () => {
      const payload = {
        id: mockConnector.id,
        connectorId: mockMetadata.id,
        config: {},
        skipMfa: true,
      };
      loadConnectorFactories.mockResolvedValueOnce([
        { ...mockConnectorFactory, configGuard: object({ endpoint: string().optional() }) },
      ]);
      countConnectorByConnectorId.mockResolvedValueOnce({ count: 0 });
      getLogtoConnectors.mockResolvedValueOnce([]).mockResolvedValueOnce([
        {
          dbEntry: { ...mockConnector, ...payload },
          metadata: mockMetadata,
          type: ConnectorType.Social,
          ...mockLogtoConnector,
        },
      ]);
      const response = await connectorRequest.post('/connectors').send(payload);
      expect(response.statusCode).toBe(200);
      expect(insertConnector).toHaveBeenCalledWith(expect.objectContaining(payload));
      expect(response.body).toHaveProperty('skipMfa', true);
    });

    it('drops emptied nested objects and blank template rows when creating a connector', async () => {
      loadConnectorFactories.mockResolvedValueOnce([
        {
          ...mockConnectorFactory,
          type: ConnectorType.Email,
          metadata: { ...mockConnectorFactory.metadata, id: 'id1' },
          configGuard: object({
            host: string(),
            dkim: object({
              domainName: string(),
              keySelector: string(),
              privateKey: string(),
            }).optional(),
            templates: array(object({ usageType: string(), content: string() })),
          }),
        },
      ]);
      getLogtoConnectors.mockResolvedValueOnce([
        {
          dbEntry: { ...mockConnector, connectorId: 'id1' },
          metadata: { ...mockMetadata, id: 'id1' },
          type: ConnectorType.Email,
          ...mockLogtoConnector,
        },
      ]);
      const response = await connectorRequest.post('/connectors').send({
        id: mockConnector.id,
        connectorId: 'id1',
        config: {
          host: 'relay',
          dkim: { domainName: '', keySelector: '', privateKey: '' },
          templates: [
            { usageType: 'Register', content: 'code' },
            { usageType: '', content: '' },
          ],
        },
      });
      expect(response.statusCode).toBe(200);
      expect(replaceConnectorsByType).toHaveBeenCalledWith(
        expect.objectContaining({
          id: mockConnector.id,
          connectorId: 'id1',
          config: {
            host: 'relay',
            templates: [{ usageType: 'Register', content: 'code' }],
          },
        }),
        ['id1']
      );
    });

    it.each([{ host: 'relay', auth: null }, { host: '' }])(
      'rejects invalid config %j before replacing connectors',
      async (config) => {
        loadConnectorFactories.mockResolvedValueOnce([
          {
            ...mockConnectorFactory,
            type: ConnectorType.Email,
            configGuard: object({ host: string(), auth: object({}).optional() }),
          },
        ]);
        const response = await connectorRequest.post('/connectors').send({
          connectorId: mockConnectorFactory.metadata.id,
          config,
        });
        expect(response.statusCode).toBe(400);
        expect(replaceConnectorsByType).not.toHaveBeenCalled();
        expect(insertConnector).not.toHaveBeenCalled();
      }
    );

    it('throws when connector factory not found', async () => {
      loadConnectorFactories.mockResolvedValueOnce([
        {
          ...mockConnectorFactory,
          metadata: { ...mockConnectorFactory.metadata, id: 'connectorId' },
        },
      ]);
      const response = await connectorRequest.post('/connectors').send({
        connectorId: 'id0',
        config: { cliend_id: 'client_id', client_secret: 'client_secret' },
      });
      expect(response).toHaveProperty('statusCode', 422);
    });

    it('should post a new record when add more than 1 instance with standard connector factory', async () => {
      loadConnectorFactories.mockResolvedValueOnce([
        {
          ...mockConnectorFactory,
          metadata: {
            ...mockMetadata,
            id: 'id0',
            isStandard: true,
            platform: ConnectorPlatform.Universal,
          },
        },
      ]);
      countConnectorByConnectorId.mockResolvedValueOnce({ count: 1 });
      getLogtoConnectors.mockResolvedValueOnce([
        {
          dbEntry: { ...mockConnector, connectorId: 'id0' },
          metadata: { ...mockMetadata, id: 'id0', platform: ConnectorPlatform.Universal },
          type: ConnectorType.Social,
          ...mockLogtoConnector,
        },
      ]);
      await connectorRequest.post('/connectors').send({
        connectorId: 'id0',
        config: { cliend_id: 'client_id', client_secret: 'client_secret' },
        metadata: { target: 'new_target' },
      });
      expect(insertConnector).toHaveBeenCalledWith(
        expect.objectContaining({
          connectorId: 'id0',
          config: {
            cliend_id: 'client_id',
            client_secret: 'client_secret',
          },
          metadata: { target: 'new_target' },
        })
      );
    });

    it('throws when add more than 1 instance with target is an empty string with standard connector factory', async () => {
      loadConnectorFactories.mockResolvedValueOnce([
        {
          ...mockConnectorFactory,
          metadata: {
            ...mockMetadata,
            id: 'id0',
            isStandard: true,
            platform: ConnectorPlatform.Universal,
          },
        },
      ]);
      const response = await connectorRequest.post('/connectors').send({
        connectorId: 'id0',
        metadata: { target: '' },
      });
      expect(response).toHaveProperty('statusCode', 400);
    });

    it('throws when add more than 1 instance with non-standard connector factory', async () => {
      loadConnectorFactories.mockResolvedValueOnce([
        {
          ...mockConnectorFactory,
          metadata: { ...mockConnectorFactory.metadata, id: 'id0' },
        },
      ]);
      countConnectorByConnectorId.mockResolvedValueOnce({ count: 1 });
      const response = await connectorRequest.post('/connectors').send({
        connectorId: 'id0',
        config: { cliend_id: 'client_id', client_secret: 'client_secret' },
      });
      expect(response).toHaveProperty('statusCode', 422);
    });

    it('should add a new record and delete old records with same connector type when add passwordless connectors', async () => {
      loadConnectorFactories.mockResolvedValueOnce([
        {
          ...mockConnectorFactory,
          type: ConnectorType.Sms,
          metadata: { ...mockConnectorFactory.metadata, id: 'id1' },
          configGuard: object({ auth: object({ user: string().optional() }).optional() }),
        },
      ]);
      getLogtoConnectors.mockResolvedValueOnce([
        {
          dbEntry: { ...mockConnector, connectorId: 'id0' },
          metadata: { ...mockMetadata, id: 'id0' },
          type: ConnectorType.Sms,
          ...mockLogtoConnector,
        },
      ]);
      const response = await connectorRequest.post('/connectors').send({
        id: mockConnector.id,
        connectorId: 'id1',
        config: { auth: { user: '', pass: '' } },
      });
      expect(response.statusCode).toBe(200);
      expect(replaceConnectorsByType).toHaveBeenCalledWith(
        expect.objectContaining({
          id: mockConnector.id,
          connectorId: 'id1',
          config: {},
        }),
        ['id1']
      );
    });

    it('throws when add more than 1 social connector instance with same target and platform (add from standard connector)', async () => {
      loadConnectorFactories.mockResolvedValueOnce([
        {
          ...mockConnectorFactory,
          metadata: {
            ...mockConnectorFactory.metadata,
            id: 'id0',
            platform: ConnectorPlatform.Universal,
            isStandard: true,
          },
        },
      ]);
      countConnectorByConnectorId.mockResolvedValueOnce({ count: 0 });
      getLogtoConnectors.mockResolvedValueOnce([
        {
          dbEntry: { ...mockConnector, connectorId: 'id0', metadata: { target: 'target' } },
          metadata: {
            ...mockMetadata,
            id: 'id0',
            target: 'target',
            platform: ConnectorPlatform.Universal,
          },
          type: ConnectorType.Social,
          ...mockLogtoConnector,
        },
      ]);
      const response = await connectorRequest.post('/connectors').send({
        connectorId: 'id0',
        metadata: { target: 'target' },
      });
      expect(response).toHaveProperty('statusCode', 422);
    });

    it('throws when add more than 1 social connector instance with same target and platform (add social connector)', async () => {
      loadConnectorFactories.mockResolvedValueOnce([
        {
          ...mockConnectorFactory,
          metadata: {
            ...mockConnectorFactory.metadata,
            id: 'id0',
            platform: ConnectorPlatform.Universal,
            target: 'target',
          },
        },
      ]);
      countConnectorByConnectorId.mockResolvedValueOnce({ count: 0 });
      getLogtoConnectors.mockResolvedValueOnce([
        {
          dbEntry: { ...mockConnector, connectorId: 'id0', metadata: { target: 'target' } },
          metadata: {
            ...mockMetadata,
            id: 'id0',
            target: 'target',
            platform: ConnectorPlatform.Universal,
          },
          type: ConnectorType.Social,
          ...mockLogtoConnector,
        },
      ]);
      const response = await connectorRequest.post('/connectors').send({
        connectorId: 'id0',
      });
      expect(response).toHaveProperty('statusCode', 422);
    });
  });
});

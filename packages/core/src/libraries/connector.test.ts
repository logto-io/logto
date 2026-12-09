import { ConnectorType, ServiceConnector } from '@logto/connector-kit';
import type { Connector } from '@logto/schemas';
import { createMockUtils } from '@logto/shared/esm';

import { mockConnectorFactory, mockMetadata } from '#src/__mocks__/index.js';
import RequestError from '#src/errors/RequestError/index.js';

const { jest } = import.meta;
const { mockEsmWithActual } = createMockUtils(jest);

const loadConnectorFactories = jest.fn();
const buildRawConnector = jest.fn();

await mockEsmWithActual('#src/utils/connectors/index.js', () => ({
  loadConnectorFactories,
}));

await mockEsmWithActual('@logto/cli/lib/connector/index.js', () => ({
  buildRawConnector,
}));

const { MockQueries } = await import('#src/test-utils/tenant.js');

const connectors: Connector[] = [
  {
    tenantId: 'fake_tenant',
    id: 'id',
    config: { foo: 'bar' },
    createdAt: 0,
    syncProfile: false,
    enableTokenStorage: false,
    connectorId: 'id',
    metadata: {},
  },
];

const findAllConnectors = jest.fn(async () => connectors);

const { createConnectorLibrary } = await import('./connector.js');
const { getConnectorConfig, getLogtoConnectors } = createConnectorLibrary(
  new MockQueries({ connectors: { findAllConnectors } }),
  {
    getCloudConnectionData: jest.fn(),
    getAccessToken: jest.fn(),
  }
);

afterEach(() => {
  jest.clearAllMocks();
});

it('getConnectorConfig() should return right config', async () => {
  const config = await getConnectorConfig('id');
  expect(config).toMatchObject({ foo: 'bar' });
});

it('getConnectorConfig() should throw error if connector not found', async () => {
  await expect(getConnectorConfig('not-found')).rejects.toMatchError(
    new RequestError({ code: 'entity.not_found', id: 'not-found', status: 404 })
  );
});

describe('getLogtoConnectors()', () => {
  it('injects messaging client only for service connectors', async () => {
    const emailFactory = {
      ...mockConnectorFactory,
      type: ConnectorType.Email,
      metadata: { ...mockMetadata, id: ServiceConnector.Email },
    };
    const smsFactory = {
      ...mockConnectorFactory,
      type: ConnectorType.Sms,
      metadata: { ...mockMetadata, id: ServiceConnector.Sms },
    };
    const customFactory = {
      ...mockConnectorFactory,
      type: ConnectorType.Sms,
      metadata: { ...mockMetadata, id: 'custom-sms' },
    };

    findAllConnectors.mockResolvedValueOnce([
      { ...connectors[0]!, id: 'email-id', connectorId: ServiceConnector.Email },
      { ...connectors[0]!, id: 'sms-id', connectorId: ServiceConnector.Sms },
      { ...connectors[0]!, id: 'custom-id', connectorId: 'custom-sms' },
    ]);
    loadConnectorFactories.mockResolvedValueOnce([emailFactory, smsFactory, customFactory]);
    buildRawConnector.mockImplementation(async (factory: typeof emailFactory) => ({
      rawConnector: {
        type: factory.type,
        metadata: factory.metadata,
        configGuard: {},
      },
      rawMetadata: factory.metadata,
    }));

    await getLogtoConnectors();

    expect(buildRawConnector).toHaveBeenCalledTimes(3);
    expect(typeof buildRawConnector.mock.calls[0]?.[2]).toBe('function');
    expect(typeof buildRawConnector.mock.calls[1]?.[2]).toBe('function');
    expect(buildRawConnector.mock.calls[2]?.[2]).toBeUndefined();
  });
});

import { ConnectorConfigFormItemType, ConnectorType, QQConnector } from '@logto/connector-kit';
import { createMockUtils, pickDefault } from '@logto/shared/esm';

import {
  mockConnector,
  mockConnectorFactory,
  mockLogtoConnector,
  mockMetadata,
} from '#src/__mocks__/connector.js';
import { resetDevFeaturesEnabled, setDevFeaturesEnabled } from '#src/test-utils/dev-features.js';
import { createMockQuotaLibrary } from '#src/test-utils/quota.js';
import { MockTenant } from '#src/test-utils/tenant.js';
import { createRequester } from '#src/utils/test-utils.js';

const { jest } = import.meta;
const { mockEsmWithActual } = createMockUtils(jest);
const { loadConnectorFactories } = await mockEsmWithActual(
  '#src/utils/connectors/index.js',
  () => ({
    loadConnectorFactories: jest.fn(),
  })
);
const connectorId = QQConnector.factoryId;
const metadata = {
  ...mockMetadata,
  id: connectorId,
  target: 'qq',
  formItems: [
    {
      key: 'identityIdType',
      type: ConnectorConfigFormItemType.Select as const,
      label: 'User identifier',
      selectItems: [
        { value: 'openid', title: 'OpenID' },
        { value: 'unionid', title: 'UnionID' },
      ],
    },
  ],
};
const insertConnector = jest.fn();
const updateConnector = jest.fn();
const getLogtoConnectorById = jest.fn();
const tenantContext = new MockTenant(
  undefined,
  {
    connectors: {
      countConnectorByConnectorId: jest.fn().mockResolvedValue({ count: 0 }),
      insertConnector,
      updateConnector,
    },
  },
  { getLogtoConnectorById, getLogtoConnectorByTargetAndPlatform: jest.fn() },
  { quota: createMockQuotaLibrary() }
);
const request = createRequester({
  authedRoutes: await pickDefault(import('./index.js')),
  tenantContext,
});

const mockQQ = (config: Record<string, string>) => {
  getLogtoConnectorById.mockResolvedValue({
    ...mockLogtoConnector,
    type: ConnectorType.Social,
    metadata,
    dbEntry: { ...mockConnector, connectorId, config },
  });
};

afterEach(() => {
  jest.clearAllMocks();
  resetDevFeaturesEnabled();
});

describe('QQ identity ID selection', () => {
  it.each([
    { enabled: false, supported: true, status: 422 },
    { enabled: true, supported: false, status: 422 },
    { enabled: true, supported: true, status: 200 },
  ])(
    'requires support in Core and the installed connector (%j)',
    async ({ enabled, supported, status }) => {
      setDevFeaturesEnabled(enabled);
      const config = { identityIdType: 'openid' };
      mockQQ(config);
      loadConnectorFactories.mockResolvedValueOnce([
        {
          ...mockConnectorFactory,
          metadata: supported ? metadata : { ...metadata, formItems: [] },
        },
      ]);
      const response = await request.post('/connectors').send({ connectorId, config });
      expect(response.statusCode).toBe(status);
      if (status === 200) {
        expect(insertConnector).toHaveBeenCalledWith(
          expect.objectContaining({ connectorId, config })
        );
      } else {
        expect(insertConnector).not.toHaveBeenCalled();
      }
    }
  );

  it('keeps the default compatible with older API clients', async () => {
    const config = { clientId: 'app', clientSecret: 'secret' };
    mockQQ(config);
    loadConnectorFactories.mockResolvedValueOnce([{ ...mockConnectorFactory, metadata }]);
    const response = await request.post('/connectors').send({ connectorId, config });
    expect(response.statusCode).toBe(200);
    expect(insertConnector.mock.calls[0]?.[0].config).toStrictEqual(config);
  });

  it.each([
    [undefined, 'openid'],
    ['unionid', 'openid'],
    ['openid', 'unionid'],
  ])('rejects a switch from %s to %s', async (current, identityIdType) => {
    mockQQ(current ? { identityIdType: current } : {});
    const response = await request.patch('/connectors/id').send({ config: { identityIdType } });
    expect(response.statusCode).toBe(400);
    expect(updateConnector).not.toHaveBeenCalled();
  });

  it.each([undefined, 'openid', 'unionid'])(
    'preserves the original choice (%s) on config replacement',
    async (current) => {
      const original: Record<string, string> = current ? { identityIdType: current } : {};
      mockQQ({ ...original, clientId: 'old' });
      const config = { clientId: 'new', clientSecret: 'rotated' };
      const response = await request.patch('/connectors/id').send({ config });
      expect(response.statusCode).toBe(200);
      expect(updateConnector.mock.calls[0]?.[0].set.config).toStrictEqual({
        ...config,
        ...original,
      });
    }
  );

  it('allows the Console to send the legacy UnionID choice explicitly', async () => {
    mockQQ({});
    const response = await request.patch('/connectors/id').send({
      config: { identityIdType: 'unionid' },
    });
    expect(response.statusCode).toBe(200);
  });

  it('preserves a saved OpenID choice when dev features are turned off', async () => {
    setDevFeaturesEnabled(false);
    mockQQ({ identityIdType: 'openid' });
    const config = { clientId: 'app', clientSecret: 'rotated' };
    const response = await request.patch('/connectors/id').send({ config });
    expect(response.statusCode).toBe(200);
    expect(updateConnector.mock.calls[0]?.[0].set.config).toStrictEqual({
      ...config,
      identityIdType: 'openid',
    });
  });
});

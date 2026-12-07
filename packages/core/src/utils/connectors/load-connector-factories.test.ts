import { ServiceConnector } from '@logto/connector-kit';
import { ConnectorType } from '@logto/schemas';
import { createMockUtils } from '@logto/shared/esm';

import { mockConnectorFactory, mockMetadata } from '#src/__mocks__/index.js';

const { jest } = import.meta;
const { mockEsmWithActual } = createMockUtils(jest);

const getIsDevFeaturesEnabled = jest.fn(() => false);

await mockEsmWithActual('#src/env-set/index.js', () => ({
  EnvSet: {
    get values() {
      return {
        isIntegrationTest: false,
        ignoreConnectorVersionCheck: false,
        isDevFeaturesEnabled: getIsDevFeaturesEnabled(),
      };
    },
  },
}));

await mockEsmWithActual('node:fs', () => ({
  existsSync: () => true,
}));

await mockEsmWithActual('@logto/cli/lib/utils.js', () => ({
  getConnectorPackagesFromDirectory: jest.fn(async () => []),
}));

const serviceSmsFactory = {
  ...mockConnectorFactory,
  type: ConnectorType.Sms,
  metadata: { ...mockMetadata, id: ServiceConnector.Sms },
};

const serviceEmailFactory = {
  ...mockConnectorFactory,
  type: ConnectorType.Email,
  metadata: { ...mockMetadata, id: ServiceConnector.Email },
};

await mockEsmWithActual('@logto/cli/lib/connector/index.js', () => ({
  loadConnectorFactories: jest.fn(async () => [serviceEmailFactory, serviceSmsFactory]),
}));

const { loadConnectorFactories } = await import('./index.js');

describe('loadConnectorFactories()', () => {
  it('filters out ServiceConnector.Sms when isDevFeaturesEnabled is false', async () => {
    getIsDevFeaturesEnabled.mockReturnValue(false);
    const factories = await loadConnectorFactories();
    expect(factories.map(({ metadata }) => metadata.id)).toEqual([ServiceConnector.Email]);
  });

  it('includes ServiceConnector.Sms when isDevFeaturesEnabled is true', async () => {
    getIsDevFeaturesEnabled.mockReturnValue(true);
    const factories = await loadConnectorFactories();
    expect(factories.map(({ metadata }) => metadata.id)).toEqual([
      ServiceConnector.Email,
      ServiceConnector.Sms,
    ]);
  });
});

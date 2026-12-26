import { ServiceConnector } from '@logto/connector-kit';
import { ConnectorType } from '@logto/schemas';
import { createMockUtils } from '@logto/shared/esm';

import { mockConnectorFactory, mockMetadata } from '#src/__mocks__/index.js';

const { jest } = import.meta;
const { mockEsmWithActual } = createMockUtils(jest);

const getIsDevFeaturesEnabled = jest.fn(() => false);
const getIsCloud = jest.fn(() => false);

await mockEsmWithActual('#src/env-set/index.js', () => ({
  EnvSet: {
    get values() {
      return {
        isCloud: getIsCloud(),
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

const didwwSmsFactory = {
  ...serviceSmsFactory,
  metadata: { ...mockMetadata, id: 'didww-short-message-service' },
};

const otherSmsFactory = {
  ...serviceSmsFactory,
  metadata: { ...mockMetadata, id: 'other-sms' },
};

await mockEsmWithActual('@logto/cli/lib/connector/index.js', () => ({
  loadConnectorFactories: jest.fn(async () => [
    serviceEmailFactory,
    serviceSmsFactory,
    didwwSmsFactory,
    otherSmsFactory,
  ]),
}));

const { loadConnectorFactories } = await import('./index.js');

describe('loadConnectorFactories()', () => {
  it('hides both built-in services on self-hosted builds without dev features', async () => {
    getIsCloud.mockReturnValue(false);
    getIsDevFeaturesEnabled.mockReturnValue(false);
    const factories = await loadConnectorFactories();
    expect(factories.map(({ metadata }) => metadata.id)).toEqual([
      'didww-short-message-service',
      'other-sms',
    ]);
  });

  it('keeps built-in email on Cloud without dev features', async () => {
    getIsCloud.mockReturnValue(true);
    getIsDevFeaturesEnabled.mockReturnValue(false);
    const factories = await loadConnectorFactories();
    expect(factories.map(({ metadata }) => metadata.id)).toEqual([
      ServiceConnector.Email,
      'didww-short-message-service',
      'other-sms',
    ]);
  });

  it('includes all factories in order when isDevFeaturesEnabled is true', async () => {
    getIsCloud.mockReturnValue(false);
    getIsDevFeaturesEnabled.mockReturnValue(true);
    const factories = await loadConnectorFactories();
    expect(factories.map(({ metadata }) => metadata.id)).toEqual([
      ServiceConnector.Email,
      ServiceConnector.Sms,
      'didww-short-message-service',
      'other-sms',
    ]);
  });
});

import { ServiceConnector } from '@logto/connector-kit';
import { ConnectorType } from '@logto/schemas';
import { createMockUtils } from '@logto/shared/esm';

import { mockConnectorFactory, mockMetadata } from '#src/__mocks__/index.js';

const { jest } = import.meta;
const { mockEsmWithActual } = createMockUtils(jest);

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
  it('includes built-in and third-party factories in order', async () => {
    const factories = await loadConnectorFactories();
    expect(factories.map(({ metadata }) => metadata.id)).toEqual([
      ServiceConnector.Email,
      ServiceConnector.Sms,
      'didww-short-message-service',
      'other-sms',
    ]);
  });
});

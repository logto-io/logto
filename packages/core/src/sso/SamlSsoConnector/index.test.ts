import { SsoProviderName } from '@logto/schemas';

import { mockSsoConnector as _mockSsoConnector } from '#src/__mocks__/sso.js';
import { getTenantEndpoint, EnvSet } from '#src/env-set/index.js';

import { azureAdSsoConnectorFactory } from '../AzureAdSsoConnector/index.js';
import {
  SsoConnectorConfigErrorCodes,
  SsoConnectorError,
  SsoConnectorErrorCodes,
} from '../types/error.js';
import { type SamlConnectorConfig } from '../types/saml.js';

import { samlSsoConnectorFactory } from './index.js';

const mockSsoConnector = { ..._mockSsoConnector, providerName: SsoProviderName.SAML };

describe('SamlSsoConnector', () => {
  it('constructor should work properly', () => {
    // eslint-disable-next-line unicorn/consistent-function-scoping
    const createSamlSsoConnector = () =>
      new samlSsoConnectorFactory.constructor(
        mockSsoConnector,
        getTenantEndpoint('default_tenant', EnvSet.values)
      );

    expect(createSamlSsoConnector).not.toThrow();
  });

  it('should get SP config properly without proper IdP config', async () => {
    const temporaryMockSsoConnector = { ...mockSsoConnector, config: { metadata: 123 } };
    const connector = new samlSsoConnectorFactory.constructor(
      temporaryMockSsoConnector,
      getTenantEndpoint('default_tenant', EnvSet.values)
    );

    const { serviceProvider, identityProvider } = await connector.getConfig();
    expect(serviceProvider.entityId).not.toBeUndefined();
    expect(serviceProvider.assertionConsumerServiceUrl).not.toBeUndefined();
    expect(identityProvider).toBeUndefined();
  });

  it('should throw error on calling getIdpMetadata, if the config is invalid', async () => {
    const connector = new samlSsoConnectorFactory.constructor(
      mockSsoConnector,
      getTenantEndpoint('default_tenant', EnvSet.values)
    );

    await expect(async () => connector.getSamlIdpMetadata()).rejects.toThrow(
      new SsoConnectorError(SsoConnectorErrorCodes.InvalidConfig, {
        config: undefined,
        message: SsoConnectorConfigErrorCodes.InvalidConnectorConfig,
      })
    );
  });

  it.each([
    { metadata: 'metadata' },
    { metadataUrl: 'https://example.com' },
    {
      entityId: '123',
      signInEndpoint: 'https://example.com',
      x509Certificate: 'mockCert',
    },
  ])('should parse config with %p successfully', (config: SamlConnectorConfig) => {
    const temporaryMockSsoConnector = { ...mockSsoConnector, config };

    const connector = new samlSsoConnectorFactory.constructor(
      temporaryMockSsoConnector,
      getTenantEndpoint('default_tenant', EnvSet.values)
    );

    expect(connector.idpConfig).toEqual(config);
  });
});

describe.each([samlSsoConnectorFactory, azureAdSsoConnectorFactory])(
  '$providerName getUserInfoFromSamlAssertion',
  ({ providerName, constructor: Connector }) => {
    const getUserInfo = (config: SamlConnectorConfig, attributes: Record<string, string>) =>
      new Connector(
        { ...mockSsoConnector, providerName, config },
        getTenantEndpoint('default_tenant', EnvSet.values)
      ).getUserInfoFromSamlAssertion({ nameID: 'saml-user-id', attributes });

    it('keeps the email by default', () => {
      expect(getUserInfo({ metadata: 'metadata' }, { email: 'foo@example.com' })).toEqual({
        id: 'saml-user-id',
        email: 'foo@example.com',
      });
    });

    it('moves the email to `unverifiedEmail` when email sync is disabled', () => {
      expect(
        getUserInfo(
          { metadata: 'metadata', disableEmailSync: true },
          { email: 'foo@example.com', name: 'Foo' }
        )
      ).toEqual({ id: 'saml-user-id', name: 'Foo', unverifiedEmail: 'foo@example.com' });
    });

    it('leaves no `email` when an unmapped attribute is named `email`', () => {
      const userInfo = getUserInfo(
        { metadata: 'metadata', disableEmailSync: true, attributeMapping: { email: 'mail' } },
        { mail: 'mapped@example.com', email: 'literal@example.com' }
      );

      expect(userInfo).not.toHaveProperty('email');
    });

    it('adds no email fields when the assertion has no email', () => {
      expect(getUserInfo({ metadata: 'metadata', disableEmailSync: true }, {})).toEqual({
        id: 'saml-user-id',
      });
    });
  }
);

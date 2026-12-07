import { readdirSync } from 'node:fs';

import { describe, expect, it } from 'vitest';

import {
  ConnectorConfigFormItemType,
  connectorConfigFormItemGuard,
  type ConnectorMetadata,
} from './types/index.js';

const connectorsDirectory = new URL('../../../connectors/', import.meta.url);
const connectorDirectories = readdirSync(connectorsDirectory, { withFileTypes: true })
  .filter((entry) => entry.isDirectory() && entry.name.startsWith('connector-'))
  .map(({ name }) => name)
  .toSorted();

const connectorsWithoutConfidentialFormItems = new Set([
  'connector-apple', // The client secret is configured outside the generated form.
  'connector-logto-sms',
  'connector-logto-social-demo',
  'connector-mock-email',
  'connector-mock-email-alternative',
  'connector-mock-sms',
  'connector-mock-social',
  'connector-siwe',
]);

const publicFormKeys = new Set([
  'clientId',
  'appId',
  'accessKeyId',
  'accountSID',
  'corpId',
  'agentId',
  'phoneNumberId',
  'entityID',
  'endpoint',
  'tokenEndpoint',
  'authorizationEndpoint',
  'userInfoEndpoint',
  'signInEndpoint',
  'issuer',
  'host',
  'domain',
  'fromEmail',
  'x509Certificate',
  'idpMetadataXml',
]);

const credentialKeyPattern =
  /^(?:authorization|pass|pwd|pfx)$|token$|secret|password|apikey|privatekey|signingkey|passphrase|credential/i;

const loadMetadata = async (directory: string): Promise<ConnectorMetadata> => {
  // Load the same metadata as the connector factories without requiring their bundles.
  const module = (await import(`../../../connectors/${directory}/src/constant.ts`)) as {
    defaultMetadata: ConnectorMetadata;
  };
  return module.defaultMetadata;
};

describe('built-in connector confidential form metadata', () => {
  it('discovers the connector packages and validates the exceptions', () => {
    expect(connectorDirectories.length).toBeGreaterThan(0);
    expect(connectorDirectories).toEqual(
      expect.arrayContaining([...connectorsWithoutConfidentialFormItems])
    );
  });

  it.each(connectorDirectories)('classifies form fields for %s', async (directory) => {
    const { formItems = [] } = await loadMetadata(directory);
    const confidentialItems = formItems.filter(({ isConfidential }) => isConfidential);

    expect(confidentialItems.length === 0).toBe(
      connectorsWithoutConfidentialFormItems.has(directory)
    );

    for (const item of formItems) {
      expect(connectorConfigFormItemGuard.safeParse(item).success).toBe(true);

      if (publicFormKeys.has(item.key) || item.key === 'clientSecretJwtSigningAlgorithm') {
        expect(item.isConfidential).toBeFalsy();
        continue;
      }

      if (credentialKeyPattern.test(item.key.replaceAll(/[_-]/g, ''))) {
        expect(item).toHaveProperty('isConfidential', true);
      }
    }
  });

  it('marks SMTP auth and TLS as confidential and keeps optional DKIM out of the form', async () => {
    const { formItems = [] } = await loadMetadata('connector-smtp');

    for (const key of ['auth', 'tls']) {
      expect(formItems.find((item) => item.key === key)).toMatchObject({
        type: ConnectorConfigFormItemType.Json,
        isConfidential: true,
      });
    }
    expect(formItems.some(({ key }) => key === 'dkim')).toBe(false);
  });
});

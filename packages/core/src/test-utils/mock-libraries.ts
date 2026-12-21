import type router from '@logto/cloud/routes';
import Client from '@withtyped/client';

import { type LogtoConfigLibrary } from '#src/libraries/logto-config.js';

import { type SsoConnectorLibrary } from '../libraries/sso-connector.js';

const { jest } = import.meta;

export const mockLogtoConfigsLibrary: jest.Mocked<LogtoConfigLibrary> = {
  getCloudConnectionData: jest.fn(),
  getOidcConfigs: jest.fn(),
  getRedactedOidcKeyResponse: jest.fn(),
  promoteScheduledSigningKeyRotation: jest.fn(),
  upsertJwtCustomizer: jest.fn(),
  getJwtCustomizer: jest.fn(),
  getJwtCustomizers: jest.fn(),
  updateJwtCustomizer: jest.fn(),
  upsertAction: jest.fn(),
  getAction: jest.fn(),
  getActions: jest.fn(),
  updateAction: jest.fn(),
  upsertIdTokenConfig: jest.fn(),
  getOidcConformanceConfig: jest.fn(),
};

export const mockCloudClient = new Client<typeof router>({ baseUrl: 'http://localhost:3001' });

export const mockSsoConnectorLibrary: jest.Mocked<SsoConnectorLibrary> = {
  getAvailableSsoConnectors: jest.fn(),
  getSsoConnectors: jest.fn(),
  getSsoConnectorById: jest.fn(),
  createSsoConnectorIdpInitiatedAuthConfig: jest.fn(),
  createIdpInitiatedSamlSsoSession: jest.fn(),
  getIdpInitiatedSamlSsoSignInUrl: jest.fn(),
  upsertEnterpriseSsoTokenSetSecret: jest.fn(),
  getTokenSetRefresher: jest.fn(),
};

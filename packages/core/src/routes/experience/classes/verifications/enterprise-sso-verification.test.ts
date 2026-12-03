import { VerificationType } from '@logto/schemas';

import { mockSamlSsoConnector, wellConfiguredSsoConnector } from '#src/__mocks__/sso.js';
import { mockUser } from '#src/__mocks__/user.js';
import { EnvSet, getTenantEndpoint } from '#src/env-set/index.js';
import RequestError from '#src/errors/RequestError/index.js';
import { SamlSsoConnector } from '#src/sso/SamlSsoConnector/index.js';
import { MockTenant } from '#src/test-utils/tenant.js';

import { EnterpriseSsoVerification } from './enterprise-sso-verification.js';

const { jest } = import.meta;

const findUserByEmail = jest.fn();
const findUserById = jest.fn();
const findUserSsoIdentityBySsoIdentityId = jest.fn();
const getSsoConnectorById = jest.fn();

const tenant = new MockTenant(
  undefined,
  {
    users: { findUserByEmail, findUserById },
    userSsoIdentities: { findUserSsoIdentityBySsoIdentityId },
  },
  undefined,
  { ssoConnectors: { getSsoConnectorById } }
);

const createVerification = (email: string, connectorId = wellConfiguredSsoConnector.id) =>
  new EnterpriseSsoVerification(tenant.libraries, tenant.queries, {
    id: 'sso-verification-id',
    type: VerificationType.EnterpriseSso,
    connectorId,
    enterpriseSsoUserInfo: { id: 'sso-user-id', email },
    issuer: 'https://foo.com',
  });

const createSamlVerification = (disableEmailSync: boolean) => {
  const connectorData = {
    ...mockSamlSsoConnector,
    config: { ...mockSamlSsoConnector.config, disableEmailSync },
  };
  getSsoConnectorById.mockResolvedValue(connectorData);

  const enterpriseSsoUserInfo = new SamlSsoConnector(
    connectorData,
    getTenantEndpoint('default_tenant', EnvSet.values)
  ).getUserInfoFromSamlAssertion({
    nameID: 'saml-user-id',
    attributes: { email: 'bar@foo.com' },
  });

  return new EnterpriseSsoVerification(tenant.libraries, tenant.queries, {
    id: 'sso-verification-id',
    type: VerificationType.EnterpriseSso,
    connectorId: connectorData.id,
    enterpriseSsoUserInfo,
    issuer: 'https://idp.foo.com',
  });
};

describe('EnterpriseSsoVerification', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    findUserByEmail.mockResolvedValue(mockUser);
    getSsoConnectorById.mockResolvedValue(wellConfiguredSsoConnector);
  });

  describe('identifyRelatedUser', () => {
    it('links the account whose email is on a connector domain', async () => {
      getSsoConnectorById.mockResolvedValueOnce({
        ...wellConfiguredSsoConnector,
        domains: ['other.com', 'foo.com'],
      });

      await expect(createVerification('bar@foo.com').identifyRelatedUser()).resolves.toBe(mockUser);
      expect(findUserByEmail).toHaveBeenCalledWith('bar@foo.com');
    });

    it('matches the email domain case-insensitively', async () => {
      getSsoConnectorById.mockResolvedValueOnce({
        ...wellConfiguredSsoConnector,
        domains: ['FOO.com'],
      });

      await expect(createVerification('Bar@Foo.COM').identifyRelatedUser()).resolves.toBe(mockUser);
      expect(findUserByEmail).toHaveBeenCalledWith('Bar@Foo.COM');
    });

    it.each([
      { email: 'bar@other.com', domains: ['foo.com'] },
      { email: 'bar@sub.foo.com', domains: ['foo.com'] },
      { email: 'bar@foo.com', domains: [] },
      { email: 'foo.com', domains: ['foo.com'] },
    ])('does not link $email for connector domains $domains', async ({ email, domains }) => {
      getSsoConnectorById.mockResolvedValueOnce({ ...wellConfiguredSsoConnector, domains });

      await expect(createVerification(email).identifyRelatedUser()).rejects.toMatchError(
        new RequestError({ code: 'user.sso_identity_not_exist', status: 404 })
      );
      expect(findUserByEmail).not.toHaveBeenCalled();
    });
  });

  describe('SAML sign-in whose email matches an existing account', () => {
    it('links the account by default', async () => {
      await expect(createSamlVerification(false).identifyRelatedUser()).resolves.toBe(mockUser);
      expect(findUserByEmail).toHaveBeenCalledWith('bar@foo.com');
    });

    it('neither links nor sets a primary email when email sync is disabled', async () => {
      const verification = createSamlVerification(true);

      await expect(verification.identifyRelatedUser()).rejects.toMatchError(
        new RequestError({ code: 'user.sso_identity_not_exist', status: 404 })
      );
      expect(findUserByEmail).not.toHaveBeenCalled();
      await expect(verification.toSyncedProfile(true)).resolves.not.toHaveProperty('primaryEmail');
      expect(verification.toUserProfile().enterpriseSsoIdentity.detail).toMatchObject({
        unverifiedEmail: 'bar@foo.com',
      });
    });
  });

  describe('identifyUser', () => {
    it('identifies a linked identity without checking the email domain', async () => {
      findUserSsoIdentityBySsoIdentityId.mockResolvedValueOnce({ userId: mockUser.id });
      findUserById.mockResolvedValueOnce(mockUser);

      await expect(createVerification('bar@other.com').identifyUser()).resolves.toBe(mockUser);
      expect(findUserSsoIdentityBySsoIdentityId).toHaveBeenCalledWith(
        'https://foo.com',
        'sso-user-id'
      );
      expect(findUserByEmail).not.toHaveBeenCalled();
    });

    it('identifies an OIDC identity linked through another connector', async () => {
      findUserSsoIdentityBySsoIdentityId.mockResolvedValueOnce({
        userId: mockUser.id,
        ssoConnectorId: 'other-connector',
      });
      findUserById.mockResolvedValueOnce(mockUser);

      await expect(createVerification('bar@foo.com').identifyUser()).resolves.toBe(mockUser);
    });

    it('identifies a SAML identity linked through the same connector', async () => {
      getSsoConnectorById.mockResolvedValueOnce(mockSamlSsoConnector);
      findUserSsoIdentityBySsoIdentityId.mockResolvedValueOnce({
        userId: mockUser.id,
        ssoConnectorId: mockSamlSsoConnector.id,
      });
      findUserById.mockResolvedValueOnce(mockUser);

      await expect(
        createVerification('bar@foo.com', mockSamlSsoConnector.id).identifyUser()
      ).resolves.toBe(mockUser);
    });

    it('refuses a SAML identity linked through another connector', async () => {
      getSsoConnectorById.mockResolvedValueOnce(mockSamlSsoConnector);
      findUserSsoIdentityBySsoIdentityId.mockResolvedValueOnce({
        userId: mockUser.id,
        ssoConnectorId: 'other-connector',
      });

      await expect(
        createVerification('bar@foo.com', mockSamlSsoConnector.id).identifyUser()
      ).rejects.toMatchError(
        new RequestError({
          code: 'user.enterprise_sso_identity_not_exists',
          status: 404,
          ssoConnectorId: mockSamlSsoConnector.id,
        })
      );
      expect(findUserById).not.toHaveBeenCalled();
    });
  });
});

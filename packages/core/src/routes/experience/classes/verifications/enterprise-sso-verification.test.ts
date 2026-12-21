import { VerificationType } from '@logto/schemas';

import { mockSamlSsoConnector, wellConfiguredSsoConnector } from '#src/__mocks__/sso.js';
import { mockUser } from '#src/__mocks__/user.js';
import { EnvSet, getTenantEndpoint } from '#src/env-set/index.js';
import RequestError from '#src/errors/RequestError/index.js';
import { SamlSsoConnector } from '#src/sso/SamlSsoConnector/index.js';
import { resetDevFeaturesEnabled, setDevFeaturesEnabled } from '#src/test-utils/dev-features.js';
import { MockTenant } from '#src/test-utils/tenant.js';

import { EnterpriseSsoVerification } from './enterprise-sso-verification.js';

const { jest } = import.meta;

const findUserByEmail = jest.fn();
const findUserById = jest.fn();
const findUserSsoIdentityBySsoIdentityId = jest.fn();
const findUserSsoIdentitiesByUserId = jest.fn();
const getSsoConnectorById = jest.fn();

const tenant = new MockTenant(
  undefined,
  {
    users: { findUserByEmail, findUserById },
    userSsoIdentities: { findUserSsoIdentityBySsoIdentityId, findUserSsoIdentitiesByUserId },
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

  describe('shouldSkipMfa', () => {
    const usedConnectorId = wellConfiguredSsoConnector.id;
    const issuer = 'https://foo.com';
    const linkedThrough = (ssoConnectorId: string, overrides?: Record<string, unknown>) => ({
      userId: mockUser.id,
      issuer,
      ssoConnectorId,
      ...overrides,
    });

    /** Connectors other than the listed ones have bypass off. */
    const mockBypassOn = (...connectorIds: string[]) => {
      getSsoConnectorById.mockImplementation(async (id: string) => ({
        ...wellConfiguredSsoConnector,
        id,
        bypassMfa: connectorIds.includes(id),
      }));
    };

    afterEach(() => {
      resetDevFeaturesEnabled();
    });

    it('is true without any lookup when dev features are disabled', async () => {
      setDevFeaturesEnabled(false);
      mockBypassOn();

      await expect(createVerification('bar@foo.com').shouldSkipMfa(mockUser, {})).resolves.toBe(
        true
      );
      expect(getSsoConnectorById).not.toHaveBeenCalled();
      expect(findUserSsoIdentityBySsoIdentityId).not.toHaveBeenCalled();
      expect(findUserSsoIdentitiesByUserId).not.toHaveBeenCalled();
    });

    it.each([
      { used: true, linked: true, expected: true },
      { used: true, linked: false, expected: false },
      { used: false, linked: true, expected: false },
      { used: false, linked: false, expected: false },
    ])('is $expected with used: $used, linked: $linked', async ({ used, linked, expected }) => {
      mockBypassOn(...(used ? [usedConnectorId] : []), ...(linked ? ['linked'] : []));
      findUserSsoIdentityBySsoIdentityId.mockResolvedValue(linkedThrough('linked'));

      await expect(createVerification('bar@foo.com').shouldSkipMfa(mockUser, {})).resolves.toBe(
        expected
      );
      expect(findUserSsoIdentitiesByUserId).not.toHaveBeenCalled();
    });

    it('needs no other lookup for an identity linked through the used connector', async () => {
      mockBypassOn(usedConnectorId);
      findUserSsoIdentityBySsoIdentityId.mockResolvedValue(linkedThrough(usedConnectorId));

      await expect(createVerification('bar@foo.com').shouldSkipMfa(mockUser, {})).resolves.toBe(
        true
      );
      expect(findUserSsoIdentityBySsoIdentityId).toHaveBeenCalledWith(issuer, 'sso-user-id');
      expect(findUserSsoIdentitiesByUserId).not.toHaveBeenCalled();
      expect(getSsoConnectorById).toHaveBeenCalledTimes(1);
    });

    describe.each([
      { name: 'not linked', found: null },
      {
        name: 'linked to another user',
        found: linkedThrough(usedConnectorId, { userId: 'other-user' }),
      },
    ])('with an identity that is $name', ({ found }) => {
      it.each([
        { name: 'no identities', identities: [], expected: true },
        {
          name: 'every connector of the issuer bypassing MFA',
          identities: [linkedThrough('on'), linkedThrough(usedConnectorId)],
          expected: true,
        },
        {
          name: 'one connector of the issuer not bypassing MFA',
          identities: [linkedThrough('on'), linkedThrough('off')],
          expected: false,
        },
        {
          name: 'only a connector of another issuer not bypassing MFA',
          identities: [linkedThrough('off', { issuer: 'https://bar.com' })],
          expected: true,
        },
      ])('is $expected for a user with $name', async ({ identities, expected }) => {
        mockBypassOn(usedConnectorId, 'on');
        findUserSsoIdentityBySsoIdentityId.mockResolvedValue(found);
        findUserSsoIdentitiesByUserId.mockResolvedValue(identities);

        await expect(createVerification('bar@foo.com').shouldSkipMfa(mockUser, {})).resolves.toBe(
          expected
        );
        expect(findUserSsoIdentitiesByUserId).toHaveBeenCalledWith(mockUser.id);
      });
    });

    it.each([
      { stagedConnectorId: usedConnectorId, expected: true },
      { stagedConnectorId: 'on', expected: true },
      { stagedConnectorId: 'off', expected: false },
    ])(
      'is $expected while a link through $stagedConnectorId is staged',
      async ({ stagedConnectorId, expected }) => {
        mockBypassOn(usedConnectorId, 'on');
        findUserSsoIdentityBySsoIdentityId.mockResolvedValue(null);
        findUserSsoIdentitiesByUserId.mockResolvedValue([]);

        await expect(
          createVerification('bar@foo.com').shouldSkipMfa(mockUser, {
            enterpriseSsoIdentity: {
              identityId: 'sso-user-id',
              issuer,
              ssoConnectorId: stagedConnectorId,
              detail: {},
            },
          })
        ).resolves.toBe(expected);
      }
    );

    it('rejects when the linked connector cannot be loaded', async () => {
      const error = new RequestError({ code: 'connector.not_found', status: 404 });
      getSsoConnectorById
        .mockResolvedValueOnce(wellConfiguredSsoConnector)
        .mockRejectedValueOnce(error);
      findUserSsoIdentityBySsoIdentityId.mockResolvedValue(linkedThrough('linked'));

      await expect(
        createVerification('bar@foo.com').shouldSkipMfa(mockUser, {})
      ).rejects.toMatchError(error);
    });
  });
});

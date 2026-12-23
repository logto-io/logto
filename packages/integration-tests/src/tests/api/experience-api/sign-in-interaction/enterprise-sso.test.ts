import {
  InteractionEvent,
  MfaFactor,
  MfaPolicy,
  SignInIdentifier,
  SignInMode,
} from '@logto/schemas';
import { generateStandardId } from '@logto/shared';
import { authenticator } from 'otplib';

import {
  createUser,
  createUserMfaVerification,
  deleteUser,
  getUser,
  getUserSsoIdentity,
} from '#src/api/admin-user.js';
import { updateSignInExperience } from '#src/api/sign-in-experience.js';
import { SsoConnectorApi } from '#src/api/sso-connector.js';
import { initExperienceClient } from '#src/helpers/client.js';
import { setEmailConnector, setSmsConnector } from '#src/helpers/connector.js';
import { identifyWithEnterpriseSso } from '#src/helpers/experience/enterprise-sso-verification.js';
import { signInWithEnterpriseSso } from '#src/helpers/experience/index.js';
import {
  createTotp,
  finishSignIn,
  firstFactorAcr,
  initSignInWithAcr,
} from '#src/helpers/experience/sign-in-with-acr.js';
import {
  successfullyCreateAndVerifyTotp,
  successfullyVerifyTotp,
} from '#src/helpers/experience/totp-verification.js';
import {
  successfullySendVerificationCode,
  successfullyVerifyVerificationCode,
} from '#src/helpers/experience/verification-code.js';
import { expectRejects } from '#src/helpers/index.js';
import { OrganizationApiTest } from '#src/helpers/organization.js';
import {
  enableAllVerificationCodeSignInMethods,
  enableMandatoryMfaWithTotp,
  enableMfaWithTotpAndPolicy,
  resetMfaSettings,
} from '#src/helpers/sign-in-experience.js';
import { UserApiTest } from '#src/helpers/user.js';
import { devFeatureTest, generateEmail, generatePassword } from '#src/utils.js';

describe('enterprise sso sign-in and sign-up', () => {
  const ssoConnectorApi = new SsoConnectorApi();
  // Use a random domain that contains uppercase letters to test the case-insensitivity of email domain matching.
  const domain = 'Foo.com';
  const enterpriseSsoIdentityId = generateStandardId();
  const email = generateEmail(domain);
  const userApi = new UserApiTest();
  const mockTokenResponse = {
    id_token: 'mock-id-token',
    access_token: 'mock-access-token',
    scope: 'openid',
    expires_in: 3600,
  };
  const ENABLE_TOKEN_STORAGE = true;

  beforeAll(async () => {
    await ssoConnectorApi.createMockOidcConnector([domain], undefined, ENABLE_TOKEN_STORAGE);
    await updateSignInExperience({
      singleSignOnEnabled: true,
      signInMode: SignInMode.SignInAndRegister,
      signUp: { identifiers: [], password: false, verify: false },
    });
  });

  afterAll(async () => {
    await Promise.all([ssoConnectorApi.cleanUp(), userApi.cleanUp()]);
  });

  it('should successfully sign-up with enterprise sso and sync email and sync SSO profile on the next sign-in', async () => {
    if (!ssoConnectorApi.firstConnectorId) {
      throw new Error('SSO connector is not created');
    }

    const userId = await signInWithEnterpriseSso(
      ssoConnectorApi.firstConnectorId,
      {
        sub: enterpriseSsoIdentityId,
        email,
        email_verified: true,
        tokenResponse: mockTokenResponse,
      },
      true
    );

    const { primaryEmail } = await getUser(userId);
    expect(primaryEmail).toBe(email);

    const { ssoIdentity, tokenSecret } = await getUserSsoIdentity(
      userId,
      ssoConnectorApi.firstConnectorId
    );

    expect(ssoIdentity.identityId).toBe(enterpriseSsoIdentityId);
    expect(tokenSecret?.identityId).toBe(enterpriseSsoIdentityId);
    expect(tokenSecret?.ssoConnectorId).toBe(ssoConnectorApi.firstConnectorId);
    expect(tokenSecret?.metadata.scope).toBe(mockTokenResponse.scope);

    await signInWithEnterpriseSso(ssoConnectorApi.firstConnectorId, {
      sub: enterpriseSsoIdentityId,
      email,
      email_verified: true,
      name: 'John Doe',
      tokenResponse: {
        ...mockTokenResponse,
        scope: 'openid profile email',
      },
    });

    const { name } = await getUser(userId);
    expect(name).toBe('John Doe');

    // Should update the token set
    const { tokenSecret: updatedTokenSecret } = await getUserSsoIdentity(
      userId,
      ssoConnectorApi.firstConnectorId
    );
    expect(updatedTokenSecret?.metadata.scope).toBe('openid profile email');

    // Should delete the token set when the connector token storage is disabled
    await ssoConnectorApi.update(ssoConnectorApi.firstConnectorId, {
      enableTokenStorage: false,
    });

    const { tokenSecret: deletedTokenSecret } = await getUserSsoIdentity(
      userId,
      ssoConnectorApi.firstConnectorId
    );
    expect(deletedTokenSecret).toBeUndefined();

    await deleteUser(userId);
  });

  it('should successfully sign-in and link new enterprise sso identity', async () => {
    if (!ssoConnectorApi.firstConnectorId) {
      throw new Error('SSO connector is not created');
    }

    const primaryEmail = generateEmail(domain);
    const user = await createUser({ primaryEmail });

    const userId = await signInWithEnterpriseSso(ssoConnectorApi.firstConnectorId, {
      sub: enterpriseSsoIdentityId,
      email: primaryEmail,
      email_verified: true,
      name: 'John Doe',
    });

    expect(userId).toBe(user.id);

    const { name, ssoIdentities } = await getUser(userId, { withSsoIdentities: true });

    expect(name).toBe('John Doe');

    const enterpriseSsoIdentity = ssoIdentities?.find(
      (identity) => identity.identityId === enterpriseSsoIdentityId
    );

    expect(enterpriseSsoIdentity).toBeTruthy();
    expect(enterpriseSsoIdentity?.updatedAt).not.toBeNull();

    await deleteUser(userId);
  });

  describe('should not check mfa and profile fulfillment for the enterprise sso authentication flow', () => {
    const email = generateEmail(domain);
    const enterpriseSsoIdentityId = generateStandardId();
    const userIdMap = new Map<string, string>();

    beforeAll(async () => {
      await updateSignInExperience({
        signUp: { identifiers: [SignInIdentifier.Username], password: true, verify: false },
      });
      await enableMandatoryMfaWithTotp();
    });

    it('should successfully sign-up with enterprise sso without profile and mfa fulfillment', async () => {
      const userId = await signInWithEnterpriseSso(
        ssoConnectorApi.firstConnectorId!,
        {
          sub: enterpriseSsoIdentityId,
          email,
          email_verified: true,
        },
        true
      );

      userIdMap.set('ssoUser', userId);
    });

    it('should successfully sign-in with enterprise sso without mfa validation', async () => {
      const userId = userIdMap.get('ssoUser')!;

      await createUserMfaVerification(userId, MfaFactor.TOTP);

      await signInWithEnterpriseSso(ssoConnectorApi.firstConnectorId!, {
        sub: enterpriseSsoIdentityId,
        email,
        email_verified: true,
      });

      await deleteUser(userId);
    });
  });

  describe('should block email identifier from non-enterprise sso verifications if the SSO is enabled', () => {
    const password = generatePassword();

    beforeAll(async () => {
      await Promise.all([setEmailConnector(), setSmsConnector()]);
      await enableAllVerificationCodeSignInMethods();
    });

    it('should reject when trying to sign-in with email verification code', async () => {
      // Test with lowercase domain to ensure the domain matching is case-insensitive
      const email = generateEmail(domain.toLocaleLowerCase());
      const identifier = Object.freeze({ type: SignInIdentifier.Email, value: email });
      const client = await initExperienceClient();

      const { verificationId, code } = await successfullySendVerificationCode(client, {
        identifier,
        interactionEvent: InteractionEvent.Register,
      });

      await successfullyVerifyVerificationCode(client, {
        identifier,
        verificationId,
        code,
      });

      await expectRejects(
        client.identifyUser({
          verificationId,
        }),
        {
          code: `session.sso_enabled`,
          status: 422,
        }
      );
    });

    it('should reject when trying to sign-in with email password', async () => {
      const client = await initExperienceClient();
      // Test with uppercase domain to ensure the domain matching is case-insensitive
      const email = generateEmail(domain.toUpperCase());
      const identifier = Object.freeze({ type: SignInIdentifier.Email, value: email });
      const user = await userApi.create({ primaryEmail: email, password });

      const { verificationId } = await client.verifyPassword({
        identifier,
        password,
      });

      await expectRejects(
        client.identifyUser({
          verificationId,
        }),
        {
          code: `session.sso_enabled`,
          status: 422,
        }
      );

      await deleteUser(user.id);
    });
  });
});

const startSignIn = async (connectorId: string, identity: Record<string, unknown>) => {
  const client = await initExperienceClient();
  await identifyWithEnterpriseSso(client, connectorId, identity);
  return client;
};

describe('enterprise sso connector mfa bypass on sign-in', () => {
  const ssoConnectorApi = new SsoConnectorApi();
  const organizationApi = new OrganizationApiTest();
  const userApi = new UserApiTest();
  const domain = 'sso-mfa-bypass.com';
  const mfaRequired = { code: 'session.mfa.require_mfa_verification', status: 403 };

  const createConnector = async (bypassMfa: boolean) => {
    // Every mock OIDC connector has the same issuer.
    const { id } = await ssoConnectorApi.createMockOidcConnector(
      [domain],
      undefined,
      undefined,
      bypassMfa
    );
    return id;
  };

  const joinOrganization = async (userId: string, isMfaRequired: boolean) => {
    const { id } = await organizationApi.create({ name: 'Foo', isMfaRequired });
    await organizationApi.addUsers(id, [userId]);
  };

  /** Reset the MFA settings and create a user whose SSO identity is linked through the connector. */
  const createLinkedUser = async (connectorId: string) => {
    await resetMfaSettings();
    const email = generateEmail(domain);
    const identity = { sub: generateStandardId(), email, email_verified: true };
    const { id: userId } = await userApi.create({ primaryEmail: email });
    await signInWithEnterpriseSso(connectorId, identity);
    return { userId, identity };
  };

  beforeAll(async () => {
    await updateSignInExperience({
      singleSignOnEnabled: true,
      signUp: { identifiers: [], password: false, verify: false },
    });
  });

  afterEach(async () => {
    await Promise.all([ssoConnectorApi.cleanUp(), organizationApi.cleanUp(), userApi.cleanUp()]);
  });

  afterAll(async () => {
    await resetMfaSettings();
  });

  it.each(Object.values(MfaPolicy))(
    'should sign in without mfa under the %s policy when bypass is on',
    async (policy) => {
      const connectorId = await createConnector(true);
      const { userId, identity } = await createLinkedUser(connectorId);
      await joinOrganization(userId, true);
      await enableMfaWithTotpAndPolicy(policy);

      await expect(signInWithEnterpriseSso(connectorId, identity)).resolves.toBe(userId);
      await createUserMfaVerification(userId, MfaFactor.TOTP);
      await expect(signInWithEnterpriseSso(connectorId, identity)).resolves.toBe(userId);
    }
  );

  it('should ask for a first factor when acr_values is requested and bypass is on', async () => {
    const connectorId = await createConnector(true);
    const { userId, identity } = await createLinkedUser(connectorId);
    await createTotp(userId);
    await enableMfaWithTotpAndPolicy(MfaPolicy.Mandatory);

    const client = await initSignInWithAcr(firstFactorAcr);
    await identifyWithEnterpriseSso(client, connectorId, identity);
    await expectRejects(client.submitInteraction(), {
      code: 'session.step_up.require_verification',
      status: 403,
    });
  });

  devFeatureTest.describe('bypass off', () => {
    it('should challenge a user who has a factor', async () => {
      const connectorId = await createConnector(false);
      const { userId, identity } = await createLinkedUser(connectorId);
      const secret = await createTotp(userId);
      await enableMfaWithTotpAndPolicy(MfaPolicy.NoPrompt);

      const client = await startSignIn(connectorId, identity);
      await expectRejects(client.submitInteraction(), mfaRequired);
      // Neither a second submission nor a new factor gets past the challenge.
      await expectRejects(client.submitInteraction(), mfaRequired);
      const newFactorId = await successfullyCreateAndVerifyTotp(client);
      await expectRejects(client.bindMfa(MfaFactor.TOTP, newFactorId), mfaRequired);

      await successfullyVerifyTotp(client, { code: authenticator.generate(secret) });
      await expect(finishSignIn(client)).resolves.toHaveProperty('sub', userId);
    });

    it.each([
      { policy: MfaPolicy.Mandatory, organizationRequiresMfa: false },
      { policy: MfaPolicy.NoPrompt, organizationRequiresMfa: true },
    ])(
      'should require enrollment with $policy policy, organization requirement: $organizationRequiresMfa',
      async ({ policy, organizationRequiresMfa }) => {
        const connectorId = await createConnector(false);
        const { userId, identity } = await createLinkedUser(connectorId);
        await joinOrganization(userId, organizationRequiresMfa);
        await enableMfaWithTotpAndPolicy(policy);

        const client = await startSignIn(connectorId, identity);
        await expectRejects(client.submitInteraction(), { code: 'user.missing_mfa', status: 422 });

        const verificationId = await successfullyCreateAndVerifyTotp(client);
        await client.bindMfa(MfaFactor.TOTP, verificationId);
        await expect(finishSignIn(client)).resolves.toHaveProperty('sub', userId);
      }
    );

    it('should show the skippable prompt with an optional policy', async () => {
      const connectorId = await createConnector(false);
      const { userId, identity } = await createLinkedUser(connectorId);
      await enableMfaWithTotpAndPolicy(MfaPolicy.PromptAtSignInAndSignUp);

      const client = await startSignIn(connectorId, identity);
      await expectRejects(client.submitInteraction(), { code: 'user.suggest_mfa', status: 422 });

      await client.skipMfaBinding();
      await expect(finishSignIn(client)).resolves.toHaveProperty('sub', userId);
    });

    it('should sign in when the tenant has no mfa factors', async () => {
      const connectorId = await createConnector(false);
      const { userId, identity } = await createLinkedUser(connectorId);

      await expect(signInWithEnterpriseSso(connectorId, identity)).resolves.toBe(userId);
    });

    it('should link an account by email only after mfa passes', async () => {
      const connectorId = await createConnector(false);
      const primaryEmail = generateEmail(domain);
      const { id: userId } = await userApi.create({ primaryEmail });
      const secret = await createTotp(userId);
      await enableMfaWithTotpAndPolicy(MfaPolicy.Mandatory);

      const client = await startSignIn(connectorId, {
        sub: generateStandardId(),
        email: primaryEmail,
        email_verified: true,
      });
      await expectRejects(client.submitInteraction(), mfaRequired);
      await expect(getUser(userId, { withSsoIdentities: true })).resolves.toHaveProperty(
        'ssoIdentities',
        []
      );

      await successfullyVerifyTotp(client, { code: authenticator.generate(secret) });
      await expect(finishSignIn(client)).resolves.toHaveProperty('sub', userId);
      const { ssoIdentities } = await getUser(userId, { withSsoIdentities: true });
      expect(ssoIdentities).toHaveLength(1);
    });

    it.each([
      { used: true, linked: true },
      { used: true, linked: false },
      { used: false, linked: true },
      { used: false, linked: false },
    ])(
      'should apply both connectors of one issuer, used: $used, linked: $linked',
      async ({ used, linked }) => {
        const [usedConnectorId, linkedConnectorId] = await Promise.all([
          createConnector(used),
          createConnector(linked),
        ]);
        const { userId, identity } = await createLinkedUser(linkedConnectorId);
        await createTotp(userId);
        await enableMfaWithTotpAndPolicy(MfaPolicy.Mandatory);

        const client = await startSignIn(usedConnectorId, identity);
        await (used && linked
          ? expect(client.submitInteraction()).resolves.toHaveProperty('redirectTo')
          : expectRejects(client.submitInteraction(), mfaRequired));
      }
    );

    it('should apply a changed setting to an ongoing interaction', async () => {
      const connectorId = await createConnector(true);
      const { userId, identity } = await createLinkedUser(connectorId);
      await createTotp(userId);
      await enableMfaWithTotpAndPolicy(MfaPolicy.Mandatory);

      const client = await startSignIn(connectorId, identity);
      await ssoConnectorApi.update(connectorId, { bypassMfa: false });
      await expectRejects(client.submitInteraction(), mfaRequired);
    });
  });
});

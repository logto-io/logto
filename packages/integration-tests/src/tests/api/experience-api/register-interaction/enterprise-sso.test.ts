import {
  ConnectorType,
  InteractionEvent,
  MfaFactor,
  MfaPolicy,
  SignInIdentifier,
} from '@logto/schemas';
import { generateStandardId } from '@logto/shared';

import { mockSocialConnectorId } from '#src/__mocks__/connectors-mock.js';
import { deleteUser } from '#src/api/admin-user.js';
import { updateSignInExperience } from '#src/api/sign-in-experience.js';
import { SsoConnectorApi } from '#src/api/sso-connector.js';
import { initExperienceClient } from '#src/helpers/client.js';
import {
  clearConnectorsByTypes,
  setEmailConnector,
  setSocialConnector,
} from '#src/helpers/connector.js';
import { identifyWithEnterpriseSso } from '#src/helpers/experience/enterprise-sso-verification.js';
import { finishSignIn } from '#src/helpers/experience/sign-in-with-acr.js';
import {
  successfullyCreateSocialVerification,
  successfullyVerifySocialAuthorization,
} from '#src/helpers/experience/social-verification.js';
import { successfullyCreateAndVerifyTotp } from '#src/helpers/experience/totp-verification.js';
import {
  successfullySendVerificationCode,
  successfullyVerifyVerificationCode,
} from '#src/helpers/experience/verification-code.js';
import { expectRejects } from '#src/helpers/index.js';
import { OrganizationApiTest } from '#src/helpers/organization.js';
import { enableMfaWithTotpAndPolicy, resetMfaSettings } from '#src/helpers/sign-in-experience.js';
import { UserApiTest } from '#src/helpers/user.js';
import { devFeatureTest, generateEmail } from '#src/utils.js';

describe('should reject the email registration if the email domain is enabled for SSO only', () => {
  const ssoConnectorApi = new SsoConnectorApi();
  const domain = 'foo.com';
  const email = generateEmail(domain);
  const userApi = new UserApiTest();
  const identifier = Object.freeze({ type: SignInIdentifier.Email, value: email });

  beforeAll(async () => {
    await Promise.all([setEmailConnector(), ssoConnectorApi.createMockOidcConnector([domain])]);
    await updateSignInExperience({
      singleSignOnEnabled: true,
      signUp: { identifiers: [SignInIdentifier.Email], password: false, verify: true },
    });
  });

  afterAll(async () => {
    await Promise.all([ssoConnectorApi.cleanUp(), userApi.cleanUp()]);
  });

  it('should block email verification code registration', async () => {
    const client = await initExperienceClient({
      interactionEvent: InteractionEvent.Register,
    });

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

  it('should block email profile update', async () => {
    const client = await initExperienceClient({
      interactionEvent: InteractionEvent.Register,
    });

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
      client.updateProfile({
        type: SignInIdentifier.Email,
        verificationId,
      }),
      {
        code: `session.sso_enabled`,
        status: 422,
      }
    );
  });

  describe('social register and link account', () => {
    const connectorIdMap = new Map<string, string>();
    const state = 'state';
    const redirectUri = 'http://localhost:3000';
    const socialUserId = generateStandardId();

    beforeAll(async () => {
      await clearConnectorsByTypes([ConnectorType.Social]);
      const { id: socialConnectorId } = await setSocialConnector();
      connectorIdMap.set(mockSocialConnectorId, socialConnectorId);
    });

    afterAll(async () => {
      await clearConnectorsByTypes([ConnectorType.Social]);
    });

    it('should block social register with SSO only email identifier', async () => {
      const connectorId = connectorIdMap.get(mockSocialConnectorId)!;
      const client = await initExperienceClient({
        interactionEvent: InteractionEvent.Register,
      });

      const { verificationId } = await successfullyCreateSocialVerification(client, connectorId, {
        redirectUri,
        state,
      });

      await successfullyVerifySocialAuthorization(client, connectorId, {
        verificationId,
        connectorData: {
          state,
          redirectUri,
          code: 'fake_code',
          userId: socialUserId,
          email,
        },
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

    it('should block social link email with SSO only email identifier', async () => {
      const connectorId = connectorIdMap.get(mockSocialConnectorId)!;
      const client = await initExperienceClient({
        interactionEvent: InteractionEvent.Register,
      });

      const { verificationId } = await successfullyCreateSocialVerification(client, connectorId, {
        redirectUri,
        state,
      });

      await successfullyVerifySocialAuthorization(client, connectorId, {
        verificationId,
        connectorData: {
          state,
          redirectUri,
          code: 'fake_code',
          userId: socialUserId,
        },
      });

      await expectRejects(client.identifyUser({ verificationId }), {
        code: 'user.missing_profile',
        status: 422,
      });

      const { code, verificationId: emailVerificationId } = await successfullySendVerificationCode(
        client,
        {
          identifier,
          interactionEvent: InteractionEvent.Register,
        }
      );

      await successfullyVerifyVerificationCode(client, {
        identifier,
        verificationId: emailVerificationId,
        code,
      });

      await expectRejects(
        client.updateProfile({
          type: SignInIdentifier.Email,
          verificationId: emailVerificationId,
        }),
        {
          code: `session.sso_enabled`,
          status: 422,
        }
      );
    });
  });
});

describe('enterprise sso connector mfa bypass on registration', () => {
  const ssoConnectorApi = new SsoConnectorApi();
  const organizationApi = new OrganizationApiTest();
  const domain = 'sso-mfa-bypass-register.com';

  /** Register a user who joins an organization through the connector. */
  const startRegistration = async (bypassMfa: boolean, isMfaRequired = false) => {
    const { id } = await ssoConnectorApi.createMockOidcConnector(
      [domain],
      undefined,
      undefined,
      bypassMfa
    );
    const organization = await organizationApi.create({ name: 'Foo', isMfaRequired });
    await organizationApi.jit.ssoConnectors.add(organization.id, [id]);
    const client = await initExperienceClient({ interactionEvent: InteractionEvent.Register });
    await identifyWithEnterpriseSso(client, id, {
      sub: generateStandardId(),
      email: generateEmail(domain),
      email_verified: true,
    });
    return client;
  };

  const finishRegistration = async (client: Awaited<ReturnType<typeof startRegistration>>) => {
    const { sub } = await finishSignIn(client);
    await deleteUser(sub);
  };

  beforeAll(async () => {
    await updateSignInExperience({
      singleSignOnEnabled: true,
      signUp: { identifiers: [], password: false, verify: false },
    });
  });

  afterEach(async () => {
    await Promise.all([ssoConnectorApi.cleanUp(), organizationApi.cleanUp()]);
  });

  afterAll(async () => {
    await resetMfaSettings();
  });

  it.each(Object.values(MfaPolicy))(
    'should register without mfa under the %s policy when bypass is on',
    async (policy) => {
      await enableMfaWithTotpAndPolicy(policy);

      await finishRegistration(await startRegistration(true, true));
    }
  );

  devFeatureTest.describe('bypass off', () => {
    it.each([
      { policy: MfaPolicy.Mandatory, organizationRequiresMfa: false },
      { policy: MfaPolicy.NoPrompt, organizationRequiresMfa: true },
    ])(
      'should require enrollment with $policy policy, organization requirement: $organizationRequiresMfa',
      async ({ policy, organizationRequiresMfa }) => {
        await enableMfaWithTotpAndPolicy(policy);

        const client = await startRegistration(false, organizationRequiresMfa);
        await expectRejects(client.submitInteraction(), { code: 'user.missing_mfa', status: 422 });

        const verificationId = await successfullyCreateAndVerifyTotp(client);
        await client.bindMfa(MfaFactor.TOTP, verificationId);
        await finishRegistration(client);
      }
    );

    it('should show the skippable prompt with an optional policy', async () => {
      await enableMfaWithTotpAndPolicy(MfaPolicy.PromptAtSignInAndSignUp);

      const client = await startRegistration(false);
      await expectRejects(client.submitInteraction(), { code: 'user.suggest_mfa', status: 422 });

      await client.skipMfaBinding();
      await finishRegistration(client);
    });

    it('should register when the tenant has no mfa factors', async () => {
      await resetMfaSettings();

      await finishRegistration(await startRegistration(false));
    });
  });
});

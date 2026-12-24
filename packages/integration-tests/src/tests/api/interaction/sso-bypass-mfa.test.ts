import { MfaFactor, MfaPolicy } from '@logto/schemas';
import { generateStandardId } from '@logto/shared';

import { createUserMfaVerification, deleteUser, getUser } from '#src/api/admin-user.js';
import api from '#src/api/api.js';
import type { RedirectResponse } from '#src/api/interaction.js';
import { updateSignInExperience } from '#src/api/sign-in-experience.js';
import { SsoConnectorApi } from '#src/api/sso-connector.js';
import type MockClient from '#src/client/index.js';
import { initClient, initExperienceClient, processSession } from '#src/helpers/client.js';
import { identifyWithEnterpriseSso } from '#src/helpers/experience/enterprise-sso-verification.js';
import { expectRejects } from '#src/helpers/index.js';
import { enableMfaWithTotpAndPolicy, resetMfaSettings } from '#src/helpers/sign-in-experience.js';
import { UserApiTest } from '#src/helpers/user.js';
import { devFeatureTest, generateEmail } from '#src/utils.js';

const domain = 'legacy-sso-bypass-mfa.com';
const refused = { code: 'user.sign_in_method_not_enabled', status: 422 };
const userNotFound = { code: 'user.identity_not_exist', status: 422 };

const generateIdentity = (email = generateEmail(domain)) => ({
  sub: generateStandardId(),
  email,
  email_verified: true,
});

const post = async (client: MockClient, path: string, json?: Record<string, unknown>) =>
  api
    .post(`interaction/single-sign-on/${path}`, {
      headers: { cookie: client.interactionCookie },
      json,
    })
    .json<RedirectResponse>();

const authenticate = async (
  client: MockClient,
  connectorId: string,
  identity: Record<string, unknown>
) => {
  await post(client, `${connectorId}/authorization-url`, {
    state: 'state',
    redirectUri: 'http://localhost:3000',
  });

  return post(client, `${connectorId}/authentication`, identity);
};

const register = async (client: MockClient, connectorId: string) =>
  post(client, `${connectorId}/registration`);

const signIn = async (connectorId: string, identity: Record<string, unknown>) => {
  const client = await initClient();
  const { redirectTo } = await authenticate(client, connectorId, identity);

  return processSession(client, redirectTo);
};

const getUserState = async (userId: string) => {
  const { name, lastSignInAt, ssoIdentities } = await getUser(userId, {
    withSsoIdentities: true,
  });
  return { name, lastSignInAt, ssoIdentities };
};

describe('legacy enterprise SSO with the bypass MFA setting', () => {
  const ssoConnectorApi = new SsoConnectorApi();
  const userApi = new UserApiTest();

  // Every mock OIDC connector has the same issuer.
  const createConnector = async (bypassMfa: boolean) => {
    const { id } = await ssoConnectorApi.createMockOidcConnector(
      [domain],
      undefined,
      undefined,
      bypassMfa
    );
    return id;
  };

  /** Create a user with a factor, and link an SSO identity through the connector if there is one. */
  const createUser = async (linkedConnectorId?: string) => {
    const identity = generateIdentity();
    const { id: userId } = await userApi.create({ primaryEmail: identity.email });
    await createUserMfaVerification(userId, MfaFactor.TOTP);

    if (linkedConnectorId) {
      await signIn(linkedConnectorId, identity);
    }

    return { userId, identity };
  };

  beforeAll(async () => {
    await updateSignInExperience({
      singleSignOnEnabled: true,
      signUp: { identifiers: [], password: false, verify: false },
    });
    await enableMfaWithTotpAndPolicy(MfaPolicy.Mandatory);
  });

  afterEach(async () => {
    await Promise.all([ssoConnectorApi.cleanUp(), userApi.cleanUp()]);
  });

  afterAll(async () => {
    await resetMfaSettings();
  });

  it('should link by email, then sign in, when bypass is on', async () => {
    const [connectorId, anotherConnectorId] = await Promise.all([
      createConnector(true),
      createConnector(true),
    ]);
    const { userId, identity } = await createUser();

    await expect(signIn(connectorId, identity)).resolves.toBe(userId);
    await expect(signIn(connectorId, { ...identity, name: 'Foo' })).resolves.toBe(userId);
    await expect(signIn(anotherConnectorId, identity)).resolves.toBe(userId);
    // Another identity of the same issuer
    await expect(signIn(anotherConnectorId, generateIdentity(identity.email))).resolves.toBe(
      userId
    );

    const { name, ssoIdentities } = await getUserState(userId);
    expect(name).toBe('Foo');
    expect(ssoIdentities).toHaveLength(2);
  });

  it('should register when bypass is on', async () => {
    const connectorId = await createConnector(true);
    const identity = generateIdentity();
    const client = await initClient();

    await expectRejects(authenticate(client, connectorId, identity), userNotFound);
    const { redirectTo } = await register(client, connectorId);
    const userId = await processSession(client, redirectTo);

    await expect(getUser(userId)).resolves.toHaveProperty('primaryEmail', identity.email);
    await deleteUser(userId);
  });

  devFeatureTest.describe('bypass off', () => {
    it('should refuse a linked identity when the connector used has bypass off', async () => {
      const connectorId = await createConnector(true);
      const { userId, identity } = await createUser(connectorId);
      const state = await getUserState(userId);
      await ssoConnectorApi.update(connectorId, { bypassMfa: false });

      const client = await initClient();
      await expectRejects(authenticate(client, connectorId, { ...identity, name: 'Foo' }), refused);
      await expect(getUserState(userId)).resolves.toEqual(state);
    });

    it('should not link by email when the connector used has bypass off', async () => {
      const connectorId = await createConnector(false);
      const { userId, identity } = await createUser();
      const state = await getUserState(userId);

      await expectRejects(authenticate(await initClient(), connectorId, identity), refused);
      await expect(getUserState(userId)).resolves.toEqual(state);
    });

    it('should not register when the connector used has bypass off', async () => {
      const [connectorId, anotherConnectorId] = await Promise.all([
        createConnector(false),
        createConnector(true),
      ]);
      const identity = generateIdentity();
      const client = await initClient();
      const sessionNotFound = { code: 'session.connector_session_not_found', status: 400 };

      await expectRejects(authenticate(client, connectorId, identity), refused);
      await expectRejects(register(client, connectorId), sessionNotFound);

      // The result of another connector doesn't count for this one.
      await expectRejects(authenticate(client, anotherConnectorId, identity), userNotFound);
      await expectRejects(register(client, connectorId), sessionNotFound);
    });

    it('should apply a changed setting to an ongoing registration', async () => {
      const connectorId = await createConnector(true);
      const identity = generateIdentity();
      const client = await initClient();
      await expectRejects(authenticate(client, connectorId, identity), userNotFound);

      await ssoConnectorApi.update(connectorId, { bypassMfa: false });
      await expectRejects(register(client, connectorId), refused);

      // The email is still free, so the refused request didn't create a user.
      await ssoConnectorApi.update(connectorId, { bypassMfa: true });
      const { redirectTo } = await register(client, connectorId);
      await deleteUser(await processSession(client, redirectTo));
    });

    it.each(
      [
        { used: true, linked: true },
        { used: true, linked: false },
        { used: false, linked: true },
      ].flatMap((settings) => [
        { ...settings, isFirstLink: false },
        { ...settings, isFirstLink: true },
      ])
    )(
      'should agree with the Experience API, used: $used, linked: $linked, first link: $isFirstLink',
      async ({ used, linked, isFirstLink }) => {
        const isAllowed = used && linked;
        const [usedConnectorId, linkedConnectorId] = await Promise.all([
          createConnector(true),
          createConnector(true),
        ]);
        const [legacyUser, experienceUser] = await Promise.all([
          createUser(linkedConnectorId),
          createUser(linkedConnectorId),
        ]);
        const state = await getUserState(legacyUser.userId);
        await Promise.all([
          ssoConnectorApi.update(usedConnectorId, { bypassMfa: used }),
          ssoConnectorApi.update(linkedConnectorId, { bypassMfa: linked }),
        ]);
        const getIdentity = ({ identity }: typeof legacyUser) => ({
          ...(isFirstLink ? generateIdentity(identity.email) : identity),
          name: 'Foo',
        });

        const legacyClient = await initClient();
        const legacyResult = authenticate(legacyClient, usedConnectorId, getIdentity(legacyUser));
        if (isAllowed) {
          await expect(legacyResult).resolves.toHaveProperty('redirectTo');
        } else {
          await expectRejects(legacyResult, refused);
          await expect(getUserState(legacyUser.userId)).resolves.toEqual(state);
        }

        const experienceClient = await initExperienceClient();
        await identifyWithEnterpriseSso(
          experienceClient,
          usedConnectorId,
          getIdentity(experienceUser)
        );
        const experienceResult = experienceClient.submitInteraction();
        await (isAllowed
          ? expect(experienceResult).resolves.toHaveProperty('redirectTo')
          : expectRejects(experienceResult, {
              code: 'session.mfa.require_mfa_verification',
              status: 403,
            }));
      }
    );
  });
});

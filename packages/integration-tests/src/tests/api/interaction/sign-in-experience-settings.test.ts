import { ConnectorType, InteractionEvent, MissingProfile, SignInIdentifier } from '@logto/schemas';
import { generateStandardId } from '@logto/shared';

import { deleteUser, getUser, getUsers } from '#src/api/admin-user.js';
import api from '#src/api/api.js';
import { type RedirectResponse } from '#src/api/interaction.js';
import { updateSignInExperience } from '#src/api/sign-in-experience.js';
import { SsoConnectorApi } from '#src/api/sso-connector.js';
import type MockClient from '#src/client/index.js';
import { initClient, processSession } from '#src/helpers/client.js';
import {
  clearConnectorsByTypes,
  setEmailConnector,
  setSocialConnector,
} from '#src/helpers/connector.js';
import { expectRejects, readConnectorMessage } from '#src/helpers/index.js';
import {
  disableCaptcha,
  enableAllPasswordSignInMethods,
  enableCaptcha,
} from '#src/helpers/sign-in-experience.js';
import { generateNewUserProfile, UserApiTest } from '#src/helpers/user.js';
import { generateEmail, generatePassword, generateUsername } from '#src/utils.js';

const authorizationPayload = { state: 'state', redirectUri: 'http://localhost:3000' };

const legacyApi = (client: MockClient) =>
  api.extend({ headers: { cookie: client.interactionCookie } });

const startLegacySignIn = async (identifier: Record<string, string>) => {
  const client = await initClient();
  await legacyApi(client).put('interaction', {
    json: { event: InteractionEvent.SignIn, identifier },
  });

  return client;
};

const startLegacyRegistration = async (profile: Record<string, string>) => {
  const client = await initClient();
  await legacyApi(client).put('interaction', {
    json: { event: InteractionEvent.Register, profile },
  });

  return client;
};

const verifyEmail = async (client: MockClient, email: string) => {
  await legacyApi(client).post('interaction/verification/verification-code', { json: { email } });
  const { code } = await readConnectorMessage('Email');
  await legacyApi(client).patch('interaction/identifiers', {
    json: { email, verificationCode: code },
  });
};

const submitLegacyInteraction = async (client: MockClient) =>
  legacyApi(client).post('interaction/submit').json<RedirectResponse>();

const completeLegacyInteraction = async (client: MockClient) => {
  const { redirectTo } = await submitLegacyInteraction(client);

  return processSession(client, redirectTo);
};

const startSocialSignIn = async (connectorId: string, socialUserId: string) => {
  const client = await initClient();
  await legacyApi(client).put('interaction', { json: { event: InteractionEvent.SignIn } });
  await legacyApi(client).post('interaction/verification/social-authorization-uri', {
    json: { connectorId, ...authorizationPayload },
  });
  await legacyApi(client).patch('interaction/identifiers', {
    json: { connectorId, connectorData: { code: 'code', userId: socialUserId } },
  });

  return client;
};

const startSso = async (connectorId = '') => {
  const path = `interaction/single-sign-on/${connectorId}`;
  const client = await initClient();
  await legacyApi(client).post(`${path}/authorization-url`, { json: authorizationPayload });

  return { client, path };
};

const registerWithSso = async (connectorId: string | undefined, email: string) => {
  const { client, path } = await startSso(connectorId);
  await expectRejects(
    legacyApi(client).post(`${path}/authentication`, {
      json: { sub: generateStandardId(), email, email_verified: true },
    }),
    { code: 'user.identity_not_exist', status: 422 }
  );
  const { redirectTo } = await legacyApi(client)
    .post(`${path}/registration`)
    .json<RedirectResponse>();

  return processSession(client, redirectTo);
};

describe('legacy interaction CAPTCHA check', () => {
  const captchaRequiredError = { code: 'session.captcha_required', status: 422 };
  const { username, password } = generateNewUserProfile({ username: true, password: true });
  const userApi = new UserApiTest();
  const ssoConnectorApi = new SsoConnectorApi();

  beforeAll(async () => {
    await clearConnectorsByTypes([ConnectorType.Email, ConnectorType.Social]);
    await setEmailConnector();
    await ssoConnectorApi.createMockOidcConnector(['legacy-captcha-sso.com']);
    await enableAllPasswordSignInMethods({
      identifiers: [SignInIdentifier.Username],
      password: true,
      verify: false,
    });
    await userApi.create({ username, password });
    await enableCaptcha();
  });

  afterAll(async () => {
    await disableCaptcha();
    await clearConnectorsByTypes([ConnectorType.Email, ConnectorType.Social]);
    await Promise.all([ssoConnectorApi.cleanUp(), userApi.cleanUp()]);
  });

  it('should refuse to sign in with a password', async () => {
    await expectRejects(startLegacySignIn({ username, password }), captchaRequiredError);
  });

  it('should refuse to register', async () => {
    const profile = { username: generateUsername(), password: generatePassword() };
    const client = await startLegacyRegistration(profile);

    await expectRejects(submitLegacyInteraction(client), captchaRequiredError);
    await expect(
      getUsers(new URLSearchParams({ 'search.username': profile.username }))
    ).resolves.toHaveLength(0);
  });

  it('should refuse other methods after starting single sign-on', async () => {
    const { client } = await startSso(ssoConnectorApi.firstConnectorId);

    await expectRejects(
      legacyApi(client).patch('interaction/identifiers', { json: { username, password } }),
      captchaRequiredError
    );
    await expectRejects(
      legacyApi(client).post('interaction/verification/verification-code', {
        json: { email: generateEmail() },
      }),
      captchaRequiredError
    );
  });

  it('should skip CAPTCHA for social', async () => {
    const { id: connectorId } = await setSocialConnector();
    const socialUserId = generateStandardId();

    const registerClient = await startSocialSignIn(connectorId, socialUserId);
    await expectRejects(submitLegacyInteraction(registerClient), {
      code: 'user.identity_not_exist',
      status: 422,
    });
    await legacyApi(registerClient).put('interaction/event', {
      json: { event: InteractionEvent.Register },
    });
    await legacyApi(registerClient).put('interaction/profile', {
      json: { connectorId, username: generateUsername() },
    });
    const userId = await completeLegacyInteraction(registerClient);

    const signInClient = await startSocialSignIn(connectorId, socialUserId);
    await expect(completeLegacyInteraction(signInClient)).resolves.toBe(userId);

    await deleteUser(userId);
  });

  it('should skip CAPTCHA for single sign-on', async () => {
    const userId = await registerWithSso(ssoConnectorApi.firstConnectorId, generateEmail());

    await deleteUser(userId);
  });
});

describe('legacy interaction secondary identifiers check', () => {
  const userApi = new UserApiTest();

  beforeAll(async () => {
    await clearConnectorsByTypes([ConnectorType.Email]);
    await setEmailConnector();
    await enableAllPasswordSignInMethods({
      identifiers: [SignInIdentifier.Username],
      password: true,
      verify: true,
      secondaryIdentifiers: [{ identifier: SignInIdentifier.Email, verify: true }],
    });
  });

  afterAll(async () => {
    await userApi.cleanUp();
  });

  it('should refuse to register without a secondary identifier', async () => {
    const client = await startLegacyRegistration({
      username: generateUsername(),
      password: generatePassword(),
    });

    await expectRejects<{ missingProfile: MissingProfile[] }>(submitLegacyInteraction(client), {
      code: 'user.missing_profile',
      status: 422,
      expectData: ({ missingProfile }) => {
        expect(missingProfile).toEqual([MissingProfile.email]);
      },
    });
  });

  it('should sign in an existing user without a secondary identifier', async () => {
    const { username, password } = generateNewUserProfile({ username: true, password: true });
    const { id } = await userApi.create({ username, password });
    const client = await startLegacySignIn({ username, password });

    await expect(completeLegacyInteraction(client)).resolves.toBe(id);
  });
});

describe('legacy interaction email blocklist check', () => {
  const emailNotAllowedError = {
    code: 'session.email_blocklist.email_not_allowed',
    status: 422,
  };
  const blockedDomain = 'legacy-blocked.com';
  const userApi = new UserApiTest();
  const ssoConnectorApi = new SsoConnectorApi();

  beforeAll(async () => {
    await clearConnectorsByTypes([ConnectorType.Email]);
    await setEmailConnector();
    await ssoConnectorApi.createMockOidcConnector(['legacy-sso.com']);
    await enableAllPasswordSignInMethods({
      identifiers: [SignInIdentifier.Email],
      password: true,
      verify: true,
    });
    await updateSignInExperience({
      emailBlocklistPolicy: { customBlocklist: [`@${blockedDomain}`] },
    });
  });

  afterAll(async () => {
    await updateSignInExperience({ emailBlocklistPolicy: {} });
    await Promise.all([ssoConnectorApi.cleanUp(), userApi.cleanUp()]);
  });

  it('should refuse to register with a blocked email', async () => {
    const email = generateEmail(blockedDomain);
    const client = await initClient();
    await legacyApi(client).put('interaction', { json: { event: InteractionEvent.Register } });
    await verifyEmail(client, email);
    await legacyApi(client).put('interaction/profile', {
      json: { email, password: generatePassword() },
    });

    await expectRejects(submitLegacyInteraction(client), emailNotAllowedError);
  });

  it('should refuse to register through SSO with a blocked email', async () => {
    const email = generateEmail(blockedDomain);

    await expectRejects(
      registerWithSso(ssoConnectorApi.firstConnectorId, email),
      emailNotAllowedError
    );
    await expect(
      getUsers(new URLSearchParams({ 'search.primaryEmail': email }))
    ).resolves.toHaveLength(0);
  });

  it('should refuse to add a blocked email to an existing user, then add an allowed one', async () => {
    const { username, password } = generateNewUserProfile({ username: true, password: true });
    const { id } = await userApi.create({ username, password });
    const client = await startLegacySignIn({ username, password });

    const blockedEmail = generateEmail(blockedDomain);
    await verifyEmail(client, blockedEmail);
    await legacyApi(client).patch('interaction/profile', { json: { email: blockedEmail } });
    await expectRejects(submitLegacyInteraction(client), emailNotAllowedError);
    await expect(getUser(id)).resolves.toHaveProperty('primaryEmail', null);

    const email = generateEmail();
    await verifyEmail(client, email);
    await legacyApi(client).patch('interaction/profile', { json: { email } });
    await expect(completeLegacyInteraction(client)).resolves.toBe(id);
    await expect(getUser(id)).resolves.toHaveProperty('primaryEmail', email);
  });

  it('should sign in an existing user whose email is blocked', async () => {
    const primaryEmail = generateEmail(blockedDomain);
    const password = generatePassword();
    const { id } = await userApi.create({ primaryEmail, password });
    const client = await startLegacySignIn({ email: primaryEmail, password });

    await expect(completeLegacyInteraction(client)).resolves.toBe(id);
  });
});

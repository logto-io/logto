import { InteractionEvent, LogtoActionKey, SignInIdentifier } from '@logto/schemas';
import { generateStandardId } from '@logto/shared';
import { trySafe } from '@silverhand/essentials';

import { deleteUser } from '#src/api/admin-user.js';
import api from '#src/api/api.js';
import type { RedirectResponse } from '#src/api/interaction.js';
import { deleteAction, updateAction, upsertAction } from '#src/api/logto-config.js';
import { SsoConnectorApi } from '#src/api/sso-connector.js';
import type MockClient from '#src/client/index.js';
import { initClient, processSession } from '#src/helpers/client.js';
import { expectRejects } from '#src/helpers/index.js';
import { enableAllPasswordSignInMethods } from '#src/helpers/sign-in-experience.js';
import { generateNewUserProfile, UserApiTest } from '#src/helpers/user.js';
import { generateEmail } from '#src/utils.js';

const key = LogtoActionKey.PreRegister;
const registrationDenied = { code: 'action.registration_denied', status: 422 };

const startLegacyInteraction = async (json: Record<string, unknown>) => {
  const client = await initClient();
  const response = await api.put('interaction', {
    headers: { cookie: client.interactionCookie },
    json,
  });
  client.mergeRawCookies(response.headers.getSetCookie());

  return client;
};

const submitAndGetUserId = async (client: MockClient, path = 'interaction/submit') => {
  const { redirectTo } = await api
    .post(path, { headers: { cookie: client.interactionCookie } })
    .json<RedirectResponse>();

  return processSession(client, redirectTo);
};

describe('legacy interaction with the Pre-register action', () => {
  const userApi = new UserApiTest();
  const ssoConnectorApi = new SsoConnectorApi();
  const domain = 'pre-register.io';

  beforeAll(async () => {
    await enableAllPasswordSignInMethods({
      identifiers: [SignInIdentifier.Username],
      password: true,
      verify: false,
    });
    await ssoConnectorApi.createMockOidcConnector([domain]);
  });

  beforeEach(async () => {
    // The script allows, so a refusal can only come from the action being enabled.
    await upsertAction(key, {
      script: `const runAction = () => ({ action: 'allow' });`,
      enabled: true,
    });
  });

  afterEach(async () => {
    await trySafe(deleteAction(key));
  });

  afterAll(async () => {
    await ssoConnectorApi.cleanUp();
    await userApi.cleanUp();
  });

  it('should refuse registration until the action is disabled', async () => {
    const { username, password } = generateNewUserProfile({ username: true, password: true });
    const client = await startLegacyInteraction({
      event: InteractionEvent.Register,
      profile: { username, password },
    });

    await expectRejects(submitAndGetUserId(client), registrationDenied);

    await updateAction(key, { enabled: false });
    await deleteUser(await submitAndGetUserId(client));
  });

  it('should refuse SSO registration until the action is disabled', async () => {
    const client = await initClient();
    const headers = { cookie: client.interactionCookie };
    const connectorPath = `interaction/single-sign-on/${ssoConnectorApi.firstConnectorId!}`;

    await api.post(`${connectorPath}/authorization-url`, {
      headers,
      json: { state: 'foo_state', redirectUri: 'http://foo.dev/callback' },
    });
    await expectRejects(
      api.post(`${connectorPath}/authentication`, {
        headers,
        json: { sub: generateStandardId(), email: generateEmail(domain), email_verified: true },
      }),
      { code: 'user.identity_not_exist', status: 422 }
    );

    const registrationPath = `${connectorPath}/registration`;
    await expectRejects(submitAndGetUserId(client, registrationPath), registrationDenied);

    await updateAction(key, { enabled: false });
    await deleteUser(await submitAndGetUserId(client, registrationPath));
  });

  it('should not affect sign-in', async () => {
    const { username, password } = generateNewUserProfile({ username: true, password: true });
    const { id } = await userApi.create({ username, password });
    const client = await startLegacyInteraction({
      event: InteractionEvent.SignIn,
      identifier: { username, password },
    });

    await expect(submitAndGetUserId(client)).resolves.toBe(id);
  });
});

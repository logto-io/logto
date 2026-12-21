import { UserScope } from '@logto/core-kit';
import {
  type Application,
  ApplicationType,
  InteractionEvent,
  SignInIdentifier,
} from '@logto/schemas';
import { assert } from '@silverhand/essentials';

import { deleteUser, getUser } from '#src/api/admin-user.js';
import { assignUserConsentScopes } from '#src/api/application-user-consent-scope.js';
import { createApplicationWithSecret, deleteApplication } from '#src/api/application.js';
import { SsoConnectorApi } from '#src/api/sso-connector.js';
import { type ExperienceClient } from '#src/client/experience/index.js';
import { initExperienceClient } from '#src/helpers/client.js';
import { identifyUserWithUsernamePassword } from '#src/helpers/experience/index.js';
import { expectRejects } from '#src/helpers/index.js';
import { enableAllPasswordSignInMethods } from '#src/helpers/sign-in-experience.js';
import { generateNewUserProfile, UserApiTest } from '#src/helpers/user.js';
import { generateDomain } from '#src/utils.js';

const redirectUri = 'http://example.com';

describe('register another account from the consent page', () => {
  const userApi = new UserApiTest();
  const ssoConnectorApi = new SsoConnectorApi();
  // eslint-disable-next-line @silverhand/fp/no-let -- assigned in beforeAll
  let application: Application;

  beforeAll(async () => {
    await enableAllPasswordSignInMethods({
      identifiers: [SignInIdentifier.Username],
      password: true,
      verify: false,
    });
    // Only a third-party application shows the consent page.
    // eslint-disable-next-line @silverhand/fp/no-mutation -- assigned in beforeAll
    application = await createApplicationWithSecret(
      'another-account-app',
      ApplicationType.Traditional,
      {
        isThirdParty: true,
        oidcClientMetadata: { redirectUris: [redirectUri], postLogoutRedirectUris: [] },
      }
    );
    await assignUserConsentScopes(application.id, { userScopes: [UserScope.Profile] });
  });

  afterAll(async () => {
    await Promise.all([
      deleteApplication(application.id),
      userApi.cleanUp(),
      ssoConnectorApi.cleanUp(),
    ]);
  });

  it.each([
    {
      step: 'requesting passkey sign-in options',
      run: async (client: ExperienceClient) => client.requestSignInPasskeyOptions(),
    },
    {
      step: 'a failed enterprise SSO attempt',
      // A successful verification saves the whole interaction again, which hides what this step restores.
      run: async (client: ExperienceClient) => {
        const { id } = await ssoConnectorApi.createMockOidcConnector([generateDomain()]);
        const { verificationId } = await client.getEnterpriseSsoAuthorizationUri(id, {
          state: 'state',
          redirectUri,
        });
        await expectRejects(
          client.verifyEnterpriseSsoAuthorization(id, {
            verificationId,
            connectorData: { error: 'access_denied' },
          }),
          { code: 'connector.authorization_failed', status: 500 }
        );
      },
    },
  ])('should not carry over the signed-in user after $step', async ({ run }) => {
    const signedInUser = generateNewUserProfile({ username: true, password: true });
    await userApi.create(signedInUser);

    const client = await initExperienceClient({
      config: { appId: application.id, appSecret: application.secret },
      redirectUri,
    });
    await identifyUserWithUsernamePassword(client, signedInUser.username, signedInUser.password);
    const { redirectTo: consentRedirect } = await client.submitInteraction();
    await client.processSession(consentRedirect, false);

    const newUser = generateNewUserProfile({ username: true, password: true });
    await client.initInteraction({ interactionEvent: InteractionEvent.Register });
    await client.updateProfile({ type: SignInIdentifier.Username, value: newUser.username });
    await run(client);

    await expect(client.getInteractionData()).resolves.not.toHaveProperty('userId');

    await client.updateProfile({ type: 'password', value: newUser.password });
    await client.identifyUser();
    const { userId } = await client.getInteractionData();
    assert(userId, new Error('The new account is not identified'));
    await client.submitInteraction();

    await expect(getUser(userId)).resolves.toMatchObject({ username: newUser.username });
    await deleteUser(userId);
  });
});

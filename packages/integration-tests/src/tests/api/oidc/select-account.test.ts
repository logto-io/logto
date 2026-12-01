import { UserScope } from '@logto/core-kit';
import { Prompt } from '@logto/node';
import { ApplicationType, InteractionEvent, type PublicUserInfo } from '@logto/schemas';
import { assert } from '@silverhand/essentials';
import ky from 'ky';

import api from '#src/api/api.js';
import { assignUserConsentScopes } from '#src/api/application-user-consent-scope.js';
import { createApplicationWithSecret, deleteApplication } from '#src/api/application.js';
import { consent } from '#src/api/interaction.js';
import { getSubmittingCallbackUri } from '#src/client/callback-uri.js';
import { ExperienceClient } from '#src/client/experience/index.js';
import { isDevFeaturesEnabled, logtoUrl } from '#src/constants.js';
import { authorizeWithSession } from '#src/helpers/experience/authorization.js';
import { identifyUserWithUsernamePassword } from '#src/helpers/experience/index.js';
import { enableAllPasswordSignInMethods } from '#src/helpers/sign-in-experience.js';
import { generateNewUserProfile, UserApiTest } from '#src/helpers/user.js';

const describeWithAccountSelection = isDevFeaturesEnabled ? describe : describe.skip;
const selectAccountPath = 'experience/interaction/select-account';

const options = { prompt: 'select_account' as Prompt };

describeWithAccountSelection('prompt=select_account for a third-party application', () => {
  it('starts regular sign-in without a session and lets a signed-in user continue or switch', async () => {
    await enableAllPasswordSignInMethods();

    const userApi = new UserApiTest();
    const redirectUri = 'http://example.com/callback';
    const app = await createApplicationWithSecret(
      'Account selection test',
      ApplicationType.Traditional,
      {
        isThirdParty: true,
        oidcClientMetadata: { redirectUris: [redirectUri], postLogoutRedirectUris: [] },
      }
    );

    try {
      await assignUserConsentScopes(app.id, { userScopes: [UserScope.Profile] });
      const current = generateNewUserProfile({ username: true, password: true });
      const other = generateNewUserProfile({ username: true, password: true });
      const currentUser = await userApi.create(current);
      const otherUser = await userApi.create(other);
      const client = new ExperienceClient({ appId: app.id, appSecret: app.secret });
      const initial = await authorizeWithSession(client, options, redirectUri);
      expect(initial).toMatchObject({ status: 303, location: `/sign-in?app_id=${app.id}` });
      await client.initInteraction({ interactionEvent: InteractionEvent.SignIn });

      const submitPassword = async ({ username, password }: typeof current) => {
        await identifyUserWithUsernamePassword(client, username, password);
        return client.submitInteraction();
      };
      const completeConsent = async (redirectTo: string) => {
        await client.processSession(redirectTo, false);
        const { redirectTo: consentRedirectTo } = await client.send(consent);
        await client.resumeAuthorization(consentRedirectTo);
      };
      const select = async (choice: 'current' | 'another') =>
        api
          .post(selectAccountPath, {
            headers: { cookie: client.interactionCookie },
            json: { choice },
          })
          .json<{ redirectTo: string }>();

      const firstSignIn = await submitPassword(current);
      await completeConsent(firstSignIn.redirectTo);
      const originalClaims = await client.getIdTokenClaims();
      expect(originalClaims.sub).toBe(currentUser.id);
      expect(originalClaims.auth_time).toEqual(expect.any(Number));

      const silent = await authorizeWithSession(client, { prompt: Prompt.None }, redirectUri);
      expect(silent.status).toBe(303);
      expect(silent.location).toContain('code=');

      const selection = await authorizeWithSession(client, options, redirectUri);
      expect(selection).toMatchObject({
        status: 303,
        location: `/select-account?app_id=${app.id}`,
      });
      const response = await api.get(selectAccountPath, {
        headers: { cookie: client.interactionCookie },
      });
      expect(response.headers.get('cache-control')).toBe('no-store');
      await expect(response.json<PublicUserInfo>()).resolves.toMatchObject({
        id: currentUser.id,
        username: current.username,
      });

      const currentSelection = await select('current');
      await client.resumeAuthorization(currentSelection.redirectTo);
      await expect(client.getIdTokenClaims()).resolves.toMatchObject({
        sub: currentUser.id,
        auth_time: originalClaims.auth_time,
      });

      await authorizeWithSession(client, options, redirectUri);
      const otherSelection = await select('another');
      const resume = await ky.get(otherSelection.redirectTo, {
        headers: { cookie: client.getCookieHeader(new URL(otherSelection.redirectTo).pathname) },
        redirect: 'manual',
        throwHttpErrors: false,
      });
      expect(resume.status).toBe(303);
      expect(resume.headers.get('location')).toBe(`/sign-in?app_id=${app.id}`);
      client.mergeRawCookies(resume.headers.getSetCookie());
      await client.initInteraction({ interactionEvent: InteractionEvent.SignIn });

      const otherSignIn = await submitPassword(other);
      // Follow the provider's auto-submitted logout form when the session changes accounts.
      const switchPage = await ky.get(otherSignIn.redirectTo, {
        headers: { cookie: client.getCookieHeader(new URL(otherSignIn.redirectTo).pathname) },
      });
      client.mergeRawCookies(switchPage.headers.getSetCookie());
      const form = new URL(getSubmittingCallbackUri(await switchPage.text()));
      expect(form.searchParams.get('logout')).toBe('yes');
      const logout = await ky.post(new URL(form.pathname, form.origin), {
        headers: { cookie: client.getCookieHeader(form.pathname) },
        body: form.searchParams,
        redirect: 'manual',
        throwHttpErrors: false,
      });
      expect(logout.status).toBe(303);
      client.mergeRawCookies(logout.headers.getSetCookie());
      const resumeAfterLogout = logout.headers.get('location');
      assert(resumeAfterLogout, new Error('The account switch did not resume authorization'));
      await completeConsent(new URL(resumeAfterLogout, logtoUrl).href);
      await expect(client.getIdTokenClaims()).resolves.toMatchObject({ sub: otherUser.id });
    } finally {
      await userApi.cleanUp();
      await deleteApplication(app.id);
    }
  });
});

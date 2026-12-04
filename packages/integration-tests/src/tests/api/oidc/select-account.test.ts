import { UserScope } from '@logto/core-kit';
import { Prompt } from '@logto/node';
import {
  ApplicationType,
  InteractionEvent,
  LogtoAcr,
  type PublicUserInfo,
  defaultTenantId,
} from '@logto/schemas';
import { assert, assertEnv } from '@silverhand/essentials';
import { createInterceptorsPreset, createPool, sql } from '@silverhand/slonik';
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
    const createApp = async (name: string) =>
      createApplicationWithSecret(name, ApplicationType.Traditional, {
        isThirdParty: true,
        oidcClientMetadata: { redirectUris: [redirectUri], postLogoutRedirectUris: [] },
      });
    const [app, newApp] = await Promise.all([
      createApp('Account selection test'),
      createApp('Account selection without prior consent'),
    ]);
    const pool = await createPool(assertEnv('DB_URL'), {
      interceptors: createInterceptorsPreset(),
    });

    try {
      await Promise.all(
        [app, newApp].map(async ({ id }) =>
          assignUserConsentScopes(id, { userScopes: [UserScope.Profile] })
        )
      );
      const current = generateNewUserProfile({ username: true, password: true });
      const other = generateNewUserProfile({ username: true, password: true });
      const currentUser = await userApi.create(current);
      const otherUser = await userApi.create(other);
      const client = new ExperienceClient({ appId: app.id, appSecret: app.secret });
      const initial = await authorizeWithSession(client, options, redirectUri);
      expect(initial).toMatchObject({ status: 303, location: `/sign-in?app_id=${app.id}` });
      const signInHeaders = { cookie: client.interactionCookie };
      const unavailable = await Promise.all([
        api.get(selectAccountPath, { headers: signInHeaders, throwHttpErrors: false }),
        api.post(selectAccountPath, {
          headers: signInHeaders,
          json: { choice: 'current' },
          throwHttpErrors: false,
        }),
      ]);
      expect(unavailable.map(({ status }) => status)).toEqual([404, 404]);

      await client.initInteraction({ interactionEvent: InteractionEvent.SignIn });
      const getStoredLogin = async () =>
        pool.oneFirst(sql`
          select last_submission from oidc_session_extensions
          where tenant_id = ${defaultTenantId} and account_id = ${currentUser.id}
        `);

      const submitPassword = async ({ username, password }: typeof current) => {
        await identifyUserWithUsernamePassword(client, username, password);
        return client.submitInteraction();
      };
      const completeConsent = async (consentClient: ExperienceClient, redirectTo: string) => {
        await consentClient.processSession(redirectTo, false);
        const { redirectTo: consentRedirectTo } = await consentClient.send(consent);
        await consentClient.resumeAuthorization(consentRedirectTo);
      };
      const select = async (selectionClient: ExperienceClient, choice: 'current' | 'another') =>
        api
          .post(selectAccountPath, {
            headers: { cookie: selectionClient.interactionCookie },
            json: { choice },
          })
          .json<{ redirectTo: string }>();

      const firstSignIn = await submitPassword(current);
      await completeConsent(client, firstSignIn.redirectTo);
      const originalLogin = await getStoredLogin();
      expect(originalLogin).toHaveProperty('login.accountId', currentUser.id);
      const originalClaims = await client.getIdTokenClaims();
      expect(originalClaims.sub).toBe(currentUser.id);
      expect(originalClaims.auth_time).toEqual(expect.any(Number));

      const silent = await authorizeWithSession(client, { prompt: Prompt.None }, redirectUri);
      expect(silent.status).toBe(303);
      expect(silent.location).toContain('code=');

      const newClient = new ExperienceClient({ appId: newApp.id, appSecret: newApp.secret });
      newClient.assignRawCookies(client.rawCookies);
      const selection = await authorizeWithSession(newClient, options, redirectUri);
      expect(selection).toMatchObject({
        status: 303,
        location: `/select-account?app_id=${newApp.id}`,
      });
      const response = await api.get(selectAccountPath, {
        headers: { cookie: newClient.interactionCookie },
      });
      expect(response.headers.get('cache-control')).toBe('no-store');
      await expect(response.json<PublicUserInfo>()).resolves.toMatchObject({
        id: currentUser.id,
        username: current.username,
      });

      const currentSelection = await select(newClient, 'current');
      await completeConsent(newClient, currentSelection.redirectTo);
      await expect(newClient.getIdTokenClaims()).resolves.toMatchObject({
        sub: currentUser.id,
        auth_time: originalClaims.auth_time,
      });
      await expect(getStoredLogin()).resolves.toEqual(originalLogin);

      client.mergeRawCookies(newClient.rawCookies);
      await authorizeWithSession(
        client,
        { ...options, extraParams: { acr_values: LogtoAcr.FirstFactor, max_age: '0' } },
        redirectUri
      );
      const otherSelection = await select(client, 'another');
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
      await completeConsent(client, new URL(resumeAfterLogout, logtoUrl).href);
      await expect(client.getIdTokenClaims()).resolves.toMatchObject({
        sub: otherUser.id,
        acr: LogtoAcr.FirstFactor,
      });
    } finally {
      await userApi.cleanUp();
      await Promise.all([deleteApplication(app.id), deleteApplication(newApp.id), pool.end()]);
    }
  });
});

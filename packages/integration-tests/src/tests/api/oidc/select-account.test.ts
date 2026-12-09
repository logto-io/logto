import { UserScope } from '@logto/core-kit';
import { Prompt } from '@logto/node';
import {
  ApplicationType,
  InteractionEvent,
  LogtoAcr,
  OneTimeTokenStatus,
  type PublicUserInfo,
  defaultTenantId,
} from '@logto/schemas';
import { assert, assertEnv } from '@silverhand/essentials';
import { createInterceptorsPreset, createPool, type DatabasePool, sql } from '@silverhand/slonik';
import ky from 'ky';

import api from '#src/api/api.js';
import { assignUserConsentScopes } from '#src/api/application-user-consent-scope.js';
import { createApplicationWithSecret, deleteApplication } from '#src/api/application.js';
import { consent } from '#src/api/interaction.js';
import {
  createOneTimeToken,
  deleteOneTimeTokenById,
  getOneTimeTokenById,
} from '#src/api/one-time-token.js';
import { getSubmittingCallbackUri } from '#src/client/callback-uri.js';
import { ExperienceClient } from '#src/client/experience/index.js';
import { logtoUrl } from '#src/constants.js';
import { authorizeWithSession } from '#src/helpers/experience/authorization.js';
import { identifyUserWithUsernamePassword } from '#src/helpers/experience/index.js';
import { enableAllPasswordSignInMethods } from '#src/helpers/sign-in-experience.js';
import { generateNewUserProfile, UserApiTest } from '#src/helpers/user.js';

const selectAccountPath = 'experience/interaction/select-account';
const redirectUri = 'http://example.com/callback';
const options = { prompt: 'select_account' as Prompt };

const createTraditionalApp = async (name: string, isThirdParty: boolean) =>
  createApplicationWithSecret(name, ApplicationType.Traditional, {
    isThirdParty,
    oidcClientMetadata: { redirectUris: [redirectUri], postLogoutRedirectUris: [] },
  });

class FirstPartySelectionClient extends ExperienceClient {
  public async expectAutoConsentAndResume(redirectTo: string) {
    const authResponse = await ky.get(redirectTo, {
      headers: { cookie: this.getCookieHeader(new URL(redirectTo).pathname) },
      redirect: 'manual',
      throwHttpErrors: false,
    });
    expect(authResponse.status).toBe(303);
    expect(authResponse.headers.get('location')).toBe(`/consent?app_id=${this.config.appId}`);
    this.mergeRawCookies(authResponse.headers.getSetCookie());

    const consentResponse = await ky.get(`${this.config.endpoint}/consent`, {
      headers: { cookie: this.getCookieHeader('/consent') },
      redirect: 'manual',
      throwHttpErrors: false,
    });
    const resumeUrl = consentResponse.headers.get('location');
    expect(consentResponse.status).toBe(302);
    expect(resumeUrl?.startsWith(`${this.config.endpoint}/oidc/auth`)).toBe(true);
    assert(resumeUrl, new Error('Auto consent did not redirect to OIDC auth'));
    this.mergeRawCookies(consentResponse.headers.getSetCookie());

    return this.expectDirectAuthorizationCallback(resumeUrl);
  }

  public async expectDirectAuthorizationCallback(redirectTo: string) {
    const authCodeResponse = await ky.get(redirectTo, {
      headers: { cookie: this.getCookieHeader(new URL(redirectTo).pathname) },
      redirect: 'manual',
      throwHttpErrors: false,
    });
    expect(authCodeResponse.status).toBe(303);
    const callbackUri = authCodeResponse.headers.get('location');
    expect(callbackUri?.startsWith(redirectUri)).toBe(true);
    expect(callbackUri).toContain('code=');
    assert(callbackUri, new Error('Authorization did not issue a callback code'));
    this.mergeRawCookies(authCodeResponse.headers.getSetCookie());

    return this.logto.handleSignInCallback(callbackUri);
  }

  public async handleSignInCallback(callbackUri: string) {
    return this.logto.handleSignInCallback(callbackUri);
  }
}

const submitPassword = async (
  client: ExperienceClient,
  { username, password }: { username: string; password: string }
) => {
  await identifyUserWithUsernamePassword(client, username, password);
  return client.submitInteraction();
};

const select = async (selectionClient: ExperienceClient, choice: 'current' | 'another') =>
  api
    .post(selectAccountPath, {
      headers: { cookie: selectionClient.interactionCookie },
      json: { choice },
    })
    .json<{ redirectTo: string }>();

const getStoredLogin = async (pool: DatabasePool, accountId: string) =>
  pool.oneFirst(sql`
    select last_submission from oidc_session_extensions
    where tenant_id = ${defaultTenantId} and account_id = ${accountId}
  `);

const countGrants = async (pool: DatabasePool, clientId: string, accountId: string) =>
  pool.oneFirst<number>(sql`
    select count(*)::int from oidc_model_instances
    where tenant_id = ${defaultTenantId}
      and model_name = 'Grant'
      and payload_account_id = ${accountId}
      and payload->>'clientId' = ${clientId}
  `);

const switchAccountWithPassword = async (
  client: ExperienceClient,
  appId: string,
  user: { username: string; password: string }
) => {
  const otherSelection = await select(client, 'another');
  const resume = await ky.get(otherSelection.redirectTo, {
    headers: { cookie: client.getCookieHeader(new URL(otherSelection.redirectTo).pathname) },
    redirect: 'manual',
    throwHttpErrors: false,
  });
  expect(resume.status).toBe(303);
  expect(resume.headers.get('location')).toBe(`/sign-in?app_id=${appId}`);
  client.mergeRawCookies(resume.headers.getSetCookie());
  await client.initInteraction({ interactionEvent: InteractionEvent.SignIn });

  const otherSignIn = await submitPassword(client, user);
  // Follow the provider's auto-submitted logout form when the single active session changes accounts.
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

  return new URL(resumeAfterLogout, logtoUrl).href;
};

describe('prompt=select_account', () => {
  it('supports continuing or switching accounts for a third-party application', async () => {
    await enableAllPasswordSignInMethods();

    const userApi = new UserApiTest();
    const [app, newApp] = await Promise.all([
      createTraditionalApp('Account selection test', true),
      createTraditionalApp('Account selection without prior consent', true),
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

      const completeConsent = async (consentClient: ExperienceClient, redirectTo: string) => {
        await consentClient.processSession(redirectTo, false);
        const { redirectTo: consentRedirectTo } = await consentClient.send(consent);
        await consentClient.resumeAuthorization(consentRedirectTo);
      };

      const firstSignIn = await submitPassword(client, current);
      await completeConsent(client, firstSignIn.redirectTo);
      const originalLogin = await getStoredLogin(pool, currentUser.id);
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
      await expect(getStoredLogin(pool, currentUser.id)).resolves.toEqual(originalLogin);

      client.mergeRawCookies(newClient.rawCookies);
      await authorizeWithSession(
        client,
        { ...options, extraParams: { acr_values: LogtoAcr.FirstFactor, max_age: '0' } },
        redirectUri
      );
      const resumeAfterLogoutUrl = await switchAccountWithPassword(client, app.id, other);
      await completeConsent(client, resumeAfterLogoutUrl);
      await expect(client.getIdTokenClaims()).resolves.toMatchObject({
        sub: otherUser.id,
        acr: LogtoAcr.FirstFactor,
      });
    } finally {
      await userApi.cleanUp();
      await Promise.all([deleteApplication(app.id), deleteApplication(newApp.id), pool.end()]);
    }
  });

  it('auto-consents new grants, reuses existing grants with auth_time preserved, and switches accounts for a first-party application', async () => {
    await enableAllPasswordSignInMethods();

    const userApi = new UserApiTest();
    const [app, newApp] = await Promise.all([
      createTraditionalApp('First-party account selection test', false),
      createTraditionalApp('First-party account selection without prior grant', false),
    ]);
    const pool = await createPool(assertEnv('DB_URL'), {
      interceptors: createInterceptorsPreset(),
    });

    try {
      const current = generateNewUserProfile({ username: true, password: true });
      const other = generateNewUserProfile({ username: true, password: true });
      const currentUser = await userApi.create(current);
      const otherUser = await userApi.create(other);

      const client = new FirstPartySelectionClient({ appId: app.id, appSecret: app.secret });
      const initial = await authorizeWithSession(client, options, redirectUri);
      expect(initial).toMatchObject({ status: 303, location: `/sign-in?app_id=${app.id}` });

      await client.initInteraction({ interactionEvent: InteractionEvent.SignIn });
      const firstSignIn = await submitPassword(client, current);
      await client.processSession(firstSignIn.redirectTo);

      const originalLogin = await getStoredLogin(pool, currentUser.id);
      expect(originalLogin).toHaveProperty('login.accountId', currentUser.id);
      const originalClaims = await client.getIdTokenClaims();
      expect(originalClaims.sub).toBe(currentUser.id);
      expect(originalClaims.auth_time).toEqual(expect.any(Number));

      // First-party app without a prior grant: goes through `/consent` via `koaAutoConsent`.
      const newClient = new FirstPartySelectionClient({
        appId: newApp.id,
        appSecret: newApp.secret,
      });
      newClient.assignRawCookies(client.rawCookies);
      await expect(countGrants(pool, newApp.id, currentUser.id)).resolves.toBe(0);

      const firstSelectionPrompt = await authorizeWithSession(newClient, options, redirectUri);
      expect(firstSelectionPrompt).toMatchObject({
        status: 303,
        location: `/select-account?app_id=${newApp.id}`,
      });

      const currentSelection = await select(newClient, 'current');
      await newClient.expectAutoConsentAndResume(currentSelection.redirectTo);
      await expect(countGrants(pool, newApp.id, currentUser.id)).resolves.toBe(1);
      await expect(newClient.getIdTokenClaims()).resolves.toMatchObject({
        sub: currentUser.id,
        auth_time: originalClaims.auth_time,
      });
      await expect(getStoredLogin(pool, currentUser.id)).resolves.toEqual(originalLogin);

      // First-party app with an existing grant: still shows `/select-account`, then skips
      // `/consent` and issues tokens directly while preserving `auth_time`.
      const secondSelectionPrompt = await authorizeWithSession(newClient, options, redirectUri);
      expect(secondSelectionPrompt).toMatchObject({
        status: 303,
        location: `/select-account?app_id=${newApp.id}`,
      });

      const reusedSelection = await select(newClient, 'current');
      await newClient.expectDirectAuthorizationCallback(reusedSelection.redirectTo);
      await expect(countGrants(pool, newApp.id, currentUser.id)).resolves.toBe(1);
      await expect(newClient.getIdTokenClaims()).resolves.toMatchObject({
        sub: currentUser.id,
        auth_time: originalClaims.auth_time,
      });
      await expect(getStoredLogin(pool, currentUser.id)).resolves.toEqual(originalLogin);

      // Combined `prompt=select_account consent` (e.g. apps requesting `offline_access`) with an
      // existing grant: picks `current`, goes through auto-consent, and does not show the picker
      // again.
      const combinedPrompt = await authorizeWithSession(
        newClient,
        { prompt: ['select_account' as Prompt, Prompt.Consent] },
        redirectUri
      );
      expect(combinedPrompt).toMatchObject({
        status: 303,
        location: `/select-account?app_id=${newApp.id}`,
      });

      const combinedSelection = await select(newClient, 'current');
      await newClient.expectAutoConsentAndResume(combinedSelection.redirectTo);
      await expect(newClient.getRefreshToken()).resolves.toEqual(expect.any(String));
      await expect(newClient.getIdTokenClaims()).resolves.toMatchObject({
        sub: currentUser.id,
        auth_time: originalClaims.auth_time,
      });
      await expect(getStoredLogin(pool, currentUser.id)).resolves.toEqual(originalLogin);

      // Switching accounts signs out and replaces the single active session, then auto-consents.
      client.mergeRawCookies(newClient.rawCookies);
      const switchPrompt = await authorizeWithSession(
        client,
        { ...options, extraParams: { acr_values: LogtoAcr.FirstFactor, max_age: '0' } },
        redirectUri
      );
      expect(switchPrompt).toMatchObject({
        status: 303,
        location: `/select-account?app_id=${app.id}`,
      });
      const resumeAfterLogoutUrl = await switchAccountWithPassword(client, app.id, other);
      await client.expectAutoConsentAndResume(resumeAfterLogoutUrl);
      await expect(client.getIdTokenClaims()).resolves.toMatchObject({
        sub: otherUser.id,
        acr: LogtoAcr.FirstFactor,
      });
    } finally {
      await userApi.cleanUp();
      await Promise.all([deleteApplication(app.id), deleteApplication(newApp.id), pool.end()]);
    }
  });

  it('routes active-session one_time_token requests with prompt=select_account through /switch-account', async () => {
    await enableAllPasswordSignInMethods();

    const userApi = new UserApiTest();
    const app = await createTraditionalApp('Account selection one-time token test', false);
    const current = generateNewUserProfile({
      username: true,
      primaryEmail: true,
      password: true,
    });
    const other = generateNewUserProfile({
      username: true,
      primaryEmail: true,
      password: true,
    });
    const [currentUser] = await Promise.all([userApi.create(current), userApi.create(other)]);
    const oneTimeToken = await createOneTimeToken({ email: other.primaryEmail });

    try {
      const client = new FirstPartySelectionClient({ appId: app.id, appSecret: app.secret });
      const initial = await authorizeWithSession(client, options, redirectUri);
      expect(initial).toMatchObject({ status: 303, location: `/sign-in?app_id=${app.id}` });

      await client.initInteraction({ interactionEvent: InteractionEvent.SignIn });
      const firstSignIn = await submitPassword(client, current);
      await client.processSession(firstSignIn.redirectTo);

      const assertSwitchAccountRedirect = async (prompt: Prompt | Prompt[]) => {
        const authResult = await authorizeWithSession(
          client,
          {
            prompt,
            extraParams: {
              one_time_token: oneTimeToken.token,
              login_hint: other.primaryEmail,
            },
          },
          redirectUri
        );
        expect(authResult).toMatchObject({
          status: 303,
          location: `/consent?app_id=${app.id}`,
        });

        const consentResponse = await ky.get(`${logtoUrl}/consent`, {
          headers: { cookie: client.getCookieHeader('/consent') },
          redirect: 'manual',
          throwHttpErrors: false,
        });
        expect(consentResponse.status).toBe(302);
        expect(consentResponse.headers.get('location')).toBe(
          `switch-account?login_hint=${encodeURIComponent(other.primaryEmail)}&one_time_token=${oneTimeToken.token}`
        );

        await expect(getOneTimeTokenById(oneTimeToken.id)).resolves.toMatchObject({
          status: OneTimeTokenStatus.Active,
        });
      };

      await assertSwitchAccountRedirect('select_account' as Prompt);
      await assertSwitchAccountRedirect(['select_account' as Prompt, Prompt.Consent]);

      // The active session must remain intact until the user confirms switching on `/switch-account`.
      const silent = await authorizeWithSession(client, { prompt: Prompt.None }, redirectUri);
      expect(silent.status).toBe(303);
      expect(silent.location.startsWith(redirectUri)).toBe(true);
      await client.handleSignInCallback(silent.location);
      await expect(client.getIdTokenClaims()).resolves.toMatchObject({ sub: currentUser.id });
    } finally {
      await Promise.allSettled([
        deleteOneTimeTokenById(oneTimeToken.id),
        userApi.cleanUp(),
        deleteApplication(app.id),
      ]);
    }
  });
});

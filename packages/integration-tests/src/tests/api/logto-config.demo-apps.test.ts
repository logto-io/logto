import { Prompt } from '@logto/node';
import {
  ApplicationType,
  defaultTenantId,
  demoAppApplicationId,
  deviceDemoAppApplicationId,
  GrantType,
  LogtoTenantConfigKey,
  type DemoAppsConfig,
} from '@logto/schemas';
import { assert, assertEnv } from '@silverhand/essentials';
import { createPool, sql } from '@silverhand/slonik';

import { baseApi, oidcApi } from '#src/api/api.js';
import {
  createApplicationWithSecret,
  deleteApplication,
  deleteUser,
  getDemoAppsConfig,
  updateDemoAppsConfig,
} from '#src/api/index.js';
import { initExperienceClient, logoutClient, processSession } from '#src/helpers/client.js';
import { identifyUserWithUsernamePassword } from '#src/helpers/experience/index.js';
import { expectRejects } from '#src/helpers/index.js';
import { enableAllPasswordSignInMethods } from '#src/helpers/sign-in-experience.js';
import { generateNewUser } from '#src/helpers/user.js';

describe('demo apps config', () => {
  it('blocks demo pages and new grants while keeping issued access tokens usable', async () => {
    await enableAllPasswordSignInMethods();
    const { user, userProfile } = await generateNewUser({ username: true, password: true });
    const app = await createApplicationWithSecret(
      'Demo token introspection',
      ApplicationType.MachineToMachine
    );
    const pool = await createPool(assertEnv('DB_URL'));
    // GET returns the effective default. Keep an unset preference distinct from an explicit opt-in.
    const original = await pool.maybeOneFirst<DemoAppsConfig>(sql`
      select value from logto_configs
      where tenant_id = ${defaultTenantId} and key = ${LogtoTenantConfigKey.DemoApps}
    `);

    try {
      await updateDemoAppsConfig({ enabled: true });
      const client = await initExperienceClient({
        config: { appId: demoAppApplicationId, prompt: Prompt.Consent, scopes: ['offline_access'] },
      });
      await identifyUserWithUsernamePassword(client, userProfile.username, userProfile.password);
      const { redirectTo } = await client.submitInteraction();
      await processSession(client, redirectTo);
      const accessToken = await client.getAccessToken();
      const refreshToken = await client.getRefreshToken();
      assert(refreshToken, new Error('Missing demo app refresh token'));

      await updateDemoAppsConfig({ enabled: false });
      await expect(getDemoAppsConfig()).resolves.toEqual({ enabled: false });
      await Promise.all(
        ['demo-app', 'device-demo-app'].map(async (path) => {
          const response = await baseApi.get(path, { throwHttpErrors: false });
          expect(response.status).toBe(404);
          expect(response.headers.get('cache-control')).toBe('no-store');
        })
      );

      const authorization = await client.startAuthorization();
      expect(authorization.status).toBe(303);
      const location = authorization.headers.get('location');
      assert(location, new Error('Missing authorization redirect'));
      expect(new URL(location).searchParams.get('error')).toBe('invalid_request');

      await expectRejects(
        oidcApi.post('device/auth', {
          body: new URLSearchParams({ client_id: deviceDemoAppApplicationId, scope: 'openid' }),
        }),
        { status: 400, code: 'oidc.invalid_request' }
      );
      await expectRejects(
        oidcApi.post('token', {
          body: new URLSearchParams({
            client_id: demoAppApplicationId,
            grant_type: GrantType.RefreshToken,
            refresh_token: refreshToken,
          }),
        }),
        { status: 400, code: 'oidc.invalid_request' }
      );

      await expect(
        oidcApi.get('me', { headers: { Authorization: `Bearer ${accessToken}` } }).json()
      ).resolves.toMatchObject({ sub: user.id });
      const authorizationHeader = `Basic ${Buffer.from(`${app.id}:${app.secret}`).toString('base64')}`;
      await expect(
        oidcApi
          .post('token/introspection', {
            headers: { Authorization: authorizationHeader },
            body: new URLSearchParams({ token: accessToken, token_type_hint: 'access_token' }),
          })
          .json()
      ).resolves.toMatchObject({ active: true, client_id: demoAppApplicationId, sub: user.id });
      await logoutClient(client);
    } finally {
      await (original
        ? updateDemoAppsConfig(original)
        : pool.query(sql`
          delete from logto_configs
          where tenant_id = ${defaultTenantId} and key = ${LogtoTenantConfigKey.DemoApps}
        `));
      await Promise.all([pool.end(), deleteApplication(app.id), deleteUser(user.id)]);
    }
  });
});

import { UserScope } from '@logto/core-kit';
import { ApplicationType, GrantType, deviceDemoAppApplicationId } from '@logto/schemas';
import ky from 'ky';

import {
  enableAllAccountCenterFields,
  getAccountCenter,
  updateAccountCenter,
} from '#src/api/account-center.js';
import { deleteUser } from '#src/api/admin-user.js';
import api, { oidcApi } from '#src/api/api.js';
import { assignUserConsentScopes } from '#src/api/application-user-consent-scope.js';
import { createApplication, deleteApplication } from '#src/api/application.js';
import { consent, getConsentInfo } from '#src/api/interaction.js';
import { createResource, deleteResource } from '#src/api/resource.js';
import { logtoConsoleUrl } from '#src/constants.js';
import { enableAllPasswordSignInMethods } from '#src/helpers/sign-in-experience.js';
import { generateNewUser } from '#src/helpers/user.js';

import {
  confirmDeviceCode,
  getCookieHeader,
  request,
  signInAndSubmitDeviceInteraction,
  type DeviceAuthorizationResponse,
} from './device-flow.helpers.js';

describe('consent api for device flow', () => {
  beforeAll(async () => {
    await enableAllPasswordSignInMethods();
  });

  it('should allow third-party device flow consent without redirect_uri', async () => {
    const application = await createApplication(
      `device-flow-third-party-consent-${Date.now()}`,
      ApplicationType.Native,
      {
        isThirdParty: true,
        customClientMetadata: { isDeviceFlow: true },
      }
    );

    await assignUserConsentScopes(application.id, {
      userScopes: [UserScope.Profile],
    });

    const { userProfile, user } = await generateNewUser({ username: true, password: true });

    try {
      const deviceAuthorization = await oidcApi
        .post('device/auth', {
          body: new URLSearchParams({
            client_id: application.id,
            scope: 'openid profile',
          }),
        })
        .json<DeviceAuthorizationResponse>();

      const { response: startSignInResponse, cookieJar: signInCookieJar } =
        await confirmDeviceCode(deviceAuthorization);

      expect(startSignInResponse.status).toBe(303);
      expect(startSignInResponse.headers.get('location')).toBe(`/sign-in?app_id=${application.id}`);

      const { response: consentRedirectResponse, cookieJar: consentCookieJar } =
        await signInAndSubmitDeviceInteraction(
          signInCookieJar,
          userProfile.username,
          userProfile.password
        );

      expect(consentRedirectResponse.status).toBe(303);
      expect(consentRedirectResponse.headers.get('location')).toBe(
        `/consent?app_id=${application.id}`
      );

      const consentInfo = await getConsentInfo(getCookieHeader(consentCookieJar));

      expect(consentInfo.application.id).toBe(application.id);
      expect(consentInfo.user.id).toBe(user.id);
      expect(consentInfo.missingOIDCScope).toEqual([UserScope.Profile]);
      expect(consentInfo.redirectUri).toBeUndefined();
    } finally {
      await Promise.all([deleteApplication(application.id), deleteUser(user.id)]);
    }
  });

  it('should reject device-demo-app device authorization on the admin endpoint with invalid_client', async () => {
    const response = await ky.post(new URL('/oidc/device/auth', logtoConsoleUrl), {
      body: new URLSearchParams({
        client_id: deviceDemoAppApplicationId,
        scope: 'openid',
      }),
      throwHttpErrors: false,
    });

    expect(response.status).toBe(401);
    await expect(response.json()).resolves.toMatchObject({ error: 'invalid_client' });
  });

  it('should reject device-demo-app device authorization with an API resource as invalid_target', async () => {
    const resource = await createResource();

    try {
      const response = await oidcApi.post('device/auth', {
        body: new URLSearchParams({
          client_id: deviceDemoAppApplicationId,
          scope: 'openid',
          resource: resource.indicator,
        }),
        throwHttpErrors: false,
      });

      expect(response.status).toBe(400);
      await expect(response.json()).resolves.toMatchObject({ error: 'invalid_target' });
    } finally {
      await deleteResource(resource.id);
    }
  });

  it('should reject disallowed OIDC scopes for device-demo-app with invalid_scope', async () => {
    const response = await oidcApi.post('device/auth', {
      body: new URLSearchParams({
        client_id: deviceDemoAppApplicationId,
        scope: `openid ${UserScope.Organizations}`,
      }),
      throwHttpErrors: false,
    });

    expect(response.status).toBe(400);
    await expect(response.json()).resolves.toMatchObject({ error: 'invalid_scope' });
  });

  it('should require explicit consent for device-demo-app on both initial and repeat authorizations and block Account API mutations', async () => {
    const previousAccountCenter = await getAccountCenter();
    await enableAllAccountCenterFields();
    const { userProfile, user } = await generateNewUser({ username: true, password: true });

    try {
      const initialAuthorization = await oidcApi
        .post('device/auth', {
          body: new URLSearchParams({
            client_id: deviceDemoAppApplicationId,
            scope: 'openid offline_access profile email',
          }),
        })
        .json<DeviceAuthorizationResponse>();

      const { response: startSignInResponse, cookieJar: signInCookieJar } =
        await confirmDeviceCode(initialAuthorization);

      expect(startSignInResponse.status).toBe(303);
      expect(startSignInResponse.headers.get('location')).toBe(
        `/sign-in?app_id=${deviceDemoAppApplicationId}`
      );

      const { response: consentRedirectResponse, cookieJar: consentCookieJar } =
        await signInAndSubmitDeviceInteraction(
          signInCookieJar,
          userProfile.username,
          userProfile.password
        );

      expect(consentRedirectResponse.status).toBe(303);
      expect(consentRedirectResponse.headers.get('location')).toBe(
        `/consent?app_id=${deviceDemoAppApplicationId}`
      );

      const consentInfo = await getConsentInfo(getCookieHeader(consentCookieJar));

      expect(consentInfo.application.id).toBe(deviceDemoAppApplicationId);
      expect(consentInfo.user.id).toBe(user.id);
      expect(consentInfo.missingOIDCScope).toEqual(
        expect.arrayContaining([UserScope.Profile, UserScope.Email])
      );
      expect(consentInfo.redirectUri).toBeUndefined();

      const { redirectTo } = await consent(getCookieHeader(consentCookieJar));
      const { response: resumeResponse, cookieJar: sessionCookieJar } = await request(
        redirectTo,
        {},
        consentCookieJar
      );

      expect(resumeResponse.status).toBe(302);
      expect(resumeResponse.headers.get('location')).toBe('/device/success');

      // Tokens issued to device-demo-app are third-party and must be rejected by first-party Account API routes.
      const { access_token: accessToken } = await oidcApi
        .post('token', {
          body: new URLSearchParams({
            grant_type: GrantType.DeviceCode,
            device_code: initialAuthorization.device_code,
            client_id: deviceDemoAppApplicationId,
          }),
        })
        .json<{ access_token: string }>();

      const passwordResponse = await api.post('my-account/password', {
        headers: { Authorization: `Bearer ${accessToken}` },
        json: { password: 'NewPassword123!' },
        throwHttpErrors: false,
      });

      expect(passwordResponse.status).toBe(403);
      await expect(passwordResponse.json()).resolves.toMatchObject({
        code: 'auth.third_party_application_forbidden',
      });

      // A second authorization on the same browser session must still prompt for consent.
      const repeatAuthorization = await oidcApi
        .post('device/auth', {
          body: new URLSearchParams({
            client_id: deviceDemoAppApplicationId,
            scope: 'openid offline_access profile email',
          }),
        })
        .json<DeviceAuthorizationResponse>();

      const { response: repeatConsentRedirectResponse, cookieJar: repeatConsentCookieJar } =
        await confirmDeviceCode(repeatAuthorization, sessionCookieJar);

      expect(repeatConsentRedirectResponse.status).toBe(303);
      expect(repeatConsentRedirectResponse.headers.get('location')).toBe(
        `/consent?app_id=${deviceDemoAppApplicationId}`
      );

      const repeatConsentInfo = await getConsentInfo(getCookieHeader(repeatConsentCookieJar));
      expect(repeatConsentInfo.application.id).toBe(deviceDemoAppApplicationId);
      expect(repeatConsentInfo.user.id).toBe(user.id);
    } finally {
      await Promise.all([
        deleteUser(user.id),
        updateAccountCenter({
          enabled: previousAccountCenter.enabled,
          fields: previousAccountCenter.fields,
        }),
      ]);
    }
  });
});

import { ReservedResource, UserScope } from '@logto/core-kit';
import {
  ApplicationType,
  GrantType,
  InteractionEvent,
  SignInIdentifier,
  deviceFlowXsrfCookieKey,
  oidcRoutes,
} from '@logto/schemas';
import { assertEnv } from '@silverhand/essentials';
import { createInterceptorsPreset, createPool, type DatabasePool } from '@silverhand/slonik';
import ky, { type Options } from 'ky';

import { baseApi, oidcApi } from '#src/api/api.js';
import { assignUserConsentScopes } from '#src/api/application-user-consent-scope.js';
import { createApplication, deleteApplication } from '#src/api/application.js';
import { consent, getConsentInfo } from '#src/api/interaction.js';
import { enableAllPasswordSignInMethods } from '#src/helpers/sign-in-experience.js';
import { devFeatureTest, randomString } from '#src/utils.js';

import {
  createPolicyFixture,
  extractScopeNames,
  findConsentRow,
} from './incremental-org-consent-policy.helpers.js';

type DeviceAuthorizationResponse = {
  device_code: string;
  user_code: string;
  verification_uri: string;
};

const isExpiredSetCookie = (setCookie: string) => {
  const lower = setCookie.toLowerCase();
  return lower.includes('max-age=0') || lower.includes('expires=thu, 01 jan 1970');
};

const mergeCookies = (cookieJar: string[], response: Response) =>
  response.headers.getSetCookie().reduce((cookies, setCookie) => {
    const name = setCookie.split('=')[0];
    if (!name) {
      return cookies;
    }
    const rest = cookies.filter((cookie) => !cookie.startsWith(`${name}=`));
    return isExpiredSetCookie(setCookie) ? rest : [...rest, setCookie];
  }, cookieJar);

const getCookieHeader = (cookieJar: string[]) => cookieJar.join('; ');

const getCookieValue = (cookieJar: string[], cookieName: string) =>
  cookieJar
    .map((cookie) => cookie.split(';')[0] ?? '')
    .find((cookie) => cookie.startsWith(`${cookieName}=`))
    ?.slice(cookieName.length + 1);

const deviceRequest = async (url: string, init: Options = {}, cookieJar: string[] = []) => {
  const requestOptions: Options = {
    ...init,
    headers: {
      ...(cookieJar.length > 0 ? { cookie: getCookieHeader(cookieJar) } : {}),
      ...init.headers,
    },
    redirect: 'manual',
    throwHttpErrors: false,
  };
  const response = await (url.startsWith('http://') || url.startsWith('https://')
    ? ky(url, requestOptions)
    : baseApi(url.replace(/^\//, ''), requestOptions));

  return { cookieJar: mergeCookies(cookieJar, response), response };
};

const followDeviceRedirects = async (
  url: string,
  cookieJar: string[] = [],
  attempts = 10
): Promise<{ cookieJar: string[]; response: Response }> => {
  if (attempts <= 0) {
    throw new Error('Too many redirects during device flow verification');
  }

  const { response, cookieJar: nextJar } = await deviceRequest(url, {}, cookieJar);
  const location = response.headers.get('location');

  if (!location || response.status < 300 || response.status >= 400) {
    return { cookieJar: nextJar, response };
  }

  return followDeviceRedirects(location, nextJar, attempts - 1);
};

const confirmDeviceCode = async (
  deviceAuth: DeviceAuthorizationResponse,
  cookieJar: string[] = []
) => {
  const { cookieJar: verifyJar } = await followDeviceRedirects(
    deviceAuth.verification_uri,
    cookieJar
  );
  const xsrf = getCookieValue(verifyJar, String(deviceFlowXsrfCookieKey)) ?? '';

  return deviceRequest(
    oidcRoutes.codeVerification,
    {
      body: new URLSearchParams({ confirm: 'yes', user_code: deviceAuth.user_code, xsrf }),
      method: 'POST',
    },
    verifyJar
  );
};

const signInDeviceInteraction = async (signInJar: string[], username: string, password: string) => {
  const { cookieJar: jar1 } = await deviceRequest(
    '/api/experience',
    { json: { interactionEvent: InteractionEvent.SignIn }, method: 'PUT' },
    signInJar
  );
  const { response: passwordResponse, cookieJar: jar2 } = await deviceRequest(
    '/api/experience/verification/password',
    {
      json: { identifier: { type: SignInIdentifier.Username, value: username }, password },
      method: 'POST',
    },
    jar1
  );
  const { verificationId } = await passwordResponse.json<{ verificationId: string }>();
  const { cookieJar: jar3 } = await deviceRequest(
    '/api/experience/identification',
    { json: { verificationId }, method: 'POST' },
    jar2
  );
  const { response: submitResponse, cookieJar: jar4 } = await deviceRequest(
    '/api/experience/submit',
    { method: 'POST' },
    jar3
  );
  const { redirectTo } = await submitResponse.json<{ redirectTo: string }>();

  return deviceRequest(redirectTo, {}, jar4);
};

beforeAll(async () => {
  await enableAllPasswordSignInMethods();
});

devFeatureTest.describe('incremental organization consent policy (Device Flow)', () => {
  // eslint-disable-next-line @silverhand/fp/no-let -- pool handle assigned in beforeAll
  let pool: DatabasePool;

  beforeAll(async () => {
    // eslint-disable-next-line @silverhand/fp/no-mutation -- pool handle assigned in beforeAll
    pool = await createPool(assertEnv('DB_URL'), { interceptors: createInterceptorsPreset() });
  });

  afterAll(async () => {
    await pool.end();
  });

  it('matches browser flow for untrimmed candidates, per-org check, and zero-loop device_resume', async () => {
    const fixture = await createPolicyFixture('policy-device-flow-base');
    const {
      username,
      password,
      user,
      resource,
      apiRead,
      apiWrite,
      orgRead,
      orgWrite,
      organizationApi,
    } = fixture;
    const deviceApp = await createApplication(
      `policy-device-app-${randomString()}`,
      ApplicationType.Native,
      { isThirdParty: true, customClientMetadata: { isDeviceFlow: true } }
    );

    try {
      await assignUserConsentScopes(deviceApp.id, {
        userScopes: [UserScope.Profile, UserScope.Organizations],
        organizationScopes: [orgRead.id, orgWrite.id],
        organizationResourceScopes: [apiRead.id, apiWrite.id],
      });
      const [orgA, orgB] = await Promise.all([
        organizationApi.create({ name: `dev-org-a:${randomString()}` }),
        organizationApi.create({ name: `dev-org-b:${randomString()}` }),
      ]);
      await Promise.all([
        organizationApi.addUsers(orgA.id, [user.id]),
        organizationApi.addUsers(orgB.id, [user.id]),
      ]);

      const createDeviceParams = (organizationId: string) => {
        const params = new URLSearchParams({
          client_id: deviceApp.id,
          scope: `openid offline_access ${UserScope.Organizations} ${orgRead.name} ${orgWrite.name} ${apiRead.name} ${apiWrite.name}`,
          organization_id: organizationId,
        });
        params.append('resource', ReservedResource.Organization);
        params.append('resource', resource.indicator);
        return params;
      };

      const deviceAuthA = await oidcApi
        .post('device/auth', { body: createDeviceParams(orgA.id) })
        .json<DeviceAuthorizationResponse>();
      const { cookieJar: signInJar } = await confirmDeviceCode(deviceAuthA);
      const { response: consentRedirectA, cookieJar: consentJarA } = await signInDeviceInteraction(
        signInJar,
        username,
        password
      );
      expect(consentRedirectA.headers.get('location')).toBe(`/consent?app_id=${deviceApp.id}`);
      const infoA = await getConsentInfo(getCookieHeader(consentJarA));
      expect(
        extractScopeNames(infoA.organizations?.[0]?.missingResourceScopes, resource.indicator)
      ).toEqual(expect.arrayContaining([apiRead.name, apiWrite.name]));

      const { redirectTo: resumeA } = await consent(getCookieHeader(consentJarA), {
        organizationConsent: true,
        organizationIds: [orgA.id],
      });
      const { response: successA, cookieJar: sessionJar } = await deviceRequest(
        resumeA,
        {},
        consentJarA
      );
      expect(successA.headers.get('location')).toBe('/device/success');

      const tokenA = await oidcApi
        .post('token', {
          body: new URLSearchParams({
            grant_type: GrantType.DeviceCode,
            device_code: deviceAuthA.device_code,
            client_id: deviceApp.id,
          }),
        })
        .json<{ access_token: string }>();
      expect(tokenA.access_token).toBeTruthy();

      // Second device auth on same session for unconnected Org B automatically triggers consent.
      const deviceAuthB = await oidcApi
        .post('device/auth', { body: createDeviceParams(orgB.id) })
        .json<DeviceAuthorizationResponse>();
      const { response: consentRedirectB, cookieJar: consentJarB } = await confirmDeviceCode(
        deviceAuthB,
        sessionJar
      );
      expect(consentRedirectB.headers.get('location')).toBe(`/consent?app_id=${deviceApp.id}`);
      const { redirectTo: resumeB } = await consent(getCookieHeader(consentJarB), {
        organizationConsent: true,
        organizationIds: [orgB.id],
      });
      const { response: successB } = await deviceRequest(resumeB, {}, consentJarB);
      expect(successB.headers.get('location')).toBe('/device/success');

      const orgBRow = await findConsentRow(pool, deviceApp.id, user.id, orgB.id);
      expect(orgBRow?.organizationScopes).toEqual(
        expect.arrayContaining([orgRead.name, orgWrite.name])
      );
    } finally {
      await Promise.all([deleteApplication(deviceApp.id), fixture.cleanUp()]);
    }
  });
});

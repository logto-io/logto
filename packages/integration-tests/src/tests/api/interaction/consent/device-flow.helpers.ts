import {
  InteractionEvent,
  SignInIdentifier,
  deviceFlowXsrfCookieKey,
  oidcRoutes,
} from '@logto/schemas';
import ky, { type Options } from 'ky';

import { baseApi } from '#src/api/api.js';

export type DeviceAuthorizationResponse = {
  device_code: string;
  user_code: string;
  verification_uri: string;
  verification_uri_complete: string;
  expires_in: number;
};

type PasswordVerificationResponse = {
  verificationId: string;
};

type SubmitInteractionResponse = {
  redirectTo: string;
};

const isExpiredSetCookie = (setCookie: string) => {
  const lowerCased = setCookie.toLowerCase();
  return lowerCased.includes('max-age=0') || lowerCased.includes('expires=thu, 01 jan 1970');
};

const upsertCookie = (cookieJar: string[], setCookie: string) => {
  const cookieName = setCookie.split('=')[0];

  if (!cookieName) {
    return cookieJar;
  }

  const remaining = cookieJar.filter((cookie) => !cookie.startsWith(`${cookieName}=`));
  return isExpiredSetCookie(setCookie) ? remaining : [...remaining, setCookie];
};

const mergeCookies = (cookieJar: string[], response: Response) => {
  return response.headers
    .getSetCookie()
    .reduce((cookies, setCookie) => upsertCookie(cookies, setCookie), cookieJar);
};

export const getCookieHeader = (cookieJar: string[]) => cookieJar.join('; ');

const getCookieValue = (cookieJar: string[], cookieName: string) =>
  cookieJar
    .map((cookie) => cookie.split(';')[0] ?? '')
    .find((cookie) => cookie.startsWith(`${cookieName}=`))
    ?.slice(cookieName.length + 1);

export const request = async (url: string, init: Options = {}, cookieJar: string[] = []) => {
  const requestOptions = {
    ...init,
    headers: {
      ...(cookieJar.length > 0 ? { cookie: getCookieHeader(cookieJar) } : {}),
      ...init.headers,
    },
    redirect: 'manual',
    throwHttpErrors: false,
  } satisfies Options;

  const response = await (url.startsWith('http://') || url.startsWith('https://')
    ? ky(url, requestOptions)
    : baseApi(url.replace(/^\//, ''), requestOptions));

  return {
    cookieJar: mergeCookies(cookieJar, response),
    response,
  };
};

const requestJson = async <T>(url: string, init: Options = {}, cookieJar: string[] = []) => {
  const { response, cookieJar: nextCookieJar } = await request(url, init, cookieJar);

  return {
    cookieJar: nextCookieJar,
    data: await response.json<T>(),
    response,
  };
};

const followRedirects = async (
  url: string,
  cookieJar: string[] = [],
  attempts = 10
): Promise<{ cookieJar: string[]; response: Response }> => {
  if (attempts <= 0) {
    throw new Error('Too many redirects while preparing the device flow consent test');
  }

  const { response, cookieJar: nextCookieJar } = await request(url, {}, cookieJar);
  const location = response.headers.get('location');

  if (!location || response.status < 300 || response.status >= 400) {
    return { cookieJar: nextCookieJar, response };
  }

  return followRedirects(location, nextCookieJar, attempts - 1);
};

export const confirmDeviceCode = async (
  deviceAuthorization: DeviceAuthorizationResponse,
  cookieJar: string[] = []
) => {
  const { cookieJar: verificationCookieJar } = await followRedirects(
    deviceAuthorization.verification_uri,
    cookieJar
  );
  const deviceFlowXsrf = getCookieValue(verificationCookieJar, String(deviceFlowXsrfCookieKey));

  expect(deviceFlowXsrf).toBeTruthy();

  return request(
    oidcRoutes.codeVerification,
    {
      body: new URLSearchParams({
        confirm: 'yes',
        user_code: deviceAuthorization.user_code,
        xsrf: deviceFlowXsrf ?? '',
      }),
      method: 'POST',
    },
    verificationCookieJar
  );
};

export const signInAndSubmitDeviceInteraction = async (
  signInCookieJar: string[],
  username: string,
  password: string
) => {
  const { cookieJar: interactionCookieJar } = await request(
    '/api/experience',
    { json: { interactionEvent: InteractionEvent.SignIn }, method: 'PUT' },
    signInCookieJar
  );
  const {
    cookieJar: passwordCookieJar,
    data: { verificationId },
  } = await requestJson<PasswordVerificationResponse>(
    '/api/experience/verification/password',
    {
      json: {
        identifier: { type: SignInIdentifier.Username, value: username },
        password,
      },
      method: 'POST',
    },
    interactionCookieJar
  );
  const { cookieJar: identifiedCookieJar } = await request(
    '/api/experience/identification',
    { json: { verificationId }, method: 'POST' },
    passwordCookieJar
  );
  const {
    cookieJar: submitCookieJar,
    data: { redirectTo },
  } = await requestJson<SubmitInteractionResponse>(
    '/api/experience/submit',
    { method: 'POST' },
    identifiedCookieJar
  );

  return request(redirectTo, {}, submitCookieJar);
};

import { GoogleConnector } from '@logto/connector-kit';
import { fromUint8Array } from 'js-base64';

import { logtoGoogleOneTapCookie } from '@/utils/cookies';

export const generateRandomString = (length = 8) =>
  fromUint8Array(crypto.getRandomValues(new Uint8Array(length)), true);

export const parseQueryParameters = (parameters: string | URLSearchParams) => {
  const searchParameters =
    parameters instanceof URLSearchParams ? parameters : new URLSearchParams(parameters);

  // `URLSearchParams` has already decoded the values. Decoding them again would throw on a literal
  // `%` and corrupt values that contain a percent-encoded sequence.
  const result = Object.fromEntries(searchParameters.entries());

  if (logtoGoogleOneTapCookie) {
    // eslint-disable-next-line @silverhand/fp/no-mutation
    result[GoogleConnector.oneTapParams.credential] = logtoGoogleOneTapCookie;
  }

  return result;
};

export const queryStringify = (parameters: URLSearchParams | Record<string, string>) => {
  const searchParameters =
    parameters instanceof URLSearchParams ? parameters : new URLSearchParams(parameters);

  return searchParameters.toString();
};

export const getSearchParameters = (parameters: string | URLSearchParams, key: string) => {
  const searchParameters =
    parameters instanceof URLSearchParams ? parameters : new URLSearchParams(parameters);

  return searchParameters.get(key) ?? undefined;
};

export type Entries<T> = Array<
  {
    [K in keyof T]: [K, T[K]];
  }[keyof T]
>;

export const entries = <T extends Record<string, unknown>>(object: T): Entries<T> =>
  // eslint-disable-next-line no-restricted-syntax
  Object.entries(object) as Entries<T>;

export const fromEntries = <T extends Record<string, unknown>>(entries: Entries<T>) =>
  // eslint-disable-next-line no-restricted-syntax
  Object.fromEntries(entries) as T;

export const isKeyOf = <T extends Record<string, unknown>>(
  key: string | number | symbol,
  object: T
): key is keyof T => key in object;

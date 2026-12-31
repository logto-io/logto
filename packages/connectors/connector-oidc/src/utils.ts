import { yes } from '@silverhand/essentials';

import { ConnectorError, ConnectorErrorCodes, parseJson } from '@logto/connector-kit';
import { requestTokenEndpoint } from '@logto/connector-oauth';
import { PhoneNumberParser } from '@logto/shared/universal';
import { type JWTPayload } from 'jose';
import { type KyResponse } from 'ky';

import type { AccessTokenResponse, OidcConnectorConfig } from './types.js';
import { accessTokenResponseGuard, authResponseGuard } from './types.js';

const accessTokenResponseHandler = async (response: KyResponse): Promise<AccessTokenResponse> => {
  const result = accessTokenResponseGuard.safeParse(parseJson(await response.text()));

  if (!result.success) {
    throw new ConnectorError(ConnectorErrorCodes.InvalidResponse, result.error);
  }

  return result.data;
};

export const getIdToken = async (
  config: OidcConnectorConfig,
  data: unknown,
  redirectUri: string
) => {
  const result = authResponseGuard.safeParse(data);

  if (!result.success) {
    throw new ConnectorError(ConnectorErrorCodes.General, data);
  }

  const { code } = result.data;

  const {
    tokenEndpoint,
    grantType,
    clientId,
    clientSecret,
    tokenEndpointAuthMethod,
    clientSecretJwtSigningAlgorithm,
    customConfig,
  } = config;

  const tokenResponse = await requestTokenEndpoint({
    tokenEndpoint,
    tokenEndpointAuthOptions: {
      method: tokenEndpointAuthMethod,
      clientSecretJwtSigningAlgorithm,
    },
    tokenRequestBody: {
      grantType,
      code,
      redirectUri,
      clientId,
      clientSecret,
      ...customConfig,
    },
  });

  return accessTokenResponseHandler(tokenResponse);
};

export const getAccessTokenByRefreshToken = async (
  config: OidcConnectorConfig,
  refreshToken: string
) => {
  const {
    tokenEndpoint,
    clientId,
    clientSecret,
    tokenEndpointAuthMethod,
    clientSecretJwtSigningAlgorithm,
    customConfig,
  } = config;

  const tokenResponse = await requestTokenEndpoint({
    tokenEndpoint,
    tokenEndpointAuthOptions: {
      method: tokenEndpointAuthMethod,
      clientSecretJwtSigningAlgorithm,
    },
    tokenRequestBody: {
      grantType: 'refresh_token',
      refreshToken,
      clientId,
      clientSecret,
      ...customConfig,
    },
  });

  return accessTokenResponseHandler(tokenResponse);
};

/**
 * A phone number with nothing attached: digits and the visual separators of RFC 3966, plus spaces.
 *
 * @see https://www.rfc-editor.org/rfc/rfc3966#section-3
 */
const plainPhoneNumberRegEx = /^\+?[\d\s().-]+$/;

/**
 * Get the verified phone number from the standard claims `phone_number` and `phone_number_verified`,
 * in the digits-only format Logto stores.
 *
 * These claims are optional, so a missing, unverified or malformed value never fails the sign-in.
 *
 * A number with an extension (`+1 (604) 555-1234;ext=5678`) is ignored too. Logto cannot store the extension, and
 * without it, everyone behind the same main number would share one phone number and could be linked to one account.
 *
 * @param options.fallback The verified value of the non-standard claim `phone`, which some providers use.
 * @see https://openid.net/specs/openid-connect-core-1_0.html#StandardClaims
 */
export const getVerifiedPhone = (
  { phone_number: phoneNumber, phone_number_verified: isVerified }: JWTPayload,
  { acceptStringTypedBoolean, fallback }: { acceptStringTypedBoolean: boolean; fallback?: string }
): string | undefined => {
  const isPhoneVerified =
    isVerified === true ||
    (acceptStringTypedBoolean && typeof isVerified === 'string' && yes(isVerified));

  if (
    !isPhoneVerified ||
    typeof phoneNumber !== 'string' ||
    !plainPhoneNumberRegEx.test(phoneNumber)
  ) {
    return fallback;
  }

  return new PhoneNumberParser(phoneNumber).internationalNumber ?? fallback;
};

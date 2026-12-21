import {
  type EnterpriseSsoTokenSetSecret,
  type SocialTokenSetSecret,
  type TokenSetMetadata,
  tokenSetMetadataGuard,
} from '@logto/schemas';
import { conditional } from '@silverhand/essentials';

import { EnvSet } from '#src/env-set/index.js';
import RequestError, { RateLimitRequestError } from '#src/errors/RequestError/index.js';
import SecretQueries from '#src/queries/secret.js';
import type Libraries from '#src/tenants/Libraries.js';
import assertThat from '#src/utils/assert-that.js';
import { decryptTokens, encryptTokenResponse } from '#src/utils/secret-encryption.js';

type ProviderTokenSetSecret = SocialTokenSetSecret | EnterpriseSsoTokenSetSecret;

export const formatTokenResponse = (
  access_token: string,
  identityId: string,
  metadata: TokenSetMetadata,
  now = Math.floor(Date.now() / 1000)
) => {
  const { expiresAt, scope, tokenType } = metadata;

  const expires_in = expiresAt ? expiresAt - now : undefined;

  return {
    access_token,
    identity_id: identityId,
    ...conditional(scope && { scope }),
    ...conditional(tokenType && { token_type: tokenType }),
    ...conditional(expires_in && { expires_in }),
  };
};

type ProviderTokenResponse = ReturnType<typeof formatTokenResponse>;

export const createProviderTokenLibrary = (
  secrets: SecretQueries,
  socials: Pick<Libraries['socials'], 'getTokenSetRefresher'>,
  ssoConnectors: Pick<Libraries['ssoConnectors'], 'getTokenSetRefresher'>
) => {
  // Both APIs authorize independently before reaching this tenant's in-flight refreshes.
  const pendingRefreshes = new Map<string, Promise<ProviderTokenResponse>>();

  // Leave pool capacity for other requests while a provider is slow.
  const maxConcurrentRefreshes = Math.max(1, Math.floor(EnvSet.values.databasePoolSize / 4));

  const rotateToken = async (secret: ProviderTokenSetSecret) => {
    const { id, identityId } = secret;
    const refresh =
      'ssoConnectorId' in secret
        ? await ssoConnectors.getTokenSetRefresher(secret.ssoConnectorId)
        : await socials.getTokenSetRefresher(secret.connectorId);

    // Do not replay a transaction that may already have rotated the token at the provider.
    return secrets.pool.transaction(async (transaction) => {
      const transactionSecrets = new SecretQueries(transaction);
      const locked = await transactionSecrets.findTokenSetForUpdate(id);
      assertThat(locked, 'secrets.third_party_token_set.token_not_found', 404);
      // A concurrent Account or Management API request may already have rotated this grant.
      const current = decryptTokens(locked);
      const metadata = tokenSetMetadataGuard.parse(locked.metadata);
      if (!metadata.expiresAt || metadata.expiresAt > Math.floor(Date.now() / 1000)) {
        return formatTokenResponse(current.access_token, identityId, metadata);
      }
      assertThat(current.refresh_token, 'secrets.third_party_token_set.access_token_expired', 401);
      const refreshed = await refresh(current.refresh_token);
      // Some providers issue a refresh token only on the initial authorization.
      const { tokenSecret, metadata: refreshedMetadata } = encryptTokenResponse({
        ...refreshed,
        refresh_token: refreshed.refresh_token ?? current.refresh_token,
      });
      await transactionSecrets.updateById(id, { ...tokenSecret, metadata: refreshedMetadata });
      return formatTokenResponse(refreshed.access_token, identityId, refreshedMetadata);
    }, 0);
  };

  const retrieveAccessToken = async (
    tokenSetSecret: ProviderTokenSetSecret
  ): Promise<ProviderTokenResponse> => {
    const { id, identityId, metadata } = tokenSetSecret;
    const { access_token, refresh_token } = decryptTokens(tokenSetSecret);

    if (!access_token) {
      throw new RequestError({
        code: 'secrets.third_party_token_set.token_not_found',
        status: 404,
      });
    }

    const { expiresAt } = metadata;
    const now = Math.floor(Date.now() / 1000);

    if (!expiresAt || now < expiresAt) {
      return formatTokenResponse(access_token, identityId, metadata, now);
    }

    if (!refresh_token) {
      await secrets.deleteById(id);
      throw new RequestError({
        code: 'secrets.third_party_token_set.access_token_expired',
        status: 401,
      });
    }

    const pending = pendingRefreshes.get(id);
    if (pending) {
      return pending;
    }

    // This request has not called the provider, so it is safe to retry once a slot frees up.
    if (pendingRefreshes.size >= maxConcurrentRefreshes) {
      throw new RateLimitRequestError('request.rate_limited', 1);
    }
    const refresh = rotateToken(tokenSetSecret);
    pendingRefreshes.set(id, refresh);
    try {
      return await refresh;
    } finally {
      pendingRefreshes.delete(id);
    }
  };

  return { retrieveAccessToken };
};

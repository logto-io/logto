import { UserScope } from '@logto/core-kit';
import {
  getThirdPartyAccessTokenResponseGuard,
  VerificationType,
  tokenSetMetadataGuard,
} from '@logto/schemas';
import compose from 'koa-compose';
import { z } from 'zod';

import { EnvSet } from '#src/env-set/index.js';
import RequestError from '#src/errors/RequestError/index.js';
import { formatTokenResponse } from '#src/libraries/provider-token.js';
import { buildVerificationRecordByIdAndType } from '#src/libraries/verification.js';
import koaAuditLog from '#src/middleware/koa-audit-log.js';
import koaGuard from '#src/middleware/koa-guard.js';
import koaLogProviderTokenRetrieval from '#src/middleware/koa-log-provider-token-retrieval.js';
import { assertFirstPartyClient } from '#src/utils/assert-first-party-client.js';
import assertThat from '#src/utils/assert-that.js';
import { decryptTokens } from '#src/utils/secret-encryption.js';

import { type UserRouter, type RouterInitArgs } from '../types.js';
import { getProviderAccessToken } from '../utils/get-provider-access-token.js';

import { accountApiPrefix } from './constants.js';

export default function thirdPartyTokensRoutes<T extends UserRouter>(
  ...[router, { queries, libraries }]: RouterInitArgs<T>
) {
  const {
    secrets: secretsQueries,
    users: { findUserByIdentity },
  } = queries;

  const {
    socials: { upsertSocialTokenSetSecret },
  } = libraries;

  // Provider token auditing is in development. Existing Account API routes remain available.
  const audit = compose(
    EnvSet.values.isDevFeaturesEnabled
      ? [koaAuditLog(queries), koaLogProviderTokenRetrieval('account')]
      : []
  );

  // Provider token identity metadata is in development. Preserve the released response shape.
  const response = EnvSet.values.isDevFeaturesEnabled
    ? getThirdPartyAccessTokenResponseGuard.required({ identity_id: true })
    : getThirdPartyAccessTokenResponseGuard.omit({ identity_id: true });

  router.get(
    `${accountApiPrefix}/identities/:target/access-token`,
    audit,
    koaGuard({
      params: z.object({
        target: z.string().min(1),
      }),
      status: [200, 404, 403, 401, 422, 429, 502],
      response,
    }),
    async (ctx, next) => {
      const { id: userId, scopes, clientId } = ctx.auth;
      const { target } = ctx.guard.params;

      // A stored provider token is a bearer credential for the upstream provider, not a profile
      // attribute, so it stays within the first-party boundary the other credential-bearing
      // account routes enforce.
      await assertFirstPartyClient(queries, clientId);
      // Stored provider tokens are identity data; require the same `identities` scope as the
      // other social/SSO identity endpoints.
      assertThat(scopes.has(UserScope.Identities), 'auth.forbidden', 403);

      const tokenSetSecret = await secretsQueries.findSocialTokenSetSecretByUserIdAndTarget(
        userId,
        target
      );

      if (!tokenSetSecret) {
        throw new RequestError({
          code: 'secrets.third_party_token_set.token_not_found',
          status: 404,
        });
      }

      ctx.body = await getProviderAccessToken(ctx, libraries.providerTokens, tokenSetSecret);

      return next();
    }
  );

  router.get(
    `${accountApiPrefix}/sso-identities/:connectorId/access-token`,
    audit,
    koaGuard({
      params: z.object({
        connectorId: z.string().min(1),
      }),
      status: [200, 404, 403, 401, 429],
      response,
    }),
    async (ctx, next) => {
      const { id: userId, scopes, clientId } = ctx.auth;
      const { connectorId } = ctx.guard.params;

      await assertFirstPartyClient(queries, clientId);
      // Stored provider tokens are identity data; require the same `identities` scope as the
      // other social/SSO identity endpoints.
      assertThat(scopes.has(UserScope.Identities), 'auth.forbidden', 403);

      const tokenSetSecret =
        await secretsQueries.findEnterpriseSsoTokenSetSecretByUserIdAndConnectorId(
          userId,
          connectorId
        );

      if (!tokenSetSecret) {
        throw new RequestError({
          code: 'secrets.third_party_token_set.token_not_found',
          status: 404,
        });
      }

      ctx.body = await getProviderAccessToken(ctx, libraries.providerTokens, tokenSetSecret);

      return next();
    }
  );

  router.put(
    `${accountApiPrefix}/identities/:target/access-token`,
    audit,
    koaGuard({
      params: z.object({
        target: z.string().min(1),
      }),
      body: z.object({
        verificationRecordId: z.string().min(1),
      }),
      status: [200, 403, 401, 422],
      response,
    }),
    async (ctx, next) => {
      const { id: userId, scopes, clientId } = ctx.auth;
      const { target } = ctx.guard.params;
      const { verificationRecordId } = ctx.guard.body;

      await assertFirstPartyClient(queries, clientId);
      // Stored provider tokens are identity data; require the same `identities` scope as the
      // other social/SSO identity endpoints.
      assertThat(scopes.has(UserScope.Identities), 'auth.forbidden', 403);

      const socialVerificationRecord = await buildVerificationRecordByIdAndType({
        type: VerificationType.Social,
        id: verificationRecordId,
        queries,
        libraries,
      });
      assertThat(socialVerificationRecord.isVerified, 'verification_record.not_found');

      const {
        socialIdentity: { target: identityTarget, userInfo },
      } = await socialVerificationRecord.toUserProfile();

      assertThat(
        identityTarget === target,
        new RequestError({
          code: 'verification_record.social_verification.invalid_target',
          status: 422,
          expected: target,
          actual: identityTarget,
        })
      );

      const user = await findUserByIdentity(target, userInfo.id);

      assertThat(
        user && user.id === userId,
        new RequestError({
          code: 'user.identity_not_exists_in_current_user',
          status: 422,
        })
      );

      const tokenSecret = await socialVerificationRecord.getTokenSetSecret();

      assertThat(
        tokenSecret,
        new RequestError({
          code: 'verification_record.social_verification.token_response_not_found',
          status: 422,
        })
      );

      const { metadata, iv, authTag, encryptedDek, ciphertext } = await upsertSocialTokenSetSecret(
        user.id,
        tokenSecret
      );

      const { access_token } = decryptTokens({
        iv,
        encryptedDek,
        ciphertext,
        authTag,
      });

      // Validate the token metadata format, make typescript happy
      const socialTokenSetMetadata = tokenSetMetadataGuard.parse(metadata);
      ctx.body = formatTokenResponse(
        access_token,
        tokenSecret.socialConnectorRelationPayload.identityId,
        socialTokenSetMetadata
      );

      return next();
    }
  );
}

import {
  ConnectorType,
  getThirdPartyAccessTokenResponseGuard,
  PredefinedScope,
} from '@logto/schemas';
import { z } from 'zod';

import { EnvSet } from '#src/env-set/index.js';
import koaAuditLog from '#src/middleware/koa-audit-log.js';
import koaGuard from '#src/middleware/koa-guard.js';
import koaLogProviderTokenRetrieval from '#src/middleware/koa-log-provider-token-retrieval.js';
import koaManagementApiPermission from '#src/middleware/koa-management-api-permission.js';
import { assertNotReadOnly } from '#src/middleware/koa-read-only-access.js';
import assertThat from '#src/utils/assert-that.js';

import type { ManagementApiRouter, RouterInitArgs } from '../types.js';
import { getProviderAccessToken } from '../utils/get-provider-access-token.js';

export default function providerTokenRoutes<T extends ManagementApiRouter>(
  ...[router, { queries, libraries }]: RouterInitArgs<T>
) {
  // Management API retrieval of stored provider access tokens.
  if (!EnvSet.values.isDevFeaturesEnabled) {
    return;
  }

  router.get(
    '/users/:userId/social-connectors/:connectorId/access-token',
    koaManagementApiPermission(PredefinedScope.All),
    koaAuditLog(queries),
    koaLogProviderTokenRetrieval('management'),
    koaGuard({
      params: z.object({ userId: z.string().min(1), connectorId: z.string().min(1) }),
      response: getThirdPartyAccessTokenResponseGuard.required({ identity_id: true }),
      status: [200, 401, 403, 404, 422, 429, 502],
    }),
    async (ctx, next) => {
      const { userId, connectorId } = ctx.guard.params;
      ctx.set('Cache-Control', 'no-store');
      assertNotReadOnly(ctx.auth);
      assertThat(
        ctx.auth.type === 'app' &&
          (await queries.applicationProviderTokenGrants.has(ctx.auth.id, connectorId)),
        'auth.forbidden',
        403
      );

      const connector = await libraries.socials.getConnector(connectorId);
      assertThat(
        connector.type === ConnectorType.Social &&
          connector.metadata.isTokenStorageSupported &&
          connector.dbEntry.enableTokenStorage,
        'connector.token_storage_not_supported',
        422
      );

      const user = await queries.users.findUserById(userId);
      ctx.prependAllLogEntries({ userId: user.id });
      assertThat(!user.isSuspended, 'user.suspended', 403);
      const identity = user.identities[connector.metadata.target];
      assertThat(identity, 'user.identity_not_exist', 404);

      const secret = await queries.secrets.findSocialTokenSetSecretByUserIdAndTarget(
        user.id,
        connector.metadata.target,
        { connectorId, identityId: identity.userId }
      );
      assertThat(secret, 'secrets.third_party_token_set.token_not_found', 404);
      ctx.body = await getProviderAccessToken(ctx, libraries.providerTokens, secret);
      return next();
    }
  );
}

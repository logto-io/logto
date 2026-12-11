import { providerToken } from '@logto/schemas';
import type { MiddlewareType } from 'koa';

import { getClientIdentifierPayload } from '#src/oidc/cimd/index.js';

import type { WithLogContext } from './koa-audit-log.js';
import type { WithAuthContext } from './koa-auth/index.js';

/** Record one retrieval event per request, even when requests share a token refresh. */
export default function koaLogProviderTokenRetrieval(
  api: 'account' | 'management'
): MiddlewareType<unknown, WithLogContext<WithAuthContext>> {
  return async (ctx, next) => {
    const { target, connectorId } = ctx.params;
    ctx.createLog(`${providerToken.prefix}.${providerToken.Type.Retrieve}`).append({
      api,
      method: ctx.method,
      ...(api === 'account'
        ? { userId: ctx.auth.id, ...getClientIdentifierPayload(ctx.auth.clientId) }
        : { applicationId: ctx.auth.type === 'app' ? ctx.auth.id : undefined }),
      target,
      connectorId,
    });

    return next();
  };
}

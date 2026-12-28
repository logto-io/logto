import { userClaims } from '@logto/core-kit';
import type { MiddlewareType } from 'koa';

import type { EnvSet } from '#src/env-set/index.js';
import { assertLogContext } from '#src/middleware/koa-audit-log.js';
import { shouldTreatAsCimdClient } from '#src/oidc/cimd/index.js';
import type Queries from '#src/tenants/Queries.js';

/**
 * Some MCP clients request every scope in the discovery document, and the provider rejects the
 * whole request when the tenant has not enabled one of the user scopes for CIMD clients. Drop
 * those scopes instead (RFC 6749 §3.3); the token response carries the scope actually issued.
 *
 * Pushed authorization request bodies are not covered.
 */
export default function koaCimdIgnoreUnavailableUserScopes<StateT, ContextT, ResponseBodyT>(
  envSet: EnvSet,
  { cimd, logtoConfigs: { getCimdConfig } }: Queries
): MiddlewareType<StateT, ContextT, ResponseBodyT> {
  return async (ctx, next) => {
    const { query } = ctx.request;
    const { client_id: clientId, scope } = query;

    // Array values are duplicated parameters, which the provider rejects as they are.
    if (
      ctx.path !== '/auth' ||
      typeof clientId !== 'string' ||
      typeof scope !== 'string' ||
      !shouldTreatAsCimdClient(envSet, clientId)
    ) {
      return next();
    }

    const scopes = scope.split(' ');
    const requestedUserScopes = scopes.filter((value) => Object.hasOwn(userClaims, value));

    if (requestedUserScopes.length === 0) {
      return next();
    }

    const { ignoreUnavailableUserScopes } = await getCimdConfig();

    if (!ignoreUnavailableUserScopes) {
      return next();
    }

    const enabledUserScopes = new Set<string>(await cimd.userScopes.findAll());
    const ignoredUserScopes = requestedUserScopes.filter((value) => !enabledUserScopes.has(value));

    if (ignoredUserScopes.length === 0) {
      return next();
    }

    ctx.request.query = {
      ...query,
      scope: scopes.filter((value) => !ignoredUserScopes.includes(value)).join(' '),
    };

    await next();

    // Only reaches the entries created so far, so it has to run after the provider.
    assertLogContext(ctx);
    ctx.prependAllLogEntries({ ignoredUserScopes });
  };
}

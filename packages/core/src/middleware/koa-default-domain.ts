import { getManagementApiResourceIndicator, getMapiProxyClientId } from '@logto/schemas';
import { trySafe } from '@silverhand/essentials';
import { createLocalJWKSet, jwtVerify } from 'jose';
import type { MiddlewareType } from 'koa';

import { isValidStatusApiKey } from '#src/routes/status.js';
import type Libraries from '#src/tenants/Libraries.js';
import { supportsDefaultDomainControl } from '#src/utils/domain.js';

import {
  extractBearerTokenFromHeaders,
  getAdminTenantTokenValidationSet,
} from './koa-auth/utils.js';

/** Verify the tenant's management client. Each route still enforces its own permissions. */
const isTenantManagementClient = async (tenantId: string, authorization: string) => {
  const token = extractBearerTokenFromHeaders({ authorization });
  const { issuer, keys } = await getAdminTenantTokenValidationSet();
  const clientId = getMapiProxyClientId(tenantId);
  const { payload } = await jwtVerify(token, createLocalJWKSet({ keys }), {
    issuer,
    audience: getManagementApiResourceIndicator(tenantId),
    subject: clientId,
  });

  return payload.client_id === clientId;
};

export default function koaDefaultDomain(
  tenantId: string,
  { domains }: Libraries,
  customDomain?: string
): MiddlewareType {
  if (!supportsDefaultDomainControl(tenantId) || customDomain) {
    return async (_, next) => next();
  }

  return async (ctx, next) => {
    if (
      ctx.method === 'GET' &&
      ctx.path === '/api/status' &&
      isValidStatusApiKey(ctx.headers['logto-status-api-key'])
    ) {
      return next();
    }

    const { isDefaultDomainEnabled } = await domains.getDefaultDomainConfig();
    if (isDefaultDomainEnabled) {
      return next();
    }

    const { authorization } = ctx.headers;
    if (authorization && (await trySafe(isTenantManagementClient(tenantId, authorization)))) {
      await next();
      // Keep authenticated responses off shared caches while public access is disabled.
      ctx.set('Cache-Control', 'private, no-store');
      return;
    }

    ctx.status = 403;
    ctx.set('Cache-Control', 'no-store');
  };
}

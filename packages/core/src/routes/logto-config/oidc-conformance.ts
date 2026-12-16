import { ManagementApiScope, oidcConformanceConfigGuard } from '@logto/schemas';

import { EnvSet } from '#src/env-set/index.js';
import koaGuard from '#src/middleware/koa-guard.js';
import koaManagementApiPermission from '#src/middleware/koa-management-api-permission.js';

import type { ManagementApiRouter, RouterInitArgs } from '../types.js';

const response = oidcConformanceConfigGuard.required();

export default function oidcConformanceRoutes<T extends ManagementApiRouter>(
  ...[router, tenant]: RouterInitArgs<T>
) {
  // DEV: OIDC conformance
  if (!EnvSet.values.isDevFeaturesEnabled) {
    return;
  }

  const { getOidcConformanceConfig } = tenant.logtoConfigs;
  const { upsertOidcConformanceConfig } = tenant.queries.logtoConfigs;

  router.get(
    '/configs/oidc-conformance',
    koaManagementApiPermission(ManagementApiScope.ReadTenantSettings),
    koaGuard({ response, status: [200] }),
    async (ctx, next) => {
      ctx.body = await getOidcConformanceConfig();

      return next();
    }
  );

  router.patch(
    '/configs/oidc-conformance',
    koaGuard({ body: oidcConformanceConfigGuard, response, status: [200] }),
    async (ctx, next) => {
      const current = await getOidcConformanceConfig();
      const updated = { ...current, ...ctx.guard.body };
      await upsertOidcConformanceConfig(updated);

      ctx.body = updated;

      return next();
    }
  );
}

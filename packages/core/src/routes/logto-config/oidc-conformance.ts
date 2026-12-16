import { ManagementApiScope, oidcConformanceConfigGuard, PredefinedScope } from '@logto/schemas';

import koaGuard from '#src/middleware/koa-guard.js';
import koaManagementApiPermission from '#src/middleware/koa-management-api-permission.js';

import type { ManagementApiRouter, RouterInitArgs } from '../types.js';

const response = oidcConformanceConfigGuard.required();

export default function oidcConformanceRoutes<T extends ManagementApiRouter>(
  ...[router, tenant]: RouterInitArgs<T>
) {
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
    koaManagementApiPermission(PredefinedScope.All),
    koaGuard({ body: oidcConformanceConfigGuard, response, status: [200] }),
    async (ctx, next) => {
      const { body } = ctx.guard;
      if (body.updatedAtInSeconds === undefined) {
        ctx.body = await getOidcConformanceConfig();
        return next();
      }

      await upsertOidcConformanceConfig(body);
      ctx.body = body;

      return next();
    }
  );
}

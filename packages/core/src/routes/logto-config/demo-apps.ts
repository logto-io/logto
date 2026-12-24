import { demoAppsConfigGuard, ManagementApiScope } from '@logto/schemas';

import { getDemoAppsConfig } from '#src/libraries/demo-apps.js';
import koaGuard from '#src/middleware/koa-guard.js';
import koaManagementApiPermission from '#src/middleware/koa-management-api-permission.js';

import type { ManagementApiRouter, RouterInitArgs } from '../types.js';

export default function demoAppsRoutes<T extends ManagementApiRouter>(
  ...[router, { id, queries }]: RouterInitArgs<T>
) {
  router.get(
    '/configs/demo-apps',
    koaManagementApiPermission(ManagementApiScope.ReadTenantSettings),
    koaGuard({ response: demoAppsConfigGuard, status: [200] }),
    async (ctx, next) => {
      ctx.body = await getDemoAppsConfig(id, queries);
      return next();
    }
  );

  router.put(
    '/configs/demo-apps',
    koaGuard({ body: demoAppsConfigGuard, response: demoAppsConfigGuard, status: [200] }),
    async (ctx, next) => {
      await queries.logtoConfigs.upsertDemoAppsConfig(ctx.guard.body);
      ctx.body = ctx.guard.body;
      return next();
    }
  );
}

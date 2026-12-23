import { DevRetainedUsers, ManagementApiScope, TenantTag } from '@logto/schemas';
import { z } from 'zod';

import { EnvSet } from '#src/env-set/index.js';
import RequestError from '#src/errors/RequestError/index.js';
import koaGuard from '#src/middleware/koa-guard.js';
import koaManagementApiPermission from '#src/middleware/koa-management-api-permission.js';
import assertThat from '#src/utils/assert-that.js';

import type { ManagementApiRouter, RouterInitArgs } from './types.js';

const retainedUserLimit = 10;
const retainedUserGuard = DevRetainedUsers.guard.pick({ userId: true });

export default function devRetainedUserRoutes<T extends ManagementApiRouter>(
  ...[router, { queries }]: RouterInitArgs<T>
) {
  // DEV: Retained test users in companion Dev tenants
  if (!EnvSet.values.isCloud || !EnvSet.values.isDevFeaturesEnabled) {
    return;
  }

  const { devRetainedUsers } = queries;

  router.get(
    '/dev-retained-users',
    koaManagementApiPermission(ManagementApiScope.ReadUsers),
    koaGuard({
      response: z.object({ userIds: retainedUserGuard.shape.userId.array() }),
      status: [200],
    }),
    async (ctx, next) => {
      ctx.body = { userIds: await devRetainedUsers.listUserIds() };
      return next();
    }
  );

  router.post(
    '/dev-retained-users',
    koaManagementApiPermission(ManagementApiScope.UpdateUsers),
    koaGuard({
      body: retainedUserGuard,
      response: retainedUserGuard,
      status: [201, 400, 403, 404, 409],
    }),
    async (ctx, next) => {
      const { userId } = ctx.guard.body;
      assertThat(
        ctx.tenantTag === TenantTag.Development,
        'user.retention_requires_dev_tenant',
        403
      );

      // The pruner checks the companion link. Core only enforces the local soft limit on new IDs.
      const userIds = await devRetainedUsers.listUserIds();
      if (!userIds.includes(userId)) {
        assertThat(
          userIds.length < retainedUserLimit,
          new RequestError({
            code: 'user.retention_limit_exceeded',
            status: 409,
            limit: retainedUserLimit,
          })
        );
        await devRetainedUsers.insert(userId);
      }

      ctx.body = { userId };
      ctx.status = 201;
      return next();
    }
  );

  router.delete(
    '/dev-retained-users/:userId',
    koaManagementApiPermission(ManagementApiScope.UpdateUsers),
    koaGuard({ params: retainedUserGuard, status: [204, 400] }),
    async (ctx, next) => {
      await devRetainedUsers.deleteByUserId(ctx.guard.params.userId);
      ctx.status = 204;
      return next();
    }
  );
}

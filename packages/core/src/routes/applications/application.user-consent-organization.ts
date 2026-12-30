import { ManagementApiScope, Organizations, PredefinedScope } from '@logto/schemas';
import { z } from 'zod';

import { EnvSet } from '#src/env-set/index.js';
import koaGuard from '#src/middleware/koa-guard.js';
import koaManagementApiPermission from '#src/middleware/koa-management-api-permission.js';
import koaPagination from '#src/middleware/koa-pagination.js';

import { organizationResponseGuard } from '../organization/guards.js';
import { type ManagementApiRouter, type RouterInitArgs } from '../types.js';

export default function applicationUserConsentOrganizationRoutes<T extends ManagementApiRouter>(
  ...[
    router,
    {
      provider,
      queries: { applications, users },
      libraries: {
        session,
        applications: {
          getApplicationEnabledOrganizationConsentScopes,
          validateThirdPartyApplicationById,
          validateUserConsentOrganizationMembership,
        },
      },
    },
  ]: RouterInitArgs<T>
) {
  const params = Object.freeze({ id: z.string().min(1), userId: z.string().min(1) } as const);
  const userPath = '/applications/:id/users/:userId';
  const organizationPath = `${userPath}/consent-organizations`;

  // Guard application exists and is a third party application
  router.use(userPath, koaGuard({ params: z.object(params) }), async (ctx, next) => {
    const { id, userId } = ctx.guard.params;

    await validateThirdPartyApplicationById(id);

    // Ensure that the user exists.
    await users.findUserById(userId);

    return next();
  });

  // DEV: Incremental organization consent
  if (EnvSet.values.isDevFeaturesEnabled) {
    router.delete(
      `${userPath}/consent`,
      koaManagementApiPermission(PredefinedScope.All),
      koaGuard({ params: z.object(params), status: [204, 404, 422, 500] }),
      async (ctx, next) => {
        const { id, userId } = ctx.guard.params;
        await session.revokeUserApplication(provider, userId, id);

        ctx.status = 204;
        return next();
      }
    );
  }

  router.get(
    organizationPath,
    koaManagementApiPermission(ManagementApiScope.ReadApplications),
    koaPagination(),
    koaGuard({
      params: z.object(params),
      response: z.object({
        organizations: organizationResponseGuard.array(),
      }),
      status: [200, 404, 422],
    }),
    async (ctx, next) => {
      const { id, userId } = ctx.guard.params;

      const [totalCount, entities] = await applications.userConsentOrganizations.getEntities(
        Organizations,
        {
          applicationId: id,
          userId,
        },
        ctx.pagination
      );

      ctx.pagination.totalCount = totalCount;
      ctx.body = { organizations: entities };

      return next();
    }
  );

  router.put(
    organizationPath,
    koaGuard({
      params: z.object(params),
      body: z.object({ organizationIds: z.string().min(1).array() }),
      status: [204, 404, 422],
    }),
    async (ctx, next) => {
      const { id, userId } = ctx.guard.params;
      const { organizationIds } = ctx.guard.body;

      // Assert that user is a member of all organizations
      await validateUserConsentOrganizationMembership(userId, organizationIds);

      const defaultScopes =
        organizationIds.length > 0
          ? await getApplicationEnabledOrganizationConsentScopes(id)
          : { resourceScopes: {}, organizationScopes: [] };

      await applications.userConsentOrganizations.replace(
        id,
        userId,
        organizationIds,
        defaultScopes
      );

      ctx.status = 204;
      return next();
    }
  );

  router.post(
    organizationPath,
    koaGuard({
      params: z.object(params),
      body: z.object({ organizationIds: z.string().min(1).array().nonempty() }),
      status: [201, 404, 422],
    }),
    async (ctx, next) => {
      const { id, userId } = ctx.guard.params;
      const { organizationIds } = ctx.guard.body;

      // Assert that user is a member of all organizations
      await validateUserConsentOrganizationMembership(userId, organizationIds);

      const { resourceScopes, organizationScopes } =
        await getApplicationEnabledOrganizationConsentScopes(id);

      await applications.userConsentOrganizations.insert(
        ...organizationIds.map((organizationId) => ({
          applicationId: id,
          userId,
          organizationId,
          resourceScopes,
          organizationScopes,
        }))
      );

      ctx.status = 201;
      return next();
    }
  );

  router.delete(
    `${organizationPath}/:organizationId`,
    koaGuard({
      params: z.object({
        ...params,
        organizationId: z.string().min(1),
      }),
      status: [204, 404, 422],
    }),
    async (ctx, next) => {
      const { id, organizationId, userId } = ctx.guard.params;

      await applications.userConsentOrganizations.delete({
        applicationId: id,
        organizationId,
        userId,
      });

      ctx.status = 204;
      return next();
    }
  );
}

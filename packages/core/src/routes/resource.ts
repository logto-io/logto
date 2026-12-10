import {
  isManagementApi,
  ManagementApiScope,
  ProductEvent,
  Resources,
  Scopes,
} from '@logto/schemas';
import { generateStandardId } from '@logto/shared';
import { tryThat, yes } from '@silverhand/essentials';
import { boolean, object, string } from 'zod';

import RequestError from '#src/errors/RequestError/index.js';
import koaGuard from '#src/middleware/koa-guard.js';
import koaManagementApiPermission from '#src/middleware/koa-management-api-permission.js';
import koaPagination from '#src/middleware/koa-pagination.js';
import { koaQuotaGuard, koaReportSubscriptionUpdates } from '#src/middleware/koa-quota-guard.js';
import assertThat from '#src/utils/assert-that.js';
import { attachScopesToResources } from '#src/utils/resource.js';
import { parseSearchParamsForSearch } from '#src/utils/search.js';

import { captureEvent } from '../utils/posthog.js';

import type { ManagementApiRouter, RouterInitArgs } from './types.js';

export default function resourceRoutes<T extends ManagementApiRouter>(
  ...[
    router,
    {
      id: tenantId,
      queries,
      libraries: { quota },
    },
  ]: RouterInitArgs<T>
) {
  const {
    resources: {
      findTotalNumberOfResources,
      findAllResources,
      findResourceById,
      findResourceByIndicator,
      setDefaultResource,
      insertResource,
      updateResourceById,
      deleteResourceById,
    },
    scopes: scopeQueries,
  } = queries;

  router.get(
    '/resources',
    koaManagementApiPermission(ManagementApiScope.ReadApiResources),
    koaPagination({ isOptional: true }),
    koaGuard({
      query: object({
        includeScopes: string().optional(),
        excludeManagementApis: string().optional(),
        hasScopes: string().optional(),
        excludeRoleId: string().optional(),
      }),
      response: Resources.guard.extend({ scopes: Scopes.guard.array().optional() }).array(),
      status: [200, 400],
    }),
    async (ctx, next) => {
      const { limit, offset, disabled } = ctx.pagination;
      const { searchParams } = ctx.request.URL;
      const { includeScopes, excludeManagementApis, hasScopes, excludeRoleId } = ctx.guard.query;

      return tryThat(
        async () => {
          const search = parseSearchParamsForSearch(searchParams);
          const options = {
            excludeManagementApis: yes(excludeManagementApis),
            hasScopes: yes(hasScopes),
            excludeRoleId,
            search,
          };

          if (disabled) {
            const resources = await findAllResources(options);
            ctx.body = yes(includeScopes)
              ? await attachScopesToResources(resources, scopeQueries, excludeRoleId)
              : resources;

            return next();
          }

          const [{ count }, resources] = await Promise.all([
            findTotalNumberOfResources(options),
            findAllResources(options, limit, offset),
          ]);

          ctx.pagination.totalCount = count;
          ctx.body = yes(includeScopes)
            ? await attachScopesToResources(resources, scopeQueries, excludeRoleId)
            : resources;

          return next();
        },
        (error) => {
          if (error instanceof TypeError) {
            throw new RequestError(
              { code: 'request.invalid_input', details: error.message },
              error
            );
          }

          throw error;
        }
      );
    }
  );

  router.post(
    '/resources',
    koaQuotaGuard({ key: 'resourcesLimit', quota }),
    koaGuard({
      // Intentionally omit `isDefault` since it'll affect other rows.
      // Use the dedicated API `PATCH /resources/:id/is-default` to update.
      body: Resources.createGuard.omit({ id: true, isDefault: true }).extend({
        // Same rule as the console form: OIDC rejects authorization requests for non-URI indicators.
        indicator: string().min(1).url(),
      }),
      response: Resources.guard.extend({ scopes: Scopes.guard.array().optional() }),
      status: [201, 422],
    }),
    koaReportSubscriptionUpdates({
      key: 'resourcesLimit',
      quota,
    }),
    async (ctx, next) => {
      const { body } = ctx.guard;
      const { indicator } = body;

      assertThat(
        !(await findResourceByIndicator(indicator)),
        new RequestError({
          code: 'resource.resource_identifier_in_use',
          indicator,
          status: 422,
        })
      );

      const resource = await insertResource({
        id: generateStandardId(),
        ...body,
      });

      ctx.status = 201;
      ctx.body = { ...resource, scopes: [] };

      captureEvent({ tenantId, request: ctx.req }, ProductEvent.ApiResourceCreated);
      return next();
    }
  );

  router.get(
    '/resources/:id',
    koaManagementApiPermission(ManagementApiScope.ReadApiResources),
    koaGuard({
      params: object({ id: string().min(1) }),
      response: Resources.guard,
      status: [200, 404],
    }),
    async (ctx, next) => {
      const {
        params: { id },
      } = ctx.guard;

      const resource = await findResourceById(id);
      ctx.body = resource;

      return next();
    }
  );

  router.patch(
    '/resources/:id',
    koaGuard({
      params: object({ id: string().min(1) }),
      // Intentionally omit `isDefault` since it'll affect other rows.
      // Use the dedicated API `PATCH /resources/:id/is-default` to update.
      body: Resources.createGuard.omit({ id: true, indicator: true, isDefault: true }).partial(),
      response: Resources.guard,
      status: [200, 400, 404],
    }),
    async (ctx, next) => {
      const {
        params: { id },
        body,
      } = ctx.guard;

      const { indicator } = await findResourceById(id);
      assertThat(
        !isManagementApi(indicator),
        new RequestError({ code: 'resource.cannot_modify_management_api' })
      );

      const resource = await updateResourceById(id, body);
      ctx.body = resource;

      return next();
    }
  );

  router.patch(
    '/resources/:id/is-default',
    koaGuard({
      params: object({ id: string().min(1) }),
      body: object({ isDefault: boolean() }),
      response: Resources.guard,
      status: [200, 404],
    }),
    async (ctx, next) => {
      const {
        params: { id },
        body: { isDefault },
      } = ctx.guard;

      // Only 0 or 1 default resource is allowed per tenant, so use a dedicated transaction query for setting the default.
      ctx.body = await (isDefault ? setDefaultResource(id) : updateResourceById(id, { isDefault }));

      return next();
    }
  );

  router.delete(
    '/resources/:id',
    koaGuard({ params: object({ id: string().min(1) }), status: [204, 400, 404] }),
    koaReportSubscriptionUpdates({
      key: 'resourcesLimit',
      quota,
    }),
    async (ctx, next) => {
      const { id } = ctx.guard.params;
      const { indicator } = await findResourceById(id);

      assertThat(
        !isManagementApi(indicator),
        new RequestError({ code: 'resource.cannot_delete_management_api' })
      );
      await deleteResourceById(id);

      ctx.status = 204;

      captureEvent({ tenantId, request: ctx.req }, ProductEvent.ApiResourceDeleted);
      return next();
    }
  );
}

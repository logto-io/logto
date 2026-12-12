import {
  getManagementApiResourceIndicator,
  ManagementApiScope,
  scopeResponseGuard,
  Scopes,
} from '@logto/schemas';
import { generateStandardId } from '@logto/shared';
import { deduplicate, tryThat } from '@silverhand/essentials';
import { object, string } from 'zod';

import { EnvSet } from '#src/env-set/index.js';
import RequestError from '#src/errors/RequestError/index.js';
import koaGuard from '#src/middleware/koa-guard.js';
import koaManagementApiPermission from '#src/middleware/koa-management-api-permission.js';
import koaPagination from '#src/middleware/koa-pagination.js';
import { parseSearchParamsForSearch } from '#src/utils/search.js';

import type { ManagementApiRouter, RouterInitArgs } from './types.js';

export default function roleScopeRoutes<T extends ManagementApiRouter>(
  ...[router, { id: tenantId, queries, libraries }]: RouterInitArgs<T>
) {
  const {
    rolesScopes: {
      deleteRolesScope,
      findRolesScopesByRoleId,
      insertRolesScopes,
      replaceRolesScopes,
    },
    roles: { findRoleById },
    scopes: {
      findScopesByIds,
      findScopesByIdsAndResourceIndicator,
      countScopesByScopeIds,
      searchScopesByScopeIds,
    },
  } = queries;
  const {
    quota,
    roleScopes: { validateRoleScopeAssignment, validateRoleScopes },
    scopes: { attachResourceToScopes },
  } = libraries;

  router.get(
    '/roles/:id/scopes',
    koaManagementApiPermission(ManagementApiScope.ReadRoles),
    koaPagination({ isOptional: true }),
    koaGuard({
      params: object({ id: string().min(1) }),
      response: scopeResponseGuard.array(),
      status: [200, 400, 404],
    }),
    async (ctx, next) => {
      const {
        params: { id },
      } = ctx.guard;
      const { limit, offset, disabled } = ctx.pagination;
      const { searchParams } = ctx.request.URL;
      await findRoleById(id);

      return tryThat(
        async () => {
          const search = parseSearchParamsForSearch(searchParams);

          const rolesScopes = await findRolesScopesByRoleId(id);
          const scopeIds = rolesScopes.map(({ scopeId }) => scopeId);

          if (disabled) {
            const scopes = await searchScopesByScopeIds(scopeIds, search);

            ctx.body = await attachResourceToScopes(scopes);

            return next();
          }

          const [{ count }, scopes] = await Promise.all([
            countScopesByScopeIds(scopeIds, search),
            searchScopesByScopeIds(scopeIds, search, limit, offset),
          ]);

          // Return totalCount to pagination middleware
          ctx.pagination.totalCount = count;
          ctx.body = await attachResourceToScopes(scopes);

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
    '/roles/:id/scopes',
    koaGuard({
      params: object({ id: string().min(1) }),
      body: object({ scopeIds: string().min(1).array().nonempty() }),
      response: Scopes.guard.array(),
      status: [201, 400, 403, 404, 422],
    }),
    async (ctx, next) => {
      const {
        params: { id },
        body: { scopeIds },
      } = ctx.guard;

      // Fine-grained Management API access: exclude built-in Management API scopes from
      // `scopesPerRoleLimit` when dev features are enabled.
      if (EnvSet.values.isDevFeaturesEnabled) {
        const managementApiScopes = await findScopesByIdsAndResourceIndicator(
          scopeIds,
          getManagementApiResourceIndicator(tenantId)
        );
        const managementApiScopeIds = new Set(managementApiScopes.map(({ id }) => id));
        const nonManagementApiScopeCount = scopeIds.filter(
          (scopeId) => !managementApiScopeIds.has(scopeId)
        ).length;

        if (nonManagementApiScopeCount > 0) {
          await quota.guardTenantUsageByKey('scopesPerRoleLimit', {
            entityId: id,
            consumeUsageCount: nonManagementApiScopeCount,
          });
        }
      } else {
        await quota.guardTenantUsageByKey('scopesPerRoleLimit', {
          entityId: id,
          consumeUsageCount: scopeIds.length,
        });
      }

      await validateRoleScopeAssignment(scopeIds, id);
      await insertRolesScopes(
        scopeIds.map((scopeId) => ({ id: generateStandardId(), roleId: id, scopeId }))
      );

      /**
       * @deprecated
       *  Align with organization role scopes assignment.
       *  All relation assignment should not return the entity details at the body
       **/
      const newRolesScopes = await findRolesScopesByRoleId(id);
      const scopes = await findScopesByIds(newRolesScopes.map(({ scopeId }) => scopeId));
      ctx.body = scopes;
      ctx.status = 201;

      return next();
    }
  );

  // Fine-grained Management API access: support replacing a role's assigned scopes in one request.
  if (EnvSet.values.isDevFeaturesEnabled) {
    router.put(
      '/roles/:id/scopes',
      koaGuard({
        params: object({ id: string().min(1) }),
        body: object({ scopeIds: string().min(1).array() }),
        // Keep `400` because `validateRoleScopes` throws a non-`guard.*` 400 RequestError when
        // assigning Management API scopes to a User role.
        status: [204, 400, 403, 404],
      }),
      async (ctx, next) => {
        const {
          params: { id },
          body: { scopeIds },
        } = ctx.guard;

        const role = await findRoleById(id);
        const existingRolesScopes = await findRolesScopesByRoleId(id);
        const existingScopeIds = new Set(existingRolesScopes.map(({ scopeId }) => scopeId));
        const uniqueScopeIds = deduplicate(scopeIds);
        const targetScopeIds = new Set(uniqueScopeIds);

        const scopeIdsToAdd = uniqueScopeIds.filter((scopeId) => !existingScopeIds.has(scopeId));
        const scopeIdsToRemove = existingRolesScopes
          .map(({ scopeId }) => scopeId)
          .filter((scopeId) => !targetScopeIds.has(scopeId));

        if (scopeIdsToAdd.length > 0) {
          await validateRoleScopes(scopeIdsToAdd, role.type);

          const managementApiScopes = await findScopesByIdsAndResourceIndicator(
            [...scopeIdsToAdd, ...scopeIdsToRemove],
            getManagementApiResourceIndicator(tenantId)
          );
          const managementApiScopeIds = new Set(managementApiScopes.map(({ id }) => id));

          const nonManagementApiAddCount = scopeIdsToAdd.filter(
            (scopeId) => !managementApiScopeIds.has(scopeId)
          ).length;
          const nonManagementApiRemoveCount = scopeIdsToRemove.filter(
            (scopeId) => !managementApiScopeIds.has(scopeId)
          ).length;

          if (nonManagementApiAddCount > 0) {
            await quota.guardTenantUsageByKey('scopesPerRoleLimit', {
              entityId: id,
              consumeUsageCount: nonManagementApiAddCount - nonManagementApiRemoveCount,
            });
          }
        }

        await replaceRolesScopes(id, uniqueScopeIds);

        ctx.status = 204;

        return next();
      }
    );
  }

  router.delete(
    '/roles/:id/scopes/:scopeId',
    koaGuard({
      params: object({ id: string().min(1), scopeId: string().min(1) }),
      status: [204, 404],
    }),
    async (ctx, next) => {
      const {
        params: { id, scopeId },
      } = ctx.guard;
      await deleteRolesScope(id, scopeId);
      ctx.status = 204;

      return next();
    }
  );
}

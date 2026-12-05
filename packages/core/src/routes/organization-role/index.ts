import {
  isManagementApi,
  ManagementApiScope,
  OrganizationRoles,
  organizationRoleWithScopesGuard,
  ProductEvent,
  RoleType,
  type CreateOrganizationRole,
  type OrganizationRole,
  type OrganizationRoleKeys,
} from '@logto/schemas';
import { generateStandardId } from '@logto/shared';
import { deduplicate } from '@silverhand/essentials';
import { z } from 'zod';

import RequestError from '#src/errors/RequestError/index.js';
import { buildManagementApiContext } from '#src/libraries/hook/utils.js';
import koaGuard from '#src/middleware/koa-guard.js';
import koaManagementApiPermission from '#src/middleware/koa-management-api-permission.js';
import koaPagination from '#src/middleware/koa-pagination.js';
import { organizationRoleSearchKeys } from '#src/queries/organization/index.js';
import SchemaRouter from '#src/utils/SchemaRouter.js';
import assertThat from '#src/utils/assert-that.js';
import { parseSearchOptions } from '#src/utils/search.js';

import { captureEvent } from '../../utils/posthog.js';
import { errorHandler } from '../organization/utils.js';
import {
  type ManagementApiRouter,
  type ManagementApiRouterContext,
  type RouterInitArgs,
} from '../types.js';

export default function organizationRoleRoutes<T extends ManagementApiRouter>(
  ...[
    originalRouter,
    {
      id: tenantId,
      queries: { organizations, resources, scopes },
      libraries: { quota },
    },
  ]: RouterInitArgs<T>
) {
  const {
    roles,
    relations: { rolesScopes, rolesResourceScopes },
  } = organizations;

  const assertNoManagementApiScopes = async (scopeIds: readonly string[]) => {
    if (scopeIds.length === 0) {
      return;
    }

    const foundScopes = await scopes.findScopesByIds([...scopeIds]);
    const resourceIds = deduplicate(foundScopes.map(({ resourceId }) => resourceId));

    if (resourceIds.length === 0) {
      return;
    }

    const foundResources = await resources.findResourcesByIds(resourceIds);
    assertThat(
      foundResources.every(({ indicator }) => !isManagementApi(indicator)),
      new RequestError({
        code: 'role.management_api_scopes_not_assignable_to_organization_role',
        status: 422,
      })
    );
  };

  const router = new SchemaRouter<
    OrganizationRoleKeys,
    CreateOrganizationRole,
    OrganizationRole,
    unknown,
    ManagementApiRouterContext
  >(OrganizationRoles, roles, {
    middlewares: [],
    disabled: { get: true, post: true },
    errorHandler,
    searchFields: ['name'],
    permissions: {
      getById: ManagementApiScope.ReadOrganizationRoles,
    },
    hooks: {
      afterDelete: (ctx) =>
        captureEvent({ tenantId, request: ctx.req }, ProductEvent.OrganizationRoleDeleted),
    },
  });

  router.get(
    '/',
    koaManagementApiPermission(ManagementApiScope.ReadOrganizationRoles),
    koaPagination(),
    koaGuard({
      query: z.object({ q: z.string().optional() }),
      response: organizationRoleWithScopesGuard.array(),
      status: [200],
    }),
    async (ctx, next) => {
      const { limit, offset } = ctx.pagination;
      const search = parseSearchOptions(organizationRoleSearchKeys, ctx.guard.query);
      const [count, entities] = await roles.findAll(limit, offset, search);

      ctx.pagination.totalCount = count;
      ctx.body = entities;
      return next();
    }
  );

  /** Allows to carry an initial set of scopes for creating a new organization role. */
  type CreateOrganizationRolePayload = Omit<CreateOrganizationRole, 'id'> & {
    organizationScopeIds: string[];
    resourceScopeIds: string[];
  };

  const createGuard: z.ZodType<CreateOrganizationRolePayload, z.ZodTypeDef, unknown> =
    OrganizationRoles.createGuard
      .omit({
        id: true,
      })
      .extend({
        organizationScopeIds: z.array(z.string()).default([]),
        resourceScopeIds: z.array(z.string()).default([]),
      });

  router.post(
    '/',
    koaGuard({
      body: createGuard,
      response: OrganizationRoles.guard,
      status: [201, 422, 403],
    }),
    async (ctx, next) => {
      const { organizationScopeIds, resourceScopeIds, ...data } = ctx.guard.body;

      await assertNoManagementApiScopes(resourceScopeIds);

      await quota.guardTenantUsageByKey(
        data.type === RoleType.MachineToMachine
          ? 'organizationMachineToMachineRolesLimit'
          : 'organizationUserRolesLimit'
      );

      const role = await organizations.createRoleWithScopes(
        { id: generateStandardId(), ...data },
        organizationScopeIds,
        resourceScopeIds
      );

      ctx.body = role;
      ctx.status = 201;

      // Trigger `OrganizationRole.Scope.Updated` event if organizationScopeIds or resourceScopeIds are provided.
      if (organizationScopeIds.length > 0 || resourceScopeIds.length > 0) {
        ctx.appendDataHookContext('OrganizationRole.Scopes.Updated', {
          ...buildManagementApiContext(ctx),
          organizationRoleId: role.id,
        });
      }

      captureEvent({ tenantId, request: ctx.req }, ProductEvent.OrganizationRoleCreated, {
        type: data.type,
      });
      return next();
    }
  );

  router.addRelationRoutes(rolesScopes, 'scopes', {
    isPaginationOptional: true,
    permissions: { get: ManagementApiScope.ReadOrganizationRoles },
  });
  router.addRelationRoutes(rolesResourceScopes, 'resource-scopes', {
    isPaginationOptional: true,
    permissions: { get: ManagementApiScope.ReadOrganizationRoles },
    validateRelationIds: assertNoManagementApiScopes,
  });

  originalRouter.use(router.routes());
}

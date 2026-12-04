import { emailRegEx } from '@logto/core-kit';
import {
  ManagementApiScope,
  type OneTimeTokenContext,
  OneTimeTokens,
  PredefinedScope,
  oneTimeTokenContextGuard,
  oneTimeTokenStatusGuard,
  RoleType,
} from '@logto/schemas';
import { generateStandardId, generateStandardSecret } from '@logto/shared';
import { cond, trySafe } from '@silverhand/essentials';
import { addSeconds } from 'date-fns';
import { z } from 'zod';

import RequestError from '#src/errors/RequestError/index.js';
import koaGuard from '#src/middleware/koa-guard.js';
import koaManagementApiPermission, {
  assertHasScope,
} from '#src/middleware/koa-management-api-permission.js';
import koaPagination from '#src/middleware/koa-pagination.js';
import { assertNotReadOnly } from '#src/middleware/koa-read-only-access.js';
import assertThat from '#src/utils/assert-that.js';

import type { ManagementApiRouter, RouterInitArgs } from './types.js';

// Default expiration time: 10 minutes.
const defaultExpiresTime = 10 * 60;

export default function oneTimeTokenRoutes<T extends ManagementApiRouter>(
  ...[
    router,
    {
      queries: {
        oneTimeTokens: {
          deleteOneTimeTokenById,
          countOneTimeTokens,
          insertOneTimeToken,
          updateExpiredOneTimeTokensStatusByEmail,
          getOneTimeTokens,
          getOneTimeTokenById,
        },
        organizations,
      },
      libraries: {
        oneTimeTokens: { verifyOneTimeToken, updateOneTimeTokenStatusById },
      },
    },
  ]: RouterInitArgs<T>
) {
  /**
   * Reject organizations and roles that cannot be assigned when the token is created, so the caller
   * learns about them now instead of the user being signed in with fewer roles than intended.
   */
  const assertJitOrganizationContext = async ({
    jitOrganizationIds = [],
    jitOrganizationRoles = [],
  }: OneTimeTokenContext = {}) => {
    const requestedOrganizationIds = [...new Set(jitOrganizationIds)];
    if (requestedOrganizationIds.length > 0) {
      const existingOrganizations = await organizations.findByIds(requestedOrganizationIds);
      const existingOrganizationIds = new Set(existingOrganizations.map(({ id }) => id));
      const missingOrganizationIds = requestedOrganizationIds.filter(
        (id) => !existingOrganizationIds.has(id)
      );

      assertThat(
        missingOrganizationIds.length === 0,
        new RequestError({
          code: 'request.invalid_input',
          details: `The following organization IDs in \`jitOrganizationIds\` do not exist: ${missingOrganizationIds.join(', ')}.`,
        })
      );
    }

    if (jitOrganizationRoles.length === 0) {
      return;
    }

    const organizationIds = jitOrganizationRoles.map(({ organizationId }) => organizationId);
    const invalidOrganizationIds = organizationIds.filter((id) => !jitOrganizationIds.includes(id));

    assertThat(
      invalidOrganizationIds.length === 0,
      new RequestError({
        code: 'request.invalid_input',
        details: `The organizations in \`jitOrganizationRoles\` must be in \`jitOrganizationIds\`: ${invalidOrganizationIds.join(', ')}.`,
      })
    );
    assertThat(
      new Set(organizationIds).size === organizationIds.length,
      new RequestError({
        code: 'request.invalid_input',
        details: 'Each organization can only appear once in `jitOrganizationRoles`.',
      })
    );

    const roleIds = [
      ...new Set(jitOrganizationRoles.flatMap(({ organizationRoleIds }) => organizationRoleIds)),
    ];
    const roles = await organizations.roles.findByIds(roleIds);
    const userRoleIds = new Set(
      roles.filter(({ type }) => type === RoleType.User).map(({ id }) => id)
    );
    const invalidRoleIds = roleIds.filter((id) => !userRoleIds.has(id));

    assertThat(
      invalidRoleIds.length === 0,
      new RequestError({
        code: 'request.invalid_input',
        details: `The following role IDs in \`jitOrganizationRoles\` are not organization roles for users: ${invalidRoleIds.join(', ')}.`,
      })
    );
  };

  router.get(
    '/one-time-tokens',
    koaManagementApiPermission(ManagementApiScope.ReadOneTimeTokens),
    koaPagination({ isOptional: true }),
    koaGuard({
      query: z.object({
        email: z.string().regex(emailRegEx).optional(),
        status: oneTimeTokenStatusGuard.optional(),
      }),
      response: z.array(OneTimeTokens.guard),
      status: [200, 400, 403],
    }),
    async (ctx, next) => {
      assertNotReadOnly(ctx.auth);
      const { guard, pagination } = ctx;
      const { email, status } = guard.query;
      const { disabled: isPaginationDisabled } = pagination;

      const [{ count }, oneTimeTokens] = await Promise.all([
        countOneTimeTokens({ email, status }),
        getOneTimeTokens({ email, status }, cond(!isPaginationDisabled && pagination)),
      ]);

      ctx.pagination.totalCount = count;
      ctx.body = oneTimeTokens;
      ctx.status = 200;
      return next();
    }
  );

  router.get(
    '/one-time-tokens/:id',
    koaManagementApiPermission(ManagementApiScope.ReadOneTimeTokens),
    koaGuard({
      params: z.object({
        id: z.string().min(1),
      }),
      response: OneTimeTokens.guard,
      status: [200, 400, 403, 404],
    }),
    async (ctx, next) => {
      assertNotReadOnly(ctx.auth);
      const { params } = ctx.guard;
      const { id } = params;

      const oneTimeToken = await getOneTimeTokenById(id);
      ctx.body = oneTimeToken;
      ctx.status = 200;
      return next();
    }
  );
  router.post(
    '/one-time-tokens',
    koaManagementApiPermission(ManagementApiScope.CreateOneTimeTokens),
    koaGuard({
      body: OneTimeTokens.createGuard.pick({ email: true }).merge(
        z.object({
          context: oneTimeTokenContextGuard.optional(),
          // Expiration time in seconds.
          expiresIn: z.number().min(1).optional(),
        })
      ),
      response: OneTimeTokens.guard,
      allowUnmaskedCredentials: ['token'],
      status: [201, 400, 403],
    }),
    async (ctx, next) => {
      const { body } = ctx.guard;
      const { expiresIn, ...rest } = body;

      if (
        (rest.context?.jitOrganizationIds?.length ?? 0) > 0 ||
        (rest.context?.jitOrganizationRoles?.length ?? 0) > 0
      ) {
        assertHasScope(ctx.auth, PredefinedScope.All);
      }

      await assertJitOrganizationContext(rest.context);

      void trySafe(async () => updateExpiredOneTimeTokensStatusByEmail(rest.email));

      const expiresAt = addSeconds(new Date(), expiresIn ?? defaultExpiresTime);
      const oneTimeToken = await insertOneTimeToken({
        ...rest,
        id: generateStandardId(),
        // TODO: export generate random string with specified length from @logto/shared.
        token: generateStandardSecret(),
        expiresAt: expiresAt.getTime(),
      });

      ctx.status = 201;
      ctx.body = oneTimeToken;
      return next();
    }
  );

  router.post(
    '/one-time-tokens/verify',
    koaManagementApiPermission(ManagementApiScope.UpdateOneTimeTokens),
    koaGuard({
      body: OneTimeTokens.guard.pick({
        token: true,
        email: true,
      }),
      response: OneTimeTokens.guard,
      status: [200, 400, 404],
    }),
    async (ctx, next) => {
      const { token, email } = ctx.guard.body;

      // Management API is an admin-level raw token verifier and does not bind the token to an Experience interaction.
      ctx.body = await verifyOneTimeToken(token, email);
      ctx.status = 200;
      return next();
    }
  );

  router.put(
    '/one-time-tokens/:id/status',
    koaManagementApiPermission(ManagementApiScope.UpdateOneTimeTokens),
    koaGuard({
      params: z.object({
        id: z.string().min(1),
      }),
      body: z.object({
        status: oneTimeTokenStatusGuard,
      }),
      response: OneTimeTokens.guard,
      status: [200, 400, 404],
    }),
    async (ctx, next) => {
      const { params, body } = ctx.guard;
      const { id } = params;
      const { status } = body;

      const oneTimeToken = await updateOneTimeTokenStatusById(id, status);
      ctx.body = oneTimeToken;
      ctx.status = 200;
      return next();
    }
  );

  router.delete(
    '/one-time-tokens/:id',
    koaManagementApiPermission(ManagementApiScope.DeleteOneTimeTokens),
    koaGuard({
      params: z.object({
        id: z.string().min(1),
      }),
      status: [204, 400, 404],
    }),
    async (ctx, next) => {
      const { params } = ctx.guard;
      const { id } = params;

      await deleteOneTimeTokenById(id);
      ctx.status = 204;
      return next();
    }
  );
}

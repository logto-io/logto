import { UserScope } from '@logto/core-kit';
import { AccountCenterControlValue, getUserApplicationGrantsResponseGuard } from '@logto/schemas';
import { trySafe } from '@silverhand/essentials';
import { z } from 'zod';

import { EnvSet } from '#src/env-set/index.js';
import RequestError from '#src/errors/RequestError/index.js';
import { revokeUserApplication } from '#src/libraries/session/grant.js';
import koaGuard from '#src/middleware/koa-guard.js';
import { assertFirstPartyClient } from '#src/utils/assert-first-party-client.js';
import assertThat from '#src/utils/assert-that.js';

import type { ManagementApiRouterContext, UserRouter, RouterInitArgs } from '../types.js';

import { accountApiPrefix } from './constants.js';
import type { WithAccountCenterContext } from './middlewares/koa-account-center.js';
import { assertIdentityVerified } from './utils/identity-verification.js';

export default function accountGrantRoutes<T extends UserRouter>(
  ...[router, { provider, libraries, queries }]: RouterInitArgs<T>
) {
  const { session: sessionLibrary } = libraries;

  const assertCanRevoke = async (ctx: ManagementApiRouterContext & WithAccountCenterContext) => {
    assertIdentityVerified(ctx);
    assertThat(
      ctx.accountCenter.fields.session === AccountCenterControlValue.Edit,
      'account_center.field_not_editable'
    );
    assertThat(
      ctx.auth.scopes.has(UserScope.Sessions),
      new RequestError({ code: 'auth.unauthorized', status: 401 })
    );
    await assertFirstPartyClient(queries, ctx.auth.clientId);
  };

  router.get(
    `${accountApiPrefix}/grants`,
    koaGuard({
      query: z.object({
        appType: z.enum(['firstParty', 'thirdParty']).optional(),
      }),
      status: [200, 400, 401, 403, 500],
      response: getUserApplicationGrantsResponseGuard,
    }),
    async (ctx, next) => {
      const { id: userId, scopes, clientId } = ctx.auth;
      const { fields } = ctx.accountCenter;
      const { appType } = ctx.guard.query;

      assertIdentityVerified(ctx);
      await assertFirstPartyClient(queries, clientId);

      assertThat(
        fields.session === AccountCenterControlValue.Edit ||
          fields.session === AccountCenterControlValue.ReadOnly,
        'account_center.field_not_enabled'
      );

      assertThat(
        scopes.has(UserScope.Sessions),
        new RequestError({ code: 'auth.unauthorized', status: 401 })
      );

      ctx.body = await sessionLibrary.findUserApplicationGrants(userId, appType);

      return next();
    }
  );

  router.delete(
    `${accountApiPrefix}/grants/:grantId`,
    koaGuard({
      params: z.object({
        grantId: z.string().min(1),
      }),
      status: [204, 400, 401, 403, 404, 500],
    }),
    async (ctx, next) => {
      const { grantId } = ctx.guard.params;
      const { id: userId } = ctx.auth;
      await assertCanRevoke(ctx);

      await sessionLibrary.revokeUserGrantById(provider, userId, grantId);
      await trySafe(
        async () => {
          await sessionLibrary.removeUserSessionAuthorizationByGrantId(provider, userId, grantId);
        },
        (error) => {
          throw new RequestError(
            { code: 'oidc.failed_to_cleanup_session_authorization', status: 500 },
            { cause: error }
          );
        }
      );

      ctx.status = 204;

      return next();
    }
  );

  // DEV: Incremental organization consent
  if (EnvSet.values.isDevFeaturesEnabled) {
    const path = `${accountApiPrefix}/applications/:applicationId`;
    const params = z.object({ applicationId: z.string().min(1) });

    router.delete(
      `${path}/consent-organizations/:organizationId`,
      koaGuard({
        params: params.extend({ organizationId: z.string().min(1) }),
        status: [204, 400, 401, 403, 404, 422, 500],
      }),
      async (ctx, next) => {
        const { applicationId, organizationId } = ctx.guard.params;
        await assertCanRevoke(ctx);
        await libraries.applications.validateThirdPartyApplicationById(applicationId);
        await queries.applications.userConsentOrganizations.delete({
          userId: ctx.auth.id,
          applicationId,
          organizationId,
        });

        ctx.status = 204;
        return next();
      }
    );

    router.delete(
      path,
      koaGuard({ params, status: [204, 400, 401, 403, 404, 422, 500] }),
      async (ctx, next) => {
        const { applicationId } = ctx.guard.params;
        await assertCanRevoke(ctx);
        await libraries.applications.validateThirdPartyApplicationById(applicationId);
        await revokeUserApplication({ provider, queries, userId: ctx.auth.id, applicationId });

        ctx.status = 204;
        return next();
      }
    );
  }
}

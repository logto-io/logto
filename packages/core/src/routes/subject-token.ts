import { jsonObjectGuard, ManagementApiScope, subjectTokenResponseGuard } from '@logto/schemas';
import { generateStandardId } from '@logto/shared';
import { addSeconds } from 'date-fns';
import { object, string } from 'zod';

import { subjectTokenExpiresIn, subjectTokenPrefix } from '#src/constants/index.js';
import koaGuard from '#src/middleware/koa-guard.js';
import koaManagementApiPermission from '#src/middleware/koa-management-api-permission.js';
import { koaQuotaGuard } from '#src/middleware/koa-quota-guard.js';

import { type RouterInitArgs, type ManagementApiRouter } from './types.js';

export default function subjectTokenRoutes<T extends ManagementApiRouter>(
  ...args: RouterInitArgs<T>
) {
  const [
    router,
    {
      queries,
      libraries: { quota },
    },
  ] = args;
  const {
    subjectTokens: { insertSubjectToken },
  } = queries;

  router.post(
    '/subject-tokens',
    koaManagementApiPermission(ManagementApiScope.CreateSubjectTokens),
    koaQuotaGuard({ key: 'subjectTokenEnabled', quota }),
    koaGuard({
      body: object({
        userId: string(),
        context: jsonObjectGuard.optional(),
      }),
      response: subjectTokenResponseGuard,
      status: [201, 404],
    }),
    async (ctx, next) => {
      const {
        auth: { id },
        guard: {
          body: { userId, context = {} },
        },
      } = ctx;

      const subjectToken = await insertSubjectToken({
        id: `${subjectTokenPrefix}${generateStandardId()}`,
        userId,
        context,
        expiresAt: addSeconds(new Date(), subjectTokenExpiresIn).valueOf(),
        creatorId: id,
      });

      ctx.status = 201;
      ctx.body = {
        subjectToken: subjectToken.id,
        expiresIn: subjectTokenExpiresIn,
      };
      return next();
    }
  );
}

import {
  ApplicationSignInExperiences,
  ManagementApiScope,
  applicationSignInExperienceCreateGuard,
} from '@logto/schemas';
import { conditional } from '@silverhand/essentials';
import { object, string } from 'zod';

import { EnvSet } from '#src/env-set/index.js';
import RequestError from '#src/errors/RequestError/index.js';
import koaGuard from '#src/middleware/koa-guard.js';
import koaManagementApiPermission from '#src/middleware/koa-management-api-permission.js';

import type { ManagementApiRouter, RouterInitArgs } from '../types.js';

function applicationSignInExperienceRoutes<T extends ManagementApiRouter>(
  ...[
    router,
    {
      queries: {
        applications: { findApplicationById },
        applicationSignInExperiences: {
          safeFindSignInExperienceByApplicationId,
          insert,
          updateByApplicationId,
        },
      },
    },
  ]: RouterInitArgs<T>
) {
  /**
   * Customize the sign-in experience of an application.
   *
   * - Only branding, color, custom CSS, and terms configuration is supported for now. e.g. per app level sign-in method customization is not supported.
   * - Application level sign-in experience customization is optional. For first-party applications, provided configuration overrides the omni sign-in experience. For third-party applications, branding and terms links are used on the consent screen.
   * - We use application ID as the unique identifier of the application level sign-in experience ID.
   */
  router.put(
    '/applications/:applicationId/sign-in-experience',
    koaGuard({
      params: object({
        applicationId: string(),
      }),
      body: applicationSignInExperienceCreateGuard,
      response: ApplicationSignInExperiences.guard,
      status: [200, 201, 404, 422],
    }),
    async (ctx, next) => {
      const {
        params: { applicationId },
        body: { agreeToTermsPolicy, ...rest },
      } = ctx.guard;
      const body = {
        ...rest,
        ...conditional(
          // App-level terms configuration is still in development.
          EnvSet.values.isDevFeaturesEnabled &&
            agreeToTermsPolicy !== undefined && { agreeToTermsPolicy }
        ),
      };

      await findApplicationById(applicationId);

      const applicationSignInExperience =
        await safeFindSignInExperienceByApplicationId(applicationId);

      if (applicationSignInExperience) {
        const updatedApplicationSignInExperience = await updateByApplicationId(applicationId, body);

        ctx.body = updatedApplicationSignInExperience;
        ctx.status = 200;

        return next();
      }

      const newApplicationSignInExperience = await insert({
        ...body,
        applicationId,
      });

      ctx.body = newApplicationSignInExperience;

      ctx.status = 201;

      return next();
    }
  );

  router.get(
    '/applications/:applicationId/sign-in-experience',
    koaManagementApiPermission(ManagementApiScope.ReadApplications),
    koaGuard({
      params: object({
        applicationId: string(),
      }),
      response: ApplicationSignInExperiences.guard,
      status: [200, 404],
    }),
    async (ctx, next) => {
      const {
        params: { applicationId },
      } = ctx.guard;

      await findApplicationById(applicationId);

      const applicationSignInExperience =
        await safeFindSignInExperienceByApplicationId(applicationId);

      if (!applicationSignInExperience) {
        throw new RequestError({
          code: 'entity.not_exists_with_id',
          name: ApplicationSignInExperiences.table,
          id: applicationId,
          status: 404,
        });
      }

      ctx.body = applicationSignInExperience;

      ctx.status = 200;

      return next();
    }
  );
}

export default applicationSignInExperienceRoutes;

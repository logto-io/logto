import {
  AccountCenters,
  ManagementApiScope,
  accountCenterProfileFieldsGuard,
  deleteAccountUrlGuard,
  maximumAuthenticationAgeInSecondsGuard,
  webauthnRelatedOriginsGuard,
} from '@logto/schemas';
import { deduplicate } from '@silverhand/essentials';
import { z } from 'zod';

import koaGuard from '#src/middleware/koa-guard.js';
import koaManagementApiPermission from '#src/middleware/koa-management-api-permission.js';

import type { ManagementApiRouter, RouterInitArgs } from '../types.js';

import { getAccountCenterApiGuards } from './guards.js';

export default function accountCentersRoutes<T extends ManagementApiRouter>(
  ...args: RouterInitArgs<T>
) {
  const [router, { queries, libraries }] = args;
  const { findDefaultAccountCenter, updateDefaultAccountCenter } = queries.accountCenters;
  const { normalizeProfileFields } = libraries.customProfileFields;
  const { accountCenter: accountCenterApiGuard, fields: accountCenterFieldsApiGuard } =
    getAccountCenterApiGuards();
  router.get(
    '/account-center',
    koaManagementApiPermission(ManagementApiScope.ReadSignInExperience),
    koaGuard({
      response: accountCenterApiGuard,
      status: [200],
    }),
    async (ctx, next) => {
      ctx.body = await findDefaultAccountCenter();

      return next();
    }
  );

  router.patch(
    '/account-center',
    koaManagementApiPermission(ManagementApiScope.UpdateSignInExperience),
    koaGuard({
      body: z.object({
        enabled: z.boolean().optional(),
        fields: accountCenterFieldsApiGuard.optional(),
        webauthnRelatedOrigins: webauthnRelatedOriginsGuard.optional(),
        deleteAccountUrl: deleteAccountUrlGuard.nullable().optional(),
        customCss: AccountCenters.createGuard.shape.customCss,
        profileFields: accountCenterProfileFieldsGuard.nullable().optional(),
        maximumAuthenticationAgeInSeconds: maximumAuthenticationAgeInSecondsGuard.optional(),
      }),
      response: accountCenterApiGuard,
      status: [200, 400],
    }),

    async (ctx, next) => {
      const {
        enabled,
        fields,
        webauthnRelatedOrigins,
        deleteAccountUrl,
        customCss,
        profileFields,
        maximumAuthenticationAgeInSeconds,
      } = ctx.guard.body;
      const normalizedDeleteAccountUrl = deleteAccountUrl === '' ? null : deleteAccountUrl;
      const normalizedProfileFields = await normalizeProfileFields(profileFields);

      // Make sure the account center exists
      await findDefaultAccountCenter();
      const updatedAccountCenter = await updateDefaultAccountCenter({
        enabled,
        fields,
        webauthnRelatedOrigins: webauthnRelatedOrigins
          ? deduplicate(webauthnRelatedOrigins)
          : undefined,
        deleteAccountUrl: normalizedDeleteAccountUrl,
        customCss,
        maximumAuthenticationAgeInSeconds,
        ...(normalizedProfileFields !== undefined && {
          profileFields: normalizedProfileFields,
        }),
      });

      ctx.body = updatedAccountCenter;

      return next();
    }
  );
}

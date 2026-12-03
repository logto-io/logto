/* eslint-disable max-lines */
import { emailRegEx, phoneRegEx, usernameRegEx } from '@logto/core-kit';
import {
  ManagementApiScope,
  PredefinedScope,
  ProductEvent,
  UsersPasswordEncryptionMethod,
  adminTenantId,
  jsonObjectGuard,
  userMfaDataGuard,
  userPasskeySignInDataGuard,
  userProfileGuard,
} from '@logto/schemas';
import { conditional, yes } from '@silverhand/essentials';
import { StatementTimeoutError } from '@silverhand/slonik';
import { boolean, literal, nativeEnum, object, string } from 'zod';

import { EnvSet } from '#src/env-set/index.js';
import RequestError from '#src/errors/RequestError/index.js';
import { buildManagementApiContext } from '#src/libraries/hook/utils.js';
import {
  adminUserLogtoConfigResponseGuard,
  buildAdminUserLogtoConfigResponse,
  buildUpdatedUserLogtoConfig,
} from '#src/libraries/user-logto-config.js';
import { isPasswordDigestCostAllowed } from '#src/libraries/user-password-verification.js';
import {
  buildUserPasswordPayload,
  buildUserPasswordPayloadFromPassword,
  encryptUserPassword,
} from '#src/libraries/user.utils.js';
import koaGuard from '#src/middleware/koa-guard.js';
import koaManagementApiPermission from '#src/middleware/koa-management-api-permission.js';
import assertThat from '#src/utils/assert-that.js';
import { getConsoleLogFromContext } from '#src/utils/console.js';

import { parseLegacyPassword } from '../../utils/password.js';
import { captureDeveloperEvent } from '../../utils/posthog.js';
import {
  adminUserProfileResponseGuard,
  transpileAdminUserProfileResponse,
} from '../../utils/user.js';
import type { ManagementApiRouter, RouterInitArgs } from '../types.js';

/**
 * Accepts the ID shapes commonly exported by other identity providers (e.g. `auth0|abc123`,
 * `user@example.com`, UUIDs, `user_01H...`, `org:user`) while rejecting characters that break URL
 * paths such as whitespace, `/`, `?`, `#`, `%`, and `\`. The length bound matches the `users.id`
 * column width. The dot segments `.` and `..` are excluded to prevent URL path normalization.
 */
const customUserIdRegEx = /^(?!\.{1,2}$)[\w+.:=@|-]{1,128}$/;

export default function adminUserBasicsRoutes<T extends ManagementApiRouter>(
  ...args: RouterInitArgs<T>
) {
  const [router, { queries, libraries, id: tenantId }] = args;
  const {
    users: {
      deleteUserById,
      findUserById,
      hasUser,
      hasUserWithId,
      updateUserById,
      hasUserWithEmail,
      hasUserWithNormalizedPhone,
    },
  } = queries;
  const {
    users: {
      checkIdentifierCollision,
      generateUserId,
      insertUser,
      verifyUserPassword,
      signOutUser,
      findUserSsoIdentities,
    },
  } = libraries;

  router.get(
    '/users/:userId',
    koaManagementApiPermission(ManagementApiScope.ReadUsers),
    koaGuard({
      params: object({ userId: string() }),
      query: object({
        includeSsoIdentities: string().optional(),
        includePasswordHash: string().optional(),
      }),
      response: adminUserProfileResponseGuard,
      status: [200, 404],
    }),
    async (ctx, next) => {
      const {
        params: { userId },
        query: { includeSsoIdentities = 'false', includePasswordHash = 'false' },
      } = ctx.guard;

      const user = await findUserById(userId);

      ctx.body = transpileAdminUserProfileResponse(user, {
        ssoIdentities: conditional(
          yes(includeSsoIdentities) && [...(await findUserSsoIdentities(userId))]
        ),
        includePasswordHash:
          yes(includePasswordHash) &&
          !ctx.auth.isReadOnly &&
          ctx.auth.scopes.has(PredefinedScope.All),
      });

      return next();
    }
  );

  router.get(
    '/users/:userId/custom-data',
    koaManagementApiPermission(ManagementApiScope.ReadUsers),
    koaGuard({
      params: object({ userId: string() }),
      response: jsonObjectGuard,
      status: [200],
    }),
    async (ctx, next) => {
      const {
        params: { userId },
      } = ctx.guard;

      const { customData } = await findUserById(userId);
      ctx.body = customData;

      return next();
    }
  );

  router.patch(
    '/users/:userId/custom-data',
    koaManagementApiPermission(ManagementApiScope.UpdateUsers),
    koaGuard({
      params: object({ userId: string() }),
      body: object({ customData: jsonObjectGuard }),
      response: jsonObjectGuard,
      status: [200, 404],
    }),
    async (ctx, next) => {
      const {
        params: { userId },
        body: { customData },
      } = ctx.guard;

      await findUserById(userId);

      const user = await updateUserById(userId, {
        customData,
      });

      ctx.body = user.customData;

      return next();
    }
  );

  router.get(
    '/users/:userId/logto-configs',
    koaManagementApiPermission(ManagementApiScope.ReadUsers),
    koaGuard({
      params: object({ userId: string() }),
      response: adminUserLogtoConfigResponseGuard,
      status: [200, 404],
    }),
    async (ctx, next) => {
      const {
        params: { userId },
      } = ctx.guard;

      const user = await findUserById(userId);
      ctx.body = buildAdminUserLogtoConfigResponse(user.logtoConfig);

      return next();
    }
  );

  router.patch(
    '/users/:userId/logto-configs',
    koaGuard({
      params: object({ userId: string() }),
      body: object({
        mfa: userMfaDataGuard.optional(),
        passkeySignIn: userPasskeySignInDataGuard.optional(),
      }),
      response: adminUserLogtoConfigResponseGuard,
      status: [200, 404],
    }),
    async (ctx, next) => {
      const {
        params: { userId },
        body: {
          mfa: { enabled, skipped, required, skipMfaOnSignIn } = {},
          passkeySignIn: { skipped: passkeySkipped } = {},
        },
      } = ctx.guard;

      const user = await findUserById(userId);
      const updatedUser = await updateUserById(userId, {
        logtoConfig: buildUpdatedUserLogtoConfig(user, {
          mfa: { enabled, skipped, required, skipMfaOnSignIn },
          passkeySignIn: { skipped: passkeySkipped },
        }),
      });

      ctx.appendDataHookContext('User.Data.Updated', { user: updatedUser });
      ctx.body = buildAdminUserLogtoConfigResponse(updatedUser.logtoConfig);

      return next();
    }
  );

  router.patch(
    '/users/:userId/profile',
    koaManagementApiPermission(ManagementApiScope.UpdateUsers),
    koaGuard({
      params: object({ userId: string() }),
      body: object({ profile: userProfileGuard }),
      response: userProfileGuard,
      status: [200, 404],
    }),
    async (ctx, next) => {
      const {
        params: { userId },
        body: { profile },
      } = ctx.guard;

      await findUserById(userId);

      const user = await updateUserById(userId, {
        profile,
      });

      ctx.body = user.profile;

      return next();
    }
  );

  router.post(
    '/users',
    koaManagementApiPermission(ManagementApiScope.CreateUsers),
    koaGuard({
      body: object({
        id: string().regex(customUserIdRegEx),
        primaryPhone: string().regex(phoneRegEx),
        primaryEmail: string().regex(emailRegEx),
        username: string().regex(usernameRegEx),
        password: string().min(1),
        passwordDigest: string().max(256),
        passwordAlgorithm: nativeEnum(UsersPasswordEncryptionMethod),
        name: string(),
        avatar: string().url().or(literal('')).nullable(),
        customData: jsonObjectGuard,
        profile: userProfileGuard,
      }).partial(),
      response: adminUserProfileResponseGuard,
      status: [200, 400, 404, 422, 501],
    }),
    // eslint-disable-next-line complexity
    async (ctx, next) => {
      const {
        id: customId,
        primaryEmail,
        primaryPhone,
        username,
        password,
        name,
        passwordDigest,
        passwordAlgorithm,
        avatar,
        customData,
        profile,
      } = ctx.guard.body;

      // User IDs are shared across tenants in the cloud, so accepting caller-chosen IDs there
      // would let one tenant squat on IDs that other tenants may need.
      assertThat(
        !customId || !EnvSet.values.isCloud,
        new RequestError({
          code: 'request.feature_not_supported',
          status: 501,
        })
      );
      assertThat(
        !customId || !(await hasUserWithId(customId)),
        new RequestError({ code: 'user.id_already_in_use', status: 422 })
      );

      assertThat(!(password && passwordDigest), new RequestError('user.password_and_digest'));
      assertThat(!passwordDigest || passwordAlgorithm, 'user.password_algorithm_required');

      assertThat(
        !username ||
          !(await hasUser(username, await queries.signInExperiences.getUsernameCaseSensitive())),
        new RequestError({
          code: 'user.username_already_in_use',
          status: 422,
        })
      );
      assertThat(
        !primaryEmail || !(await hasUserWithEmail(primaryEmail)),
        new RequestError({
          code: 'user.email_already_in_use',
          status: 422,
        })
      );
      assertThat(
        !primaryPhone || !(await hasUserWithNormalizedPhone(primaryPhone)),
        new RequestError({ code: 'user.phone_already_in_use', status: 422 })
      );

      if (passwordAlgorithm === UsersPasswordEncryptionMethod.Legacy) {
        parseLegacyPassword(passwordDigest);
      }

      assertThat(
        !passwordDigest ||
          !passwordAlgorithm ||
          isPasswordDigestCostAllowed(passwordAlgorithm, passwordDigest),
        new RequestError({
          code: 'request.invalid_input',
          details: 'The password digest format or cost parameters are not supported.',
        })
      );

      const id = customId ?? (await generateUserId());
      const passwordPayload = password
        ? buildUserPasswordPayload(await encryptUserPassword(password))
        : passwordDigest && passwordAlgorithm
          ? buildUserPasswordPayload({
              passwordEncrypted: passwordDigest,
              passwordEncryptionMethod: passwordAlgorithm,
            })
          : undefined;

      const [user] = await insertUser({
        id,
        primaryEmail,
        primaryPhone,
        username,
        name,
        avatar,
        ...conditional(customData && { customData }),
        ...conditional(passwordPayload),
        ...conditional(profile && { profile }),
      });

      ctx.body = transpileAdminUserProfileResponse(user);
      return next();
    }
  );

  router.patch(
    '/users/:userId',
    koaManagementApiPermission(ManagementApiScope.UpdateUsers),
    koaGuard({
      params: object({ userId: string() }),
      body: object({
        username: string().regex(usernameRegEx).or(literal('')).nullable(),
        primaryEmail: string().regex(emailRegEx).or(literal('')).nullable(),
        primaryPhone: string().regex(phoneRegEx).or(literal('')).nullable(),
        name: string().or(literal('')).nullable(),
        avatar: string().url().or(literal('')).nullable(),
        customData: jsonObjectGuard,
        profile: userProfileGuard,
      }).partial(),
      response: adminUserProfileResponseGuard,
      status: [200, 404, 422],
    }),
    async (ctx, next) => {
      const {
        params: { userId },
        body,
      } = ctx.guard;

      await findUserById(userId);
      await checkIdentifierCollision(body, userId);

      const updatedUser = await updateUserById(userId, body, 'replace');
      ctx.body = transpileAdminUserProfileResponse(updatedUser);

      return next();
    }
  );

  router.patch(
    '/users/:userId/password',
    koaManagementApiPermission(ManagementApiScope.UpdateUsers),
    koaGuard({
      params: object({ userId: string() }),
      body: object({ password: string().min(1) }),
      response: adminUserProfileResponseGuard,
      status: [200, 422],
    }),
    async (ctx, next) => {
      const {
        params: { userId },
        body: { password },
      } = ctx.guard;

      await findUserById(userId);

      const user = await updateUserById(
        userId,
        await buildUserPasswordPayloadFromPassword(password)
      );

      ctx.body = transpileAdminUserProfileResponse(user);

      return next();
    }
  );

  router.patch(
    '/users/:userId/password/expiration',
    koaManagementApiPermission(ManagementApiScope.UpdateUsers),
    koaGuard({
      params: object({ userId: string() }),
      body: object({ isExpired: boolean() }),
      response: adminUserProfileResponseGuard,
      status: [200, 400, 404],
    }),
    async (ctx, next) => {
      const {
        params: { userId },
        body: { isExpired },
      } = ctx.guard;

      const { findDefaultSignInExperience } = queries.signInExperiences;

      await findUserById(userId);
      const { passwordExpiration } = await findDefaultSignInExperience();

      assertThat(
        !isExpired || (passwordExpiration.enabled && passwordExpiration.validPeriodDays),
        new RequestError({
          code: 'sign_in_experiences.password_expiration_not_enabled',
          status: 400,
        })
      );

      const user = await updateUserById(userId, { isPasswordExpired: isExpired });

      ctx.body = transpileAdminUserProfileResponse(user);

      return next();
    }
  );

  router.post(
    '/users/:userId/password/verify',
    koaManagementApiPermission(ManagementApiScope.UpdateUsers),
    koaGuard({
      params: object({ userId: string() }),
      body: object({ password: string().min(1) }),
      status: [204, 404, 422],
    }),
    async (ctx, next) => {
      const {
        params: { userId },
        body: { password },
      } = ctx.guard;

      const user = await findUserById(userId);
      await verifyUserPassword(user, password);

      ctx.status = 204;

      return next();
    }
  );

  router.get(
    '/users/:userId/has-password',
    koaManagementApiPermission(ManagementApiScope.ReadUsers),
    koaGuard({
      params: object({ userId: string() }),
      response: object({ hasPassword: boolean() }),
      status: [200, 404],
    }),
    async (ctx, next) => {
      const { userId } = ctx.guard.params;
      const user = await findUserById(userId);

      ctx.body = {
        hasPassword: Boolean(user.passwordEncrypted),
      };

      return next();
    }
  );

  router.patch(
    '/users/:userId/is-suspended',
    koaManagementApiPermission(ManagementApiScope.UpdateUsers),
    koaGuard({
      params: object({ userId: string() }),
      body: object({ isSuspended: boolean() }),
      response: adminUserProfileResponseGuard,
      status: [200, 404],
    }),
    async (ctx, next) => {
      const {
        params: { userId },
        body: { isSuspended },
      } = ctx.guard;

      const { isSuspended: wasSuspended } = await findUserById(userId);

      // Sign out again before lifting the suspension, while the user cannot obtain new tokens.
      if (wasSuspended && !isSuspended) {
        await signOutUser(userId);
      }

      const user = await updateUserById(userId, {
        isSuspended,
      });

      if (isSuspended) {
        await signOutUser(user.id);
      }

      ctx.body = transpileAdminUserProfileResponse(user);

      return next();
    }
  );

  router.delete(
    '/users/:userId',
    koaManagementApiPermission(ManagementApiScope.DeleteUsers),
    koaGuard({
      params: object({ userId: string() }),
      status: [204, 400, 404],
    }),
    async (ctx, next) => {
      const {
        params: { userId },
      } = ctx.guard;

      if (userId === ctx.auth.id) {
        throw new RequestError('user.cannot_delete_self');
      }

      const user = await findUserById(userId);

      // Revocation is best-effort on deletion: once the user row is gone, the remaining
      // OIDC instances can no longer be exchanged or introspected since the account fails
      // to resolve, and they are pruned after expiry. A revocation statement timeout on a
      // pathological instance count must not leave the user permanently undeletable.
      try {
        await signOutUser(userId, { revokeGrants: true });
      } catch (error: unknown) {
        if (!(error instanceof StatementTimeoutError)) {
          throw error;
        }
        getConsoleLogFromContext(ctx).error(
          `Failed to revoke sessions, tokens, and grants for user ${userId} before deletion. Proceeding with the deletion; remaining instances are left to expire.`,
          error
        );
      }

      await deleteUserById(userId);

      if (tenantId === adminTenantId) {
        captureDeveloperEvent(userId, ProductEvent.DeveloperDeleted);
      }
      ctx.status = 204;

      // Manually trigger the `User.Deleted` hook since we need to send the user data in the payload
      ctx.appendDataHookContext('User.Deleted', {
        ...buildManagementApiContext(ctx),
        user,
      });

      return next();
    }
  );
}
/* eslint-enable max-lines */

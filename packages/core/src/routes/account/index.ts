import { usernameRegEx, UserScope } from '@logto/core-kit';
import {
  userProfileResponseGuard,
  userProfileGuard,
  AccountCenterControlValue,
  userMfaDataGuard,
  userMfaDataKey,
  userMfaSettingsResponseGuard,
  jsonObjectGuard,
  type User,
} from '@logto/schemas';
import { conditional } from '@silverhand/essentials';
import { z } from 'zod';

import RequestError from '#src/errors/RequestError/index.js';
import {
  isMfaRequiredByUser,
  isNoSkipMfaPolicy,
} from '#src/libraries/sign-in-experience/mfa-policy.js';
import { buildUserPasswordPayloadFromPassword } from '#src/libraries/user.utils.js';
import koaGuard from '#src/middleware/koa-guard.js';
import { assertFirstPartyClient } from '#src/utils/assert-first-party-client.js';
import assertThat from '#src/utils/assert-that.js';
import { assertUserHasRemainingIdentifier, assertUsernameAllowed } from '#src/utils/user.js';

import { PasswordValidator } from '../experience/classes/libraries/password-validator.js';
import type { UserRouter, RouterInitArgs } from '../types.js';

import { accountApiPrefix } from './constants.js';
import emailAndPhoneRoutes from './email-and-phone.js';
import accountGrantRoutes from './grants.js';
import identitiesRoutes from './identities.js';
import logtoConfigRoutes from './logto-config.js';
import mfaVerificationsRoutes from './mfa-verifications.js';
import koaAccountCenter from './middlewares/koa-account-center.js';
import accountPersonalAccessTokenRoutes from './personal-access-tokens.js';
import accountSessionRoutes from './sessions.js';
import thirdPartyTokensRoutes from './third-party-tokens.js';
import accountTrustedDeviceRoutes from './trusted-device.js';
import accountUserAssetsRoutes from './user-assets.js';
import { getAccountCenterFilteredProfile, getScopedProfile } from './utils/get-scoped-profile.js';
import {
  assertIdentityVerified,
  assertIdentityVerifiedIfRequired,
} from './utils/identity-verification.js';

export default function accountRoutes<T extends UserRouter>(...args: RouterInitArgs<T>) {
  const [router, { queries, libraries }] = args;
  const {
    users: { updateUserById, findUserById },
    signInExperiences: { findDefaultSignInExperience },
    userSsoIdentities,
  } = queries;

  const {
    users: { checkIdentifierCollision },
  } = libraries;

  /** Whether the user cannot opt out of MFA verification on sign-in. */
  const isMfaRequiredOnSignIn = async (user: Pick<User, 'id' | 'logtoConfig'>) => {
    const { mfa } = await findDefaultSignInExperience();
    return isNoSkipMfaPolicy(mfa.policy) || isMfaRequiredByUser(queries, mfa, user);
  };

  router.use(koaAccountCenter(queries));

  router.get(
    `${accountApiPrefix}`,
    koaGuard({
      response: userProfileResponseGuard.partial(),
      status: [200],
    }),
    async (ctx, next) => {
      const { id: userId, scopes } = ctx.auth;
      const { profile, user } = await getScopedProfile(queries, libraries, scopes, userId);
      ctx.body = getAccountCenterFilteredProfile(profile, ctx.accountCenter, scopes, user);
      return next();
    }
  );

  router.patch(
    `${accountApiPrefix}`,
    koaGuard({
      body: z.object({
        name: z.string().nullable().optional(),
        avatar: z.string().url().nullable().optional(),
        username: z.string().regex(usernameRegEx).nullable().optional(),
        customData: jsonObjectGuard.optional(),
      }),
      response: userProfileResponseGuard.partial(),
      status: [200, 400, 401, 403, 422],
    }),
    async (ctx, next) => {
      const { id: userId, scopes, clientId } = ctx.auth;
      const { body } = ctx.guard;
      const { name, avatar, username, customData } = body;
      const { fields } = ctx.accountCenter;

      assertThat(
        name === undefined || fields.name === AccountCenterControlValue.Edit,
        'account_center.field_not_editable'
      );
      assertThat(
        avatar === undefined || fields.avatar === AccountCenterControlValue.Edit,
        'account_center.field_not_editable'
      );
      assertThat(
        username === undefined || fields.username === AccountCenterControlValue.Edit,
        'account_center.field_not_editable'
      );
      assertThat(
        customData === undefined || fields.customData === AccountCenterControlValue.Edit,
        'account_center.field_not_editable'
      );
      assertThat(
        scopes.has(UserScope.Profile),
        new RequestError({ code: 'auth.unauthorized', status: 401 })
      );
      if (customData !== undefined) {
        assertThat(
          scopes.has(UserScope.CustomData),
          new RequestError({ code: 'auth.unauthorized', status: 401 })
        );
      }
      await assertFirstPartyClient(queries, clientId);

      if (username !== undefined) {
        assertIdentityVerified(ctx);

        if (username === null) {
          const [user, ssoIdentities] = await Promise.all([
            findUserById(userId),
            userSsoIdentities.findUserSsoIdentitiesByUserId(userId),
          ]);
          assertUserHasRemainingIdentifier(user, { username: null }, ssoIdentities.length);
        } else {
          const { usernamePolicy } = await findDefaultSignInExperience();
          assertUsernameAllowed(usernamePolicy, username);
          await checkIdentifierCollision({ username }, userId);
        }
      }

      const updatedUser = await updateUserById(
        userId,
        {
          name,
          avatar,
          username,
          ...conditional(customData !== undefined && { customData }),
        },
        'replace'
      );

      ctx.appendDataHookContext('User.Data.Updated', { user: updatedUser });

      const { profile } = await getScopedProfile(queries, libraries, scopes, userId);
      ctx.body = getAccountCenterFilteredProfile(profile, ctx.accountCenter, scopes, updatedUser);

      return next();
    }
  );

  router.patch(
    `${accountApiPrefix}/profile`,
    koaGuard({
      body: userProfileGuard,
      response: userProfileGuard,
      status: [200, 400, 401, 403],
    }),
    async (ctx, next) => {
      const { id: userId, scopes, clientId } = ctx.auth;
      const { body } = ctx.guard;
      const { fields } = ctx.accountCenter;

      assertThat(
        fields.profile === AccountCenterControlValue.Edit,
        'account_center.field_not_editable'
      );
      assertThat(
        scopes.has(UserScope.Profile),
        new RequestError({ code: 'auth.unauthorized', status: 401 })
      );

      if (body.address !== undefined) {
        assertThat(
          scopes.has(UserScope.Address),
          new RequestError({ code: 'auth.unauthorized', status: 401 })
        );
      }

      await assertFirstPartyClient(queries, clientId);

      const updatedUser = await updateUserById(userId, {
        profile: body,
      });

      ctx.appendDataHookContext('User.Data.Updated', { user: updatedUser });

      const { profile } = await getScopedProfile(queries, libraries, scopes, userId);
      ctx.body = profile.profile;

      return next();
    }
  );

  router.post(
    `${accountApiPrefix}/password`,
    koaGuard({
      body: z.object({ password: z.string().min(1) }),
      status: [204, 400, 401, 403, 422],
    }),
    async (ctx, next) => {
      const { id: userId, clientId } = ctx.auth;
      const { password } = ctx.guard.body;

      await assertFirstPartyClient(queries, clientId);

      const user = await findUserById(userId);
      assertIdentityVerifiedIfRequired(ctx, user);

      const { fields } = ctx.accountCenter;
      assertThat(
        fields.password === AccountCenterControlValue.Edit,
        'account_center.field_not_editable'
      );

      const signInExperience = await findDefaultSignInExperience();
      const passwordPolicyChecker = new PasswordValidator(signInExperience.passwordPolicy, user);
      await passwordPolicyChecker.validatePassword(password, user);

      const updatedUser = await updateUserById(
        userId,
        await buildUserPasswordPayloadFromPassword(password)
      );

      ctx.appendDataHookContext('User.Data.Updated', { user: updatedUser });

      ctx.status = 204;

      return next();
    }
  );

  router.get(
    `${accountApiPrefix}/mfa-settings`,
    koaGuard({
      response: userMfaSettingsResponseGuard,
      status: [200, 400, 401],
    }),
    async (ctx, next) => {
      const { id: userId, scopes } = ctx.auth;

      assertThat(
        scopes.has(UserScope.Identities),
        new RequestError({ code: 'auth.unauthorized', status: 401 })
      );
      const { fields } = ctx.accountCenter;
      assertThat(
        fields.mfa === AccountCenterControlValue.Edit ||
          fields.mfa === AccountCenterControlValue.ReadOnly,
        new RequestError({ code: 'account_center.field_not_enabled', status: 400 })
      );

      const user = await findUserById(userId);
      const mfaData = userMfaDataGuard.safeParse(user.logtoConfig[userMfaDataKey]);
      const skipMfaOnSignIn = mfaData.success ? (mfaData.data.skipMfaOnSignIn ?? false) : false;
      const enabled = mfaData.success ? mfaData.data.enabled : undefined;

      ctx.body = { skipMfaOnSignIn, enabled, required: await isMfaRequiredOnSignIn(user) };

      return next();
    }
  );

  router.patch(
    `${accountApiPrefix}/mfa-settings`,
    koaGuard({
      body: z.object({
        skipMfaOnSignIn: z.boolean(),
        enabled: z.boolean().optional(),
      }),
      response: userMfaSettingsResponseGuard,
      status: [200, 400, 401, 403],
    }),
    async (ctx, next) => {
      const { id: userId, scopes, clientId } = ctx.auth;

      assertIdentityVerified(ctx);
      assertThat(
        scopes.has(UserScope.Identities),
        new RequestError({ code: 'auth.unauthorized', status: 401 })
      );
      await assertFirstPartyClient(queries, clientId);

      const { skipMfaOnSignIn, enabled } = ctx.guard.body;
      const { fields } = ctx.accountCenter;
      assertThat(
        fields.mfa === AccountCenterControlValue.Edit,
        new RequestError({ code: 'account_center.field_not_editable', status: 400 })
      );

      const user = await findUserById(userId);
      const existingMfaData = userMfaDataGuard.safeParse(user.logtoConfig[userMfaDataKey]);

      const updatedUser = await updateUserById(userId, {
        logtoConfig: {
          ...user.logtoConfig,
          [userMfaDataKey]: {
            ...(existingMfaData.success ? existingMfaData.data : {}),
            skipMfaOnSignIn,
            ...(enabled === undefined ? {} : { enabled }),
          },
        },
      });

      ctx.appendDataHookContext('User.Data.Updated', { user: updatedUser });

      const updatedMfaData = userMfaDataGuard.safeParse(updatedUser.logtoConfig[userMfaDataKey]);

      ctx.body = {
        skipMfaOnSignIn,
        enabled: updatedMfaData.success ? updatedMfaData.data.enabled : undefined,
        required: await isMfaRequiredOnSignIn(updatedUser),
      };

      return next();
    }
  );

  logtoConfigRoutes(...args);
  thirdPartyTokensRoutes(...args);
  emailAndPhoneRoutes(...args);
  identitiesRoutes(...args);
  mfaVerificationsRoutes(...args);
  accountSessionRoutes(...args);
  accountTrustedDeviceRoutes(...args);
  accountPersonalAccessTokenRoutes(...args);
  accountGrantRoutes(...args);
  accountUserAssetsRoutes(...args);
}

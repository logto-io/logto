import { Component, CoreEvent, getEventName } from '@logto/app-insights/custom-event';
import { appInsights } from '@logto/app-insights/node';
import type { User, UserOnboardingData } from '@logto/schemas';
import {
  AdminTenantRole,
  InteractionEvent,
  LogtoActionKey,
  MfaFactor,
  OrganizationInvitationStatus,
  SignInMode,
  TenantRole,
  adminConsoleApplicationId,
  adminTenantId,
  defaultManagementApiAdminName,
  defaultTenantId,
  getTenantOrganizationId,
  getTenantRole,
  userLogtoConfigGuard,
  userMfaDataKey,
  userOnboardingDataKey,
} from '@logto/schemas';
import { generateStandardId } from '@logto/shared';
import { conditional, conditionalArray } from '@silverhand/essentials';

import { EnvSet } from '#src/env-set/index.js';
import RequestError from '#src/errors/RequestError/index.js';
import { assignInteractionResults } from '#src/libraries/session/index.js';
import { encryptUserPassword } from '#src/libraries/user.utils.js';
import type { LogEntry, WithLogContext } from '#src/middleware/koa-audit-log.js';
import type { WithInteractionDetailsContext } from '#src/middleware/koa-interaction-details.js';
import type TenantContext from '#src/tenants/TenantContext.js';
import assertThat from '#src/utils/assert-that.js';
import { getTenantId } from '#src/utils/tenant.js';

import { type WithInteractionHooksContext } from '../middleware/koa-interaction-hooks.js';
import { type WithInteractionSieContext } from '../middleware/koa-interaction-sie.js';
import type {
  VerifiedInteractionResult,
  VerifiedRegisterInteractionResult,
  VerifiedSignInInteractionResult,
} from '../types/index.js';
import { clearInteractionStorage } from '../utils/interaction.js';
import {
  verifyCaptchaSettings,
  verifyNewPrimaryEmail,
} from '../utils/sign-in-experience-validation.js';

import { hasUpdatedProfile, parseUserProfile } from './helpers.js';

type SubmitInteractionContext = WithLogContext &
  WithInteractionDetailsContext &
  WithInteractionHooksContext &
  Pick<WithInteractionSieContext, 'signInExperience'>;

const parseBindMfas = ({
  bindMfas,
}:
  | VerifiedSignInInteractionResult
  | VerifiedRegisterInteractionResult): User['mfaVerifications'] => {
  if (!bindMfas) {
    return [];
  }

  return bindMfas.map((bindMfa) => {
    if (bindMfa.type === MfaFactor.TOTP) {
      return {
        type: MfaFactor.TOTP,
        key: bindMfa.secret,
        id: generateStandardId(),
        createdAt: new Date().toISOString(),
      };
    }

    if (bindMfa.type === MfaFactor.WebAuthn) {
      return {
        ...bindMfa,
        id: generateStandardId(),
        createdAt: new Date().toISOString(),
      };
    }

    // MfaFactor.PhoneVerificationCode
    return {
      id: generateStandardId(),
      createdAt: new Date().toISOString(),
      type: MfaFactor.BackupCode,
      codes: bindMfa.codes.map((code) => ({ code })),
    };
  });
};

const getInitialUserRoles = (
  isInAdminTenant: boolean,
  isCreatingFirstAdminUser: boolean,
  isCloud: boolean
) =>
  conditionalArray<string>(
    isInAdminTenant && AdminTenantRole.User,
    isCreatingFirstAdminUser && !isCloud && defaultManagementApiAdminName // OSS uses the legacy Management API user role
  );

// eslint-disable-next-line complexity -- @simeng refactor me
async function handleSubmitRegister(
  interaction: VerifiedRegisterInteractionResult,
  ctx: SubmitInteractionContext,
  tenantContext: TenantContext,
  log?: LogEntry
) {
  const { provider, libraries, queries, cloudConnection, id: tenantId } = tenantContext;
  const {
    users: { hasActiveUsers },
    signInExperiences: { updateDefaultSignInExperience },
    organizations,
  } = queries;

  const {
    users: { generateUserId, insertUser },
  } = libraries;

  // Only the Experience API runs the Pre-register action, so legacy refuses while it's enabled.
  assertThat(
    !(await libraries.actions.isActionEnabled(LogtoActionKey.PreRegister)),
    new RequestError({ code: 'action.registration_denied', status: 422 })
  );

  const { pendingAccountId, mfaSkipped } = interaction;
  const id = pendingAccountId ?? (await generateUserId());
  const userProfile = await parseUserProfile(tenantContext, interaction);
  await verifyNewPrimaryEmail(userProfile.primaryEmail, ctx.signInExperience);
  const mfaVerifications = parseBindMfas(interaction);

  const { client_id } = ctx.interactionDetails.params;

  const { isCloud, isIntegrationTest } = EnvSet.values;
  const [currentTenantId] = await getTenantId(ctx.URL);
  const isInAdminTenant = currentTenantId === adminTenantId;
  /**
   * Only allow creating the first admin user when it's in OSS or integration tests to avoid
   * security issues.
   */
  const isCreatingFirstAdminUser =
    (!isCloud || isIntegrationTest) &&
    isInAdminTenant &&
    String(client_id) === adminConsoleApplicationId &&
    !(await hasActiveUsers());

  // If it's Logto Cloud, Check if the new user has any pending invitations, if yes, skip onboarding flow.
  const invitations =
    isCloud && userProfile.primaryEmail
      ? await organizations.invitations.findEntities({
          invitee: userProfile.primaryEmail,
        })
      : [];
  const hasPendingInvitations = invitations.some(
    (invitation) => invitation.status === OrganizationInvitationStatus.Pending
  );

  const [user] = await insertUser(
    {
      id,
      ...userProfile,
      ...conditional(
        mfaVerifications.length > 0 && {
          mfaVerifications,
        }
      ),
      ...conditional(
        // Skip onboarding flow if the new user has pending Cloud invitations
        hasPendingInvitations && {
          customData: {
            [userOnboardingDataKey]: {
              isOnboardingDone: true,
            } satisfies UserOnboardingData,
          },
        }
      ),
      ...conditional(
        mfaSkipped && {
          logtoConfig: {
            [userMfaDataKey]: {
              skipped: true,
            },
          },
        }
      ),
    },
    {
      roleNames: getInitialUserRoles(isInAdminTenant, isCreatingFirstAdminUser, isCloud),
      isInteractive: true,
    }
  );

  if (isCreatingFirstAdminUser) {
    // In OSS, we need to limit sign-in experience to "sign-in only" once
    // the first admin has been create since we don't want other unexpected registrations
    await updateDefaultSignInExperience({
      signInMode: isCloud ? SignInMode.SignInAndRegister : SignInMode.SignIn,
    });

    // Create tenant organization and assign the admin user to it.
    // This is only for Cloud integration tests and data alignment, OSS still uses the legacy Management API user role.
    const organizationId = getTenantOrganizationId(defaultTenantId);
    await organizations.relations.users.insert({ organizationId, userId: id });
    await organizations.relations.usersRoles.insert({
      organizationId,
      organizationRoleId: getTenantRole(TenantRole.Admin).id,
      userId: id,
    });
  }

  await assignInteractionResults(ctx, provider, { login: { accountId: id } });

  ctx.assignReleaseOnSuccessInteractionHookResult({ userId: id });
  ctx.appendDataHookContext('User.Created', { user });

  // JIT provisioning for email domain
  if (user.primaryEmail) {
    // `primaryEmail` is not necessarily verified here: social registration copies it from the
    // IdP profile without requiring an `emailVerified` identifier. See the TODO on
    // `provisionOrganizationsByEmailDomain`.
    const provisionedOrganizations = await libraries.users.provisionOrganizationsByEmailDomain(
      id,
      user.primaryEmail
    );

    for (const { organizationId } of provisionedOrganizations) {
      ctx.appendDataHookContext('Organization.Membership.Updated', {
        organizationId,
      });
    }
  }

  log?.append({ userId: id });
  appInsights.client?.trackEvent({
    name: getEventName(Component.Core, CoreEvent.Register),
  });
}

async function handleSubmitSignIn(
  interaction: VerifiedSignInInteractionResult,
  ctx: SubmitInteractionContext,
  tenantContext: TenantContext,
  log?: LogEntry
) {
  const { provider, queries } = tenantContext;
  const { findUserById, updateUserById } = queries.users;

  const { accountId } = interaction;
  log?.append({ userId: accountId });

  const user = await findUserById(accountId);
  const updateUserProfile = await parseUserProfile(tenantContext, interaction, user);
  await verifyNewPrimaryEmail(updateUserProfile.primaryEmail, ctx.signInExperience);
  const mfaVerifications = parseBindMfas(interaction);
  const { mfaSkipped } = interaction;

  const updatedUser = await updateUserById(accountId, {
    ...updateUserProfile,
    ...conditional(
      mfaVerifications.length > 0 && {
        mfaVerifications: [...user.mfaVerifications, ...mfaVerifications],
      }
    ),
    ...conditional(
      mfaSkipped && {
        logtoConfig: {
          ...user.logtoConfig,
          // Merge instead of replacing, so admin-managed MFA data such as `required` is not
          // cleared by the legacy flow, which does not understand those fields.
          [userMfaDataKey]: {
            ...userLogtoConfigGuard.safeParse(user.logtoConfig).data?.[userMfaDataKey],
            skipped: true,
          },
        },
      }
    ),
  });

  await assignInteractionResults(ctx, provider, { login: { accountId } });

  ctx.assignReleaseOnSuccessInteractionHookResult({ userId: accountId });
  // Trigger user.updated data hook event if the user profile or mfa data is updated
  if (hasUpdatedProfile(updateUserProfile) || mfaVerifications.length > 0) {
    ctx.appendDataHookContext('User.Data.Updated', { user: updatedUser });
  }

  appInsights.client?.trackEvent({
    name: getEventName(Component.Core, CoreEvent.SignIn),
  });
}

export default async function submitInteraction(
  interaction: VerifiedInteractionResult,
  ctx: SubmitInteractionContext,
  tenantContext: TenantContext,
  log?: LogEntry
) {
  const { provider, queries } = tenantContext;
  const { updateUserById } = queries.users;
  const { event, profile, identifiers } = interaction;

  verifyCaptchaSettings(identifiers, ctx.signInExperience);

  if (event === InteractionEvent.Register) {
    return handleSubmitRegister(interaction, ctx, tenantContext, log);
  }

  const { accountId } = interaction;
  log?.append({ userId: accountId });

  if (event === InteractionEvent.SignIn) {
    return handleSubmitSignIn(interaction, ctx, tenantContext, log);
  }

  // Forgot Password
  const { passwordEncrypted, passwordEncryptionMethod } = await encryptUserPassword(
    profile.password
  );
  const user = await updateUserById(accountId, {
    passwordEncrypted,
    passwordEncryptionMethod,
  });
  ctx.assignReleaseOnSuccessInteractionHookResult({ userId: accountId });
  ctx.appendDataHookContext('User.Data.Updated', { user });

  await clearInteractionStorage(ctx, provider);
  ctx.status = 204;
}

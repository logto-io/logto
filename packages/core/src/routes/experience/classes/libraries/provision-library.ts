/* eslint-disable max-lines */
import { Component, CoreEvent, getEventName } from '@logto/app-insights/custom-event';
import { appInsights } from '@logto/app-insights/node';
import {
  adminConsoleApplicationId,
  adminTenantId,
  AdminTenantRole,
  defaultManagementApiAdminName,
  defaultTenantId,
  getTenantOrganizationId,
  getTenantRole,
  isVerificationCodeMfaFactor,
  type JitOrganizationRoleAssignment,
  MfaFactor,
  type MfaVerification,
  OrganizationInvitationStatus,
  SignInMode,
  TenantRole,
  type JsonObject,
  userMfaDataGuard,
  userMfaDataKey,
  userOnboardingDataKey,
  type User,
  type UserOnboardingData,
} from '@logto/schemas';
import { generateStandardId } from '@logto/shared';
import {
  condArray,
  conditional,
  conditionalArray,
  type Nullable,
  trySafe,
} from '@silverhand/essentials';

import { EnvSet } from '#src/env-set/index.js';
import RequestError from '#src/errors/RequestError/index.js';
import { truncateMembershipDelta } from '#src/libraries/hook/utils.js';
import { buildUserPasswordPayload } from '#src/libraries/user.utils.js';
import { type JitOrganization } from '#src/queries/organization/email-domains.js';
import type TenantContext from '#src/tenants/TenantContext.js';
import assertThat from '#src/utils/assert-that.js';
import { buildAppInsightsTelemetry } from '#src/utils/request.js';
import { getTenantId } from '#src/utils/tenant.js';

import {
  type InteractionProfile,
  type InteractionUserProvisioningProfile,
  type WithHooksAndLogsContext,
} from '../../types.js';
import { toUserSocialIdentityData } from '../utils.js';

import {
  assertEnterpriseSsoIdentityAvailable,
  getProfileIdentifierCollisionPayload,
} from './provisioning-profile.js';

type OrganizationProvisionPayload =
  | {
      userId: string;
      ssoConnectorId: string;
    }
  | {
      userId: string;
      organizationIds: string[];
      organizationRoles?: JitOrganizationRoleAssignment[];
    };

type ProvisioningCustomDataOptions = {
  mergeCustomData?: boolean;
};

type ProvisionMfaVerificationsOptions = {
  /**
   * MFA factors migrated by an Action. They are merged into the user's existing factors; a
   * conflicting factor fails the write instead of being replaced, except that an exhausted backup
   * code factor is replaced by a new set.
   */
  mfaVerifications?: MfaVerification[];
};

type CreateUserOptions = {
  checkIdentifierCollision?: boolean;
} & ProvisioningCustomDataOptions &
  ProvisionMfaVerificationsOptions;

type UpdateUserOptions = ProvisioningCustomDataOptions &
  ProvisionMfaVerificationsOptions & {
    /** Write only when the user has no local password; returns `null` when the condition misses. */
    onlyIfNoPassword?: boolean;
  };

type MfaUpdate = {
  mfaVerifications: MfaVerification[];
  logtoConfig: JsonObject;
};

const mergeCreateUserCustomData = (
  existingCustomData: JsonObject | undefined,
  customData: JsonObject | undefined
): JsonObject | undefined => {
  const mergedCustomData =
    customData && Object.keys(customData).length > 0
      ? {
          ...customData,
          ...existingCustomData,
        }
      : existingCustomData;

  return mergedCustomData && Object.keys(mergedCustomData).length > 0
    ? mergedCustomData
    : undefined;
};

const mergeUpdateUserCustomData = (
  existingCustomData: JsonObject | undefined,
  customData: JsonObject | undefined
): JsonObject | undefined =>
  customData && Object.keys(customData).length > 0
    ? {
        ...existingCustomData,
        ...customData,
      }
    : undefined;

/**
 * Mark MFA as enabled for a user who is receiving migrated factors.
 *
 * New users are inserted with MFA disabled, so the sign-in MFA gate would skip the migrated
 * factors. An explicit `skipMfaOnSignIn` set by the user or an admin is preserved, as are other MFA
 * preferences.
 */
const enableMfaInLogtoConfig = (logtoConfig: JsonObject): JsonObject => {
  const mfaData = userMfaDataGuard.safeParse(logtoConfig[userMfaDataKey]);

  return {
    ...logtoConfig,
    [userMfaDataKey]: {
      ...(mfaData.success ? mfaData.data : {}),
      enabled: true,
    },
  };
};

const isSameMfaFactor = (current: MfaVerification, migrated: MfaVerification) =>
  (current.type === MfaFactor.TOTP &&
    migrated.type === MfaFactor.TOTP &&
    current.key === migrated.key) ||
  (current.type === MfaFactor.WebAuthn &&
    migrated.type === MfaFactor.WebAuthn &&
    current.credentialId === migrated.credentialId &&
    current.publicKey === migrated.publicKey) ||
  // Existing codes keep their used state, so re-sending used codes cannot make them valid again.
  (current.type === MfaFactor.BackupCode &&
    migrated.type === MfaFactor.BackupCode &&
    migrated.codes.every(({ code }) => current.codes.some((existing) => existing.code === code)));

/**
 * Merge migrated MFA factors into the user's existing factors.
 *
 * Conflicting factors fail instead of being overwritten, matching the Management API rules: one
 * TOTP factor, one backup code factor with unused codes, and backup codes only alongside another
 * factor. An exhausted backup code factor is replaced by a new set. WebAuthn credentials must be
 * unique, including within the migrated set. A migrated factor identical to an existing one is
 * skipped, so a user who already has it is not locked out of every later sign-in. Backup codes are
 * identical when every migrated code is already in the user's set, used or not.
 */
const mergeMfaVerifications = (
  existing: readonly MfaVerification[],
  migrated: readonly MfaVerification[]
): MfaVerification[] => {
  const incoming = migrated.filter(
    (verification) => !existing.some((current) => isSameMfaFactor(current, verification))
  );
  const incomingTotp = incoming.filter(({ type }) => type === MfaFactor.TOTP);
  const incomingBackupCode = incoming.filter(({ type }) => type === MfaFactor.BackupCode);

  assertThat(
    incomingTotp.length <= 1 &&
      (incomingTotp.length === 0 || existing.every(({ type }) => type !== MfaFactor.TOTP)),
    new RequestError({ code: 'user.totp_already_in_use', status: 422 })
  );

  // An exhausted backup code factor may be followed by a new set, as in the Management API.
  assertThat(
    incomingBackupCode.length <= 1 &&
      (incomingBackupCode.length === 0 ||
        existing.every(
          (verification) =>
            verification.type !== MfaFactor.BackupCode ||
            verification.codes.every(({ usedAt }) => usedAt)
        )),
    new RequestError({ code: 'user.backup_code_already_in_use', status: 422 })
  );

  const isNonBackupCodeAuthenticator = ({ type }: MfaVerification) =>
    type !== MfaFactor.BackupCode && !isVerificationCodeMfaFactor(type);

  assertThat(
    incomingBackupCode.length === 0 ||
      existing.some((verification) => isNonBackupCodeAuthenticator(verification)) ||
      incoming.some((verification) => isNonBackupCodeAuthenticator(verification)),
    new RequestError({ code: 'session.mfa.backup_code_can_not_be_alone', status: 422 })
  );

  // Backup code verification reads the first backup-code factor, so a replacement set must
  // replace the exhausted factor instead of being shadowed by it.
  const existingForMerge =
    incomingBackupCode.length > 0
      ? existing.filter(({ type }) => type !== MfaFactor.BackupCode)
      : existing;

  const credentialIds = new Set(
    existing.flatMap((verification) =>
      verification.type === MfaFactor.WebAuthn ? [verification.credentialId] : []
    )
  );

  for (const verification of incoming) {
    if (verification.type !== MfaFactor.WebAuthn) {
      continue;
    }

    assertThat(
      !credentialIds.has(verification.credentialId),
      new RequestError({ code: 'session.mfa.bind_mfa_existed', status: 422 })
    );
    credentialIds.add(verification.credentialId);
  }

  return [...existingForMerge, ...incoming];
};

const buildCreateUserMfaPayload = (
  mfaVerifications: MfaVerification[] | undefined
): { logtoConfig: JsonObject; mfaVerifications?: MfaVerification[] } => {
  if (!mfaVerifications || mfaVerifications.length === 0) {
    return { logtoConfig: { [userMfaDataKey]: { enabled: false } } };
  }

  return {
    logtoConfig: { [userMfaDataKey]: { enabled: true } },
    mfaVerifications: mergeMfaVerifications([], mfaVerifications),
  };
};

export class ProvisionLibrary {
  constructor(
    private readonly tenantContext: TenantContext,
    private readonly ctx: WithHooksAndLogsContext
  ) {}

  /**
   * Insert a new user into the Logto database using the provided profile.
   *
   * - Provision all JIT organizations for the user if necessary.
   * - Assign the first user to the admin role and the default tenant organization membership. [OSS only]
   */
  async createUser(
    profile: InteractionProfile,
    {
      checkIdentifierCollision: shouldCheckIdentifierCollision = false,
      mergeCustomData: shouldMergeCustomData = false,
      mfaVerifications,
    }: CreateUserOptions = {}
  ) {
    const {
      libraries: {
        users: { checkIdentifierCollision, generateUserId, insertUser },
        socials: { upsertSocialTokenSetSecret },
        ssoConnectors: { upsertEnterpriseSsoTokenSetSecret },
      },
    } = this.tenantContext;

    const {
      socialIdentity,
      enterpriseSsoIdentity,
      syncedEnterpriseSsoIdentity,
      jitOrganizationIds,
      jitOrganizationRoles,
      socialConnectorTokenSetSecret,
      enterpriseSsoConnectorTokenSetSecret,
      passwordEncrypted,
      passwordEncryptionMethod,
      ...rest
    } = profile;

    if (shouldCheckIdentifierCollision) {
      await checkIdentifierCollision(getProfileIdentifierCollisionPayload(profile));
      await assertEnterpriseSsoIdentityAvailable(
        this.tenantContext.queries.userSsoIdentities,
        enterpriseSsoIdentity
      );
    }

    const { isCreatingFirstAdminUser, initialUserRoles, customData } =
      await this.getUserProvisionContext(profile);
    const customDataForInsert = shouldMergeCustomData
      ? mergeCreateUserCustomData(customData, profile.customData)
      : customData;
    await this.assertWebAuthnCredentialsUnbound(mfaVerifications);
    const mfaPayload = buildCreateUserMfaPayload(mfaVerifications);

    const [user] = await insertUser(
      {
        id: await generateUserId(),
        ...rest,
        ...conditional(
          passwordEncrypted &&
            passwordEncryptionMethod &&
            buildUserPasswordPayload({
              passwordEncrypted,
              passwordEncryptionMethod,
            })
        ),
        ...conditional(socialIdentity && { identities: toUserSocialIdentityData(socialIdentity) }),
        ...conditional(customDataForInsert && { customData: customDataForInsert }),
        ...mfaPayload,
      },
      { roleNames: initialUserRoles, isInteractive: true }
    );

    if (enterpriseSsoIdentity) {
      await this.addSsoIdentityToUser(user.id, enterpriseSsoIdentity);
    }

    if (isCreatingFirstAdminUser) {
      await this.provisionForFirstAdminUser(user);
    }

    if (socialConnectorTokenSetSecret) {
      // Upsert token set secret should not break the normal social authentication and link flow
      await trySafe(
        async () => upsertSocialTokenSetSecret(user.id, socialConnectorTokenSetSecret),
        (error) => {
          void appInsights.trackException(error, buildAppInsightsTelemetry(this.ctx));
        }
      );
    }

    if (enterpriseSsoConnectorTokenSetSecret) {
      await upsertEnterpriseSsoTokenSetSecret(
        user.id,
        enterpriseSsoConnectorTokenSetSecret,
        this.ctx
      );
    }

    await this.provisionNewUserJitOrganizations(user.id, profile);

    this.ctx.appendDataHookContext('User.Created', { user });

    this.triggerAnalyticReports(user);

    return user;
  }

  async updateUser(
    userId: string,
    provisioningProfile: InteractionUserProvisioningProfile,
    {
      mergeCustomData: shouldMergeCustomData = false,
      mfaVerifications,
      onlyIfNoPassword = false,
    }: UpdateUserOptions = {}
  ): Promise<Nullable<User>> {
    const { queries, libraries } = this.tenantContext;

    await libraries.users.checkIdentifierCollision(
      getProfileIdentifierCollisionPayload(provisioningProfile),
      userId
    );

    const { passwordEncrypted, passwordEncryptionMethod, customData, profile, ...updateProfile } =
      provisioningProfile;
    const { customDataForUpdate, existingUser } = await this.resolveCustomDataForUpdate(
      userId,
      customData,
      shouldMergeCustomData
    );
    const profileForUpdate = await this.resolveProfileForUpdate(
      userId,
      profile,
      customDataForUpdate,
      existingUser
    );
    const mfaUpdate = await this.resolveMfaUpdate(userId, mfaVerifications, existingUser);
    const updatePayload = this.buildUpdateUserPayload({
      updateProfile,
      profileForUpdate,
      customDataForUpdate,
      passwordEncrypted,
      passwordEncryptionMethod,
      mfaVerifications: mfaUpdate?.mfaVerifications,
      logtoConfig: mfaUpdate?.logtoConfig,
    });

    if (Object.keys(updatePayload).length === 0) {
      return queries.users.findUserById(userId);
    }

    const jsonbMode = customDataForUpdate === undefined ? 'merge' : 'replace';
    const user = onlyIfNoPassword
      ? await queries.users.updateUserByIdIfNoPassword(userId, updatePayload, jsonbMode)
      : await queries.users.updateUserById(userId, updatePayload, jsonbMode);

    if (!user) {
      return null;
    }

    this.ctx.appendDataHookContext('User.Data.Updated', { user });

    return user;
  }

  async addSsoIdentityToUser(
    userId: string,
    enterpriseSsoIdentity: Required<InteractionProfile>['enterpriseSsoIdentity']
  ) {
    const {
      queries: { userSsoIdentities: userSsoIdentitiesQueries },
    } = this.tenantContext;

    await userSsoIdentitiesQueries.insert({
      id: generateStandardId(),
      userId,
      ...enterpriseSsoIdentity,
    });

    await this.provisionNewUserJitOrganizations(userId, { enterpriseSsoIdentity });
  }

  /**
   * Add the user to the JIT organizations resolved from the enterprise SSO connector or from the
   * explicit organization IDs (e.g. an admin invite carried by a one-time token / Magic link).
   * For email-domain JIT, use `provisionJitOrganizationByEmailDomain` instead.
   */
  async provisionJitOrganization(payload: OrganizationProvisionPayload) {
    const {
      libraries: { users: usersLibraries },
    } = this.tenantContext;

    const provisionedOrganizations = await usersLibraries.provisionOrganizations(payload);

    this.appendMembershipUpdatedHooks(payload.userId, provisionedOrganizations);

    return provisionedOrganizations;
  }

  /**
   * Provision the user with JIT organizations based on the email domain.
   */
  private async provisionJitOrganizationByEmailDomain(
    userId: string,
    email: string,
    excludedOrganizationIds: readonly string[] = []
  ) {
    const {
      libraries: { users: usersLibraries },
    } = this.tenantContext;

    const provisionedOrganizations = await usersLibraries.provisionOrganizationsByEmailDomain(
      userId,
      email,
      excludedOrganizationIds
    );

    this.appendMembershipUpdatedHooks(userId, provisionedOrganizations);

    return provisionedOrganizations;
  }

  private appendMembershipUpdatedHooks(
    userId: string,
    provisionedOrganizations: readonly JitOrganization[]
  ) {
    for (const { organizationId } of provisionedOrganizations) {
      this.ctx.appendDataHookContext('Organization.Membership.Updated', {
        organizationId,
        ...truncateMembershipDelta({ addedUserIds: [userId] }),
      });
    }
  }

  /**
   * This method is used to get the provision context for a new user registration.
   * It will return the provision context based on the current tenant and the request context.
   */
  private async resolveProfileForUpdate(
    userId: string,
    profile: InteractionUserProvisioningProfile['profile'],
    customDataForUpdate: JsonObject | undefined,
    existingUser?: User
  ) {
    const profilePatch =
      profile !== undefined && Object.keys(profile).length > 0 ? profile : undefined;

    if (profilePatch === undefined || customDataForUpdate === undefined) {
      return profilePatch;
    }

    const user = existingUser ?? (await this.tenantContext.queries.users.findUserById(userId));

    return {
      ...user.profile,
      ...profilePatch,
    };
  }

  private async resolveMfaUpdate(
    userId: string,
    mfaVerifications: MfaVerification[] | undefined,
    existingUser?: User
  ): Promise<MfaUpdate | undefined> {
    if (!mfaVerifications || mfaVerifications.length === 0) {
      return;
    }

    await this.assertWebAuthnCredentialsUnbound(mfaVerifications, userId);
    const user = existingUser ?? (await this.tenantContext.queries.users.findUserById(userId));

    return {
      mfaVerifications: mergeMfaVerifications(user.mfaVerifications, mfaVerifications),
      logtoConfig: enableMfaInLogtoConfig(user.logtoConfig),
    };
  }

  /**
   * Passkey sign-in resolves a credential to a single user, so a migrated WebAuthn credential that
   * already belongs to another user would let either user sign in as the other.
   */
  private async assertWebAuthnCredentialsUnbound(
    mfaVerifications: MfaVerification[] | undefined,
    userId?: string
  ) {
    const { findUserByWebAuthnCredential } = this.tenantContext.queries.users;
    const credentialIds = (mfaVerifications ?? []).flatMap((verification) =>
      verification.type === MfaFactor.WebAuthn ? [verification.credentialId] : []
    );
    const owners = await Promise.all(
      credentialIds.map(async (credentialId) => findUserByWebAuthnCredential(credentialId))
    );

    assertThat(
      owners.every((owner) => !owner || owner.id === userId),
      new RequestError({ code: 'session.mfa.bind_mfa_existed', status: 422 })
    );
  }

  private buildUpdateUserPayload({
    updateProfile,
    profileForUpdate,
    customDataForUpdate,
    passwordEncrypted,
    passwordEncryptionMethod,
    mfaVerifications,
    logtoConfig,
  }: {
    updateProfile: Omit<
      InteractionUserProvisioningProfile,
      'passwordEncrypted' | 'passwordEncryptionMethod' | 'customData' | 'profile'
    >;
    profileForUpdate: InteractionUserProvisioningProfile['profile'];
    customDataForUpdate: JsonObject | undefined;
    passwordEncrypted: InteractionUserProvisioningProfile['passwordEncrypted'];
    passwordEncryptionMethod: InteractionUserProvisioningProfile['passwordEncryptionMethod'];
    mfaVerifications: MfaVerification[] | undefined;
    logtoConfig: JsonObject | undefined;
  }) {
    return {
      ...updateProfile,
      ...conditional(profileForUpdate !== undefined && { profile: profileForUpdate }),
      ...conditional(customDataForUpdate !== undefined && { customData: customDataForUpdate }),
      ...conditional(
        passwordEncrypted &&
          passwordEncryptionMethod &&
          buildUserPasswordPayload({
            passwordEncrypted,
            passwordEncryptionMethod,
          })
      ),
      ...conditional(mfaVerifications !== undefined && { mfaVerifications }),
      ...conditional(logtoConfig !== undefined && { logtoConfig }),
    };
  }

  private async resolveCustomDataForUpdate(
    userId: string,
    customData: JsonObject | undefined,
    shouldMergeCustomData: boolean
  ): Promise<{ customDataForUpdate: JsonObject | undefined; existingUser?: User }> {
    if (customData === undefined) {
      return { customDataForUpdate: undefined };
    }

    if (!shouldMergeCustomData) {
      return {
        customDataForUpdate: Object.keys(customData).length > 0 ? customData : undefined,
      };
    }

    if (Object.keys(customData).length === 0) {
      return { customDataForUpdate: undefined };
    }

    const existingUser = await this.tenantContext.queries.users.findUserById(userId);

    return {
      customDataForUpdate: mergeUpdateUserCustomData(existingUser.customData, customData),
      existingUser,
    };
  }

  private async getUserProvisionContext(profile: InteractionProfile): Promise<{
    /** Admin user provisioning flag */
    isCreatingFirstAdminUser: boolean;
    /** Initial user roles for admin tenant users */
    initialUserRoles: string[];
    /** Skip onboarding flow if the new user has pending Cloud invitations */
    customData?: JsonObject;
  }> {
    const {
      provider,
      queries: {
        users: { hasActiveUsers },
        organizations: organizationsQueries,
      },
    } = this.tenantContext;

    const { req, res, URL } = this.ctx;

    const [interactionDetails, [currentTenantId]] = await Promise.all([
      provider.interactionDetails(req, res),
      getTenantId(URL),
    ]);

    const {
      params: { client_id },
    } = interactionDetails;

    const isAdminTenant = currentTenantId === adminTenantId;
    const isAdminConsoleApp = String(client_id) === adminConsoleApplicationId;

    const { isCloud, isIntegrationTest } = EnvSet.values;

    /**
     * Only allow creating the first admin user when
     *
     * - it's in OSS or integration tests
     * - it's in the admin tenant
     * - the client_id is the admin console application
     * - there are no active users in the tenant
     */
    const isCreatingFirstAdminUser =
      (!isCloud || isIntegrationTest) &&
      isAdminTenant &&
      isAdminConsoleApp &&
      !(await hasActiveUsers());

    const invitations =
      isCloud && profile.primaryEmail
        ? await organizationsQueries.invitations.findEntities({
            invitee: profile.primaryEmail,
          })
        : [];

    const hasPendingInvitations = invitations.some(
      (invitation) => invitation.status === OrganizationInvitationStatus.Pending
    );

    const initialUserRoles = this.getInitialUserRoles(
      isAdminTenant,
      isCreatingFirstAdminUser,
      isCloud
    );

    // Skip onboarding flow if the new user has pending Cloud invitations
    const customData = hasPendingInvitations
      ? {
          [userOnboardingDataKey]: {
            isOnboardingDone: true,
          } satisfies UserOnboardingData,
        }
      : undefined;

    return {
      isCreatingFirstAdminUser,
      initialUserRoles,
      customData,
    };
  }

  /**
   * Provision the organization for a new user
   *
   * - If the user has an enterprise SSO identity, provision the organization based on the SSO connector
   * - Otherwise, provision the organization based on the primary email
   */
  private async provisionNewUserJitOrganizations(
    userId: string,
    {
      primaryEmail,
      enterpriseSsoIdentity,
      jitOrganizationIds,
      jitOrganizationRoles,
    }: InteractionProfile
  ) {
    const extraJitOrganizations = condArray(
      jitOrganizationIds &&
        (await this.provisionJitOrganization({
          userId,
          organizationIds: jitOrganizationIds,
          organizationRoles: jitOrganizationRoles,
        }))
    );
    if (enterpriseSsoIdentity) {
      return [
        ...extraJitOrganizations,
        ...(await this.provisionJitOrganization({
          userId,
          ssoConnectorId: enterpriseSsoIdentity.ssoConnectorId,
        })),
      ];
    }
    if (primaryEmail) {
      return [
        ...extraJitOrganizations,
        ...(await this.provisionJitOrganizationByEmailDomain(
          userId,
          primaryEmail,
          // The one-time token roles replace the default JIT roles of their organizations, so
          // don't let email-domain JIT add the default roles back.
          jitOrganizationRoles?.map(({ organizationId }) => organizationId)
        )),
      ];
    }
  }

  /**
   * First admin user provision
   *
   * - For OSS, update the default sign-in experience to "sign-in only" once the first admin has been created.
   * - Add the user to the default organization and assign the admin role.
   */
  private async provisionForFirstAdminUser({ id }: User) {
    const { isCloud } = EnvSet.values;

    const {
      queries: { signInExperiences, organizations },
    } = this.tenantContext;

    // In OSS, we need to limit sign-in experience to "sign-in only" once
    // the first admin has been create since we don't want other unexpected registrations
    await signInExperiences.updateDefaultSignInExperience({
      signInMode: isCloud ? SignInMode.SignInAndRegister : SignInMode.SignIn,
    });

    const organizationId = getTenantOrganizationId(defaultTenantId);
    await organizations.relations.users.insert({ organizationId, userId: id });
    await organizations.relations.usersRoles.insert({
      organizationId,
      userId: id,
      organizationRoleId: getTenantRole(TenantRole.Admin).id,
    });
  }

  private readonly getInitialUserRoles = (
    isInAdminTenant: boolean,
    isCreatingFirstAdminUser: boolean,
    isCloud: boolean
  ) =>
    conditionalArray<string>(
      isInAdminTenant && AdminTenantRole.User,
      isCreatingFirstAdminUser && !isCloud && defaultManagementApiAdminName // OSS uses the legacy Management API user role
    );

  private readonly triggerAnalyticReports = ({ id }: User) => {
    appInsights.client?.trackEvent({
      name: getEventName(Component.Core, CoreEvent.Register),
    });
  };
}
/* eslint-enable max-lines */

/* eslint-disable max-lines -- The user library keeps all user-related operations, including JIT provisioning, in one place. */
import type {
  BindMfa,
  CreateUser,
  JitOrganizationRoleAssignment,
  Scope,
  User,
} from '@logto/schemas';
import {
  adminTenantId,
  isManagementApi,
  ProductEvent,
  RoleType,
  UsersPasswordEncryptionMethod,
} from '@logto/schemas';
import { generateStandardShortId, generateStandardId } from '@logto/shared';
import type { Nullable } from '@silverhand/essentials';
import { deduplicateByKey, condArray } from '@silverhand/essentials';
import pRetry from 'p-retry';

import { EnvSet } from '#src/env-set/index.js';
import RequestError from '#src/errors/RequestError/index.js';
import { type JitOrganization } from '#src/queries/organization/email-domains.js';
import { createUsersRolesQueries } from '#src/queries/users-roles.js';
import type Queries from '#src/tenants/Queries.js';
import assertThat from '#src/utils/assert-that.js';
import type { OmitAutoSetFields } from '#src/utils/sql.js';

import { captureDeveloperEvent } from '../utils/posthog.js';

import { isPasswordValid, rejectInvalidCredentials } from './user-password-verification.js';
import { convertBindMfaToMfaVerification, encryptUserPassword } from './user.utils.js';

export type InsertUserResult = [User];

export type UserLibrary = ReturnType<typeof createUserLibrary>;

export const createUserLibrary = (tenantId: string, queries: Queries) => {
  const {
    pool,
    roles: { findDefaultRoles, findRolesByRoleNames, findRoleByRoleName, findRolesByRoleIds },
    users: {
      hasUser,
      hasUserWithEmail,
      hasUserWithId,
      hasUserWithNormalizedPhone,
      hasUserWithIdentity,
      findUsersByIds,
      updateUserById,
      insertUser: insertUserQuery,
      findUserById,
    },
    usersRoles: { findUsersRolesByRoleId, findUsersRolesByUserId },
    rolesScopes: { findRolesScopesByRoleIds },
    scopes: { findScopesByIdsAndResourceIndicator },
    organizations,
    oidcModelInstances: { revokeInstanceByUserId },
    userSsoIdentities,
    oidcSessionExtensions,
    signInExperiences: { getUsernameCaseSensitive },
  } = queries;

  const generateUserId = async (retries = 500) =>
    pRetry(
      async () => {
        const id = generateStandardShortId();

        if (!(await hasUserWithId(id))) {
          return id;
        }

        throw new Error('Cannot generate user ID in reasonable retries');
      },
      { retries, factor: 0 } // No need for exponential backoff
    );

  type InsertUserOptions = {
    /** Additional role names to assign to the user upon creation. */
    roleNames?: string[];
    /**
     * Whether the user is created via an interactive flow (e.g. sign up).
     * @default false
     */
    isInteractive?: boolean;
  };

  const insertUser = async (
    data: OmitAutoSetFields<CreateUser>,
    options?: InsertUserOptions
  ): Promise<InsertUserResult> => {
    const { isInteractive = false } = options ?? {};
    const roleNames = [...EnvSet.values.userDefaultRoleNames, ...(options?.roleNames ?? [])];
    const [parameterRoles, defaultRoles] = await Promise.all([
      findRolesByRoleNames(roleNames),
      findDefaultRoles(RoleType.User),
    ]);

    assertThat(parameterRoles.length === roleNames.length, 'role.default_role_missing');

    const result = await pool.transaction<[User]>(async (connection) => {
      const user = await insertUserQuery(data);
      const roles = deduplicateByKey([...parameterRoles, ...defaultRoles], 'id');

      if (roles.length > 0) {
        const { insertUsersRoles } = createUsersRolesQueries(connection);
        await insertUsersRoles(
          roles.map(({ id }) => ({ id: generateStandardId(), userId: user.id, roleId: id }))
        );
      }

      return [user];
    });

    if (tenantId === adminTenantId) {
      captureDeveloperEvent(result[0].id, ProductEvent.DeveloperCreated, { isInteractive });
    }

    return result;
  };

  const checkIdentifierCollision = async (
    identifiers: {
      username?: Nullable<string>;
      primaryEmail?: Nullable<string>;
      primaryPhone?: Nullable<string>;
      identity?: Nullable<{ target: string; id: string }>;
    },
    excludeUserId?: string
  ) => {
    const { primaryEmail, primaryPhone, username, identity } = identifiers;

    if (primaryEmail && (await hasUserWithEmail(primaryEmail, excludeUserId))) {
      throw new RequestError({ code: 'user.email_already_in_use', status: 422 });
    }

    if (primaryPhone && (await hasUserWithNormalizedPhone(primaryPhone, excludeUserId))) {
      throw new RequestError({ code: 'user.phone_already_in_use', status: 422 });
    }

    if (username && (await hasUser(username, await getUsernameCaseSensitive(), excludeUserId))) {
      throw new RequestError({ code: 'user.username_already_in_use', status: 422 });
    }

    if (identity && (await hasUserWithIdentity(identity.target, identity.id, excludeUserId))) {
      throw new RequestError({ code: 'user.identity_already_in_use', status: 422 });
    }
  };

  const findUsersByRoleName = async (roleName: string) => {
    const role = await findRoleByRoleName(roleName);

    if (!role) {
      return [];
    }

    const usersRoles = await findUsersRolesByRoleId(role.id);

    if (usersRoles.length === 0) {
      return [];
    }

    return findUsersByIds(usersRoles.map(({ userId }) => userId));
  };

  /**
   * Find user scopes for a resource indicator, from roles and organization roles.
   * Set `organizationId` to narrow down the search to the specific organization, otherwise it will search all organizations.
   */
  const findUserScopesForResourceIndicator = async (
    userId: string,
    resourceIndicator: string,
    findFromOrganizations = false,
    organizationId?: string
  ): Promise<readonly Scope[]> => {
    const usersRoles = await findUsersRolesByUserId(userId);
    const rolesScopes = await findRolesScopesByRoleIds(usersRoles.map(({ roleId }) => roleId));
    const organizationScopes =
      findFromOrganizations && !isManagementApi(resourceIndicator)
        ? await organizations.relations.usersRoles.getUserResourceScopes(
            userId,
            resourceIndicator,
            organizationId
          )
        : [];

    const scopes = await findScopesByIdsAndResourceIndicator(
      [...rolesScopes.map(({ scopeId }) => scopeId), ...organizationScopes.map(({ id }) => id)],
      resourceIndicator
    );

    return scopes;
  };

  const findUserRoles = async (userId: string) => {
    const usersRoles = await findUsersRolesByUserId(userId);
    const roles = await findRolesByRoleIds(usersRoles.map(({ roleId }) => roleId));

    return roles;
  };

  const addUserMfaVerification = async (userId: string, payload: BindMfa) => {
    // TODO @sijie use jsonb array append
    const { mfaVerifications } = await findUserById(userId);
    await updateUserById(userId, {
      mfaVerifications: [...mfaVerifications, convertBindMfaToMfaVerification(payload)],
    });
  };

  const verifyUserPassword = async (user: Nullable<User>, password: string): Promise<User> => {
    if (!user?.passwordEncrypted || !user.passwordEncryptionMethod) {
      return rejectInvalidCredentials(password);
    }

    const { passwordEncrypted, passwordEncryptionMethod, id } = user;
    const isValid = await isPasswordValid({
      password,
      passwordEncrypted,
      passwordEncryptionMethod,
    });

    if (!isValid) {
      return rejectInvalidCredentials(password, passwordEncryptionMethod);
    }

    // Migrate password to default algorithm: argon2i
    if (passwordEncryptionMethod !== UsersPasswordEncryptionMethod.Argon2i) {
      const { passwordEncrypted: newEncrypted, passwordEncryptionMethod: newMethod } =
        await encryptUserPassword(password);
      return updateUserById(id, {
        passwordEncrypted: newEncrypted,
        passwordEncryptionMethod: newMethod,
      });
    }

    return user;
  };

  const signOutUser = async (userId: string, { revokeGrants = false } = {}) => {
    await Promise.all([
      revokeInstanceByUserId('AccessToken', userId),
      revokeInstanceByUserId('RefreshToken', userId),
      revokeInstanceByUserId('Session', userId),
      oidcSessionExtensions.deleteByAccountId(userId),
      ...(revokeGrants ? [revokeInstanceByUserId('Grant', userId)] : []),
    ]);
  };

  /**
   * Expose the findUserSsoIdentitiesByUserId query method for the user library.
   */
  const findUserSsoIdentities = async (userId: string) =>
    userSsoIdentities.findUserSsoIdentitiesByUserId(userId);

  type ProvisionOrganizationsParams =
    | {
        /** The user ID to provision organizations for. */
        userId: string;
        /** The SSO connector ID to determine JIT organizations. */
        ssoConnectorId: string;
        organizationIds?: undefined;
        organizationRoles?: undefined;
      }
    | {
        userId: string;
        organizationIds: string[];
        /** When set, assign these roles instead of the default JIT roles of the given organizations. */
        organizationRoles?: JitOrganizationRoleAssignment[];
        ssoConnectorId?: undefined;
      };

  /**
   * Insert the user into the resolved JIT organizations and assign the corresponding JIT roles.
   * Returns only the orgs the user was newly added to (i.e. orgs the user was not already a member of).
   */
  const insertJitMemberships = async (
    userId: string,
    jitOrganizations: readonly JitOrganization[]
  ): Promise<readonly JitOrganization[]> => {
    if (jitOrganizations.length === 0) {
      return [];
    }

    // Snapshot pre-existing memberships before the insert; afterwards
    // `getExistingOrganizationIds` cannot distinguish pre-existing from newly-added rows.
    const jitOrganizationIds = jitOrganizations.map(({ organizationId }) => organizationId);
    const existingOrganizationIds = new Set(
      await organizations.relations.users.getExistingOrganizationIds(userId, jitOrganizationIds)
    );

    await organizations.relations.users.insert(
      ...jitOrganizationIds.map((organizationId) => ({ organizationId, userId }))
    );

    const data = jitOrganizations.flatMap(({ organizationId, organizationRoleIds }) =>
      organizationRoleIds.map((organizationRoleId) => ({
        organizationId,
        organizationRoleId,
        userId,
      }))
    );
    if (data.length > 0) {
      await organizations.relations.usersRoles.insert(...data);
    }

    return jitOrganizations.filter(
      ({ organizationId }) => !existingOrganizationIds.has(organizationId)
    );
  };

  /**
   * Resolve the explicit JIT organizations. When role assignments are given, they replace the
   * default JIT roles of their organizations, while the other organizations keep the default ones.
   * The roles may have changed since the assignments were recorded (e.g. in a one-time token), so
   * only the ones that can still be assigned to a user are kept; assigning the others would
   * violate the constraints of the relation table and fail the whole sign-in.
   */
  const findJitOrganizationsByIds = async (
    organizationIds: string[],
    organizationRoles: JitOrganizationRoleAssignment[] = []
  ): Promise<readonly JitOrganization[]> => {
    const jitOrganizations = await organizations.jit.getJitOrganizationsByIds(organizationIds);

    if (organizationRoles.length === 0) {
      return jitOrganizations;
    }

    const roles = await organizations.roles.findByIds([
      ...new Set(organizationRoles.flatMap(({ organizationRoleIds }) => organizationRoleIds)),
    ]);
    const userRoleIds = new Set(
      roles.filter(({ type }) => type === RoleType.User).map(({ id }) => id)
    );

    return jitOrganizations.map((jitOrganization) => {
      const assignment = organizationRoles.find(
        ({ organizationId }) => organizationId === jitOrganization.organizationId
      );

      return assignment
        ? {
            organizationId: assignment.organizationId,
            organizationRoleIds: assignment.organizationRoleIds.filter((id) => userRoleIds.has(id)),
          }
        : jitOrganization;
    });
  };

  /**
   * Provision the user with JIT organizations and roles based on SSO connector or explicit org IDs.
   * For email-domain JIT, use `provisionOrganizationsByEmailDomain` instead.
   * Returns only the JIT orgs the user was newly added to (i.e. orgs the user was not already a
   * member of) so callers can decide whether to emit `Organization.Membership.Updated` for each
   * org and what `addedUserIds` to include.
   */
  const provisionOrganizations = async ({
    userId,
    ssoConnectorId,
    organizationIds,
    organizationRoles,
  }: ProvisionOrganizationsParams): Promise<readonly JitOrganization[]> => {
    const jitOrganizations = condArray(
      ssoConnectorId && (await organizations.jit.ssoConnectors.getJitOrganizations(ssoConnectorId)),
      organizationIds && (await findJitOrganizationsByIds(organizationIds, organizationRoles))
    );

    return insertJitMemberships(userId, jitOrganizations);
  };

  // TODO: If the user's email is not verified, we should not provision the user into any organization.
  /**
   * Provision the user with JIT organizations and roles based on the email domain.
   * Returns only the JIT orgs the user was newly added to.
   *
   * @param excludedOrganizationIds Organizations to skip, e.g. the ones already provisioned with
   * explicit roles that the default JIT roles must not be added to.
   */
  const provisionOrganizationsByEmailDomain = async (
    userId: string,
    email: string,
    excludedOrganizationIds: readonly string[] = []
  ): Promise<readonly JitOrganization[]> => {
    const userEmailDomain = email.split('@')[1];
    if (!userEmailDomain) {
      return [];
    }
    const jitOrganizations =
      await organizations.jit.emailDomains.getJitOrganizations(userEmailDomain);

    return insertJitMemberships(
      userId,
      jitOrganizations.filter(
        ({ organizationId }) => !excludedOrganizationIds.includes(organizationId)
      )
    );
  };

  return {
    generateUserId,
    insertUser,
    checkIdentifierCollision,
    findUsersByRoleName,
    findUserScopesForResourceIndicator,
    findUserRoles,
    addUserMfaVerification,
    verifyUserPassword,
    signOutUser,
    findUserSsoIdentities,
    provisionOrganizations,
    provisionOrganizationsByEmailDomain,
  };
};
/* eslint-enable max-lines */

import { generateStandardId } from '@logto/shared/universal';

import { type CreateScope } from '../db-entries/index.js';

/**
 * Built-in fine-grained `action:resource` scopes (`read`, `create`, `update`, `delete`) for each
 * tenant's local Logto Management API resource.
 */
export const ManagementApiScope = Object.freeze({
  ReadUsers: 'read:users',
  CreateUsers: 'create:users',
  UpdateUsers: 'update:users',
  DeleteUsers: 'delete:users',
  ReadOrganizations: 'read:organizations',
  CreateOrganizations: 'create:organizations',
  UpdateOrganizations: 'update:organizations',
  DeleteOrganizations: 'delete:organizations',
  ReadOrganizationRoles: 'read:organization_roles',
  ReadOrganizationScopes: 'read:organization_scopes',
  ReadSignInExperience: 'read:sign_in_experience',
  UpdateSignInExperience: 'update:sign_in_experience',
  ReadHooks: 'read:hooks',
  CreateHooks: 'create:hooks',
  UpdateHooks: 'update:hooks',
  DeleteHooks: 'delete:hooks',
  ReadOneTimeTokens: 'read:one_time_tokens',
  CreateOneTimeTokens: 'create:one_time_tokens',
  UpdateOneTimeTokens: 'update:one_time_tokens',
  DeleteOneTimeTokens: 'delete:one_time_tokens',
  CreateVerificationCodes: 'create:verification_codes',
  UpdateVerificationCodes: 'update:verification_codes',
  CreateSubjectTokens: 'create:subject_tokens',
} as const);

// eslint-disable-next-line @typescript-eslint/no-redeclare -- companion const object and union type
export type ManagementApiScope = (typeof ManagementApiScope)[keyof typeof ManagementApiScope];

export type ManagementApiScopeDefinition = Readonly<{
  name: ManagementApiScope;
  description: string;
}>;

export const managementApiScopeDescriptions: Readonly<Record<ManagementApiScope, string>> =
  Object.freeze({
    [ManagementApiScope.ReadUsers]:
      'Read users, user profiles, identities, sessions, grants, and related read-only user metadata.',
    [ManagementApiScope.CreateUsers]:
      'Create users with an optional password or imported password hash and assign the default user roles. Creating a user with a verified email can enable impersonation.',
    [ManagementApiScope.UpdateUsers]:
      'Update user profiles, sign-in identifiers, passwords, custom data, and suspension status, and revoke sessions, grants, or trusted devices. Changing identifiers or passwords can enable account takeover. Custom JWT scripts can include custom data in token claims. This scope also permits password verification without Management API rate limiting or Sentinel lockout.',
    [ManagementApiScope.DeleteUsers]: 'Delete users.',
    [ManagementApiScope.ReadOrganizations]:
      "Read organizations, their members' user profiles (including contact details, custom data, and social identities), applications, member and application role assignments, just-in-time provisioning settings, and organization invitations.",
    [ManagementApiScope.CreateOrganizations]: 'Create organizations.',
    [ManagementApiScope.UpdateOrganizations]:
      'Update organization settings and add, replace, or remove organization members. Turning off isMfaRequired, turning on isTrustedDeviceAllowed, or removing a member from an organization that requires MFA can weaken MFA for those members. Changing organization membership can also grant or revoke sign-in access to applications restricted by organization membership.',
    [ManagementApiScope.DeleteOrganizations]: 'Delete organizations.',
    [ManagementApiScope.ReadOrganizationRoles]:
      'Read organization roles and their assigned organization and API resource scopes.',
    [ManagementApiScope.ReadOrganizationScopes]: 'Read organization scopes.',
    [ManagementApiScope.ReadSignInExperience]:
      'Read default sign-in experience, account center settings, custom phrases, custom profile fields, username case-sensitivity conflicts, and check passwords against the tenant password policy.',
    [ManagementApiScope.UpdateSignInExperience]:
      'Update sign-in experience, account center settings, custom phrases, and custom profile fields. This scope can weaken authentication security policies such as MFA, Sentinel lockout, CAPTCHA, password policy, automatic social account linking, Account Center personal access token creation, maximum authentication age, and WebAuthn related origins.',
    [ManagementApiScope.ReadHooks]: 'Read webhooks and recent webhook delivery logs.',
    [ManagementApiScope.CreateHooks]: 'Create webhooks.',
    [ManagementApiScope.UpdateHooks]:
      'Update webhooks, rotate signing keys, and trigger webhook tests or redeliveries. Testing a webhook sends an HTTP POST to a caller-supplied URL and echoes non-2xx response bodies, which can expose internal responses when SSRF protection is disabled or relaxed.',
    [ManagementApiScope.DeleteHooks]: 'Delete webhooks.',
    [ManagementApiScope.ReadOneTimeTokens]:
      'Read one-time token metadata without exposing raw token values.',
    [ManagementApiScope.CreateOneTimeTokens]:
      'Create one-time tokens for magic-link sign-in or verification for any email address. A magic link signs in as the existing user with that email, which enables impersonation, or registers a new account even when sign-up is disabled, which applies email-domain just-in-time organization provisioning. Explicit just-in-time organizations or roles in the token context require the all scope.',
    [ManagementApiScope.UpdateOneTimeTokens]:
      'Verify and consume one-time tokens or update their status.',
    [ManagementApiScope.DeleteOneTimeTokens]: 'Delete one-time tokens.',
    [ManagementApiScope.CreateVerificationCodes]: 'Request and send generic verification codes.',
    [ManagementApiScope.UpdateVerificationCodes]: 'Verify and consume generic verification codes.',
    [ManagementApiScope.CreateSubjectTokens]:
      'Create subject tokens to impersonate users without granting other management permissions. Custom JWT scripts can read the arbitrary token context as subjectTokenContext.',
  });

const scopeValues: readonly ManagementApiScope[] =
  Object.values<ManagementApiScope>(ManagementApiScope);

/** Ordered immutable catalog of all built-in Management API scopes. */
export const managementApiScopeCatalog: readonly ManagementApiScopeDefinition[] = Object.freeze(
  scopeValues.map((name) =>
    Object.freeze({
      name,
      description: managementApiScopeDescriptions[name],
    })
  )
);

/** All read-only (`read:*`) Management API scopes. */
export const readonlyManagementApiScopes: readonly ManagementApiScope[] = Object.freeze(
  scopeValues.filter((name) => String(name).startsWith('read:'))
);

/**
 * Materialize the built-in Management API scope catalog as `CreateScope` rows for a tenant's
 * canonical local Management API resource.
 */
export const materializeManagementApiScopes = (
  tenantId: string,
  resourceId: string
): CreateScope[] =>
  managementApiScopeCatalog.map(({ name, description }) => ({
    tenantId,
    id: generateStandardId(),
    name,
    description,
    resourceId,
  }));

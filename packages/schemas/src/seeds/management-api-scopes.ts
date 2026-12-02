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
      'Create users with an optional password or imported password hash and assign the default user roles. Creating a user with a verified email can enable impersonation and trigger organization membership on sign-in when email-domain just-in-time provisioning is configured.',
    [ManagementApiScope.UpdateUsers]:
      'Update user profiles, sign-in identifiers, passwords, custom data, and suspension status, and revoke sessions, grants, or trusted devices. Changing identifiers or passwords can enable account takeover. Custom JWT scripts can include custom data in token claims. This scope also permits password verification without Management API rate limiting or Sentinel lockout.',
    [ManagementApiScope.DeleteUsers]: 'Delete users.',
    [ManagementApiScope.ReadOrganizations]:
      'Read organizations, organization members, applications, just-in-time provisioning settings, and organization invitations.',
    [ManagementApiScope.CreateOrganizations]: 'Create organizations.',
    [ManagementApiScope.UpdateOrganizations]:
      'Update organization settings, including MFA requirements (isMfaRequired), and manage organization user memberships.',
    [ManagementApiScope.DeleteOrganizations]: 'Delete organizations.',
    [ManagementApiScope.ReadOrganizationRoles]:
      'Read organization roles and their assigned organization and API resource scopes.',
    [ManagementApiScope.ReadOrganizationScopes]: 'Read organization scopes.',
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

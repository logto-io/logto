import type { AlterationScript } from '../lib/types/alteration.js';

import { withoutStatementTimeout } from './utils/1792569975-statement-timeout.js';
import {
  type ManagementApiScopeCatalogEntry,
  removeManagementApiScopes,
  syncManagementApiScopes,
  verifyManagementApiScopes,
} from './utils/1796777607-sync-management-api-scopes.js';

/**
 * Immutable Phase 1 snapshot of the 30 built-in Management API scopes.
 * Mirrors `packages/schemas/src/seeds/management-api-scopes.ts` at the time this alteration was created.
 */
const phase1ManagementApiScopeCatalog: readonly ManagementApiScopeCatalogEntry[] = Object.freeze([
  {
    name: 'read:users',
    description:
      'Read users, user profiles, identities, sessions, grants, and related read-only user metadata.',
  },
  {
    name: 'create:users',
    description:
      'Create users with an optional password or imported password hash and assign the default user roles. Creating a user with a verified email can enable impersonation.',
  },
  {
    name: 'update:users',
    description:
      'Update user profiles, sign-in identifiers, passwords, custom data, and suspension status, and revoke sessions, grants, or trusted devices. Changing identifiers or passwords can enable account takeover. Custom JWT scripts can include custom data in token claims. This scope also permits password verification without Management API rate limiting or Sentinel lockout.',
  },
  {
    name: 'delete:users',
    description: 'Delete users.',
  },
  {
    name: 'read:organizations',
    description:
      "Read organizations, their members' user profiles (including contact details, custom data, and social identities), applications, member and application role assignments, just-in-time provisioning settings, and organization invitations.",
  },
  {
    name: 'create:organizations',
    description: 'Create organizations.',
  },
  {
    name: 'update:organizations',
    description:
      'Update organization settings and add, replace, or remove organization members. Turning off isMfaRequired, turning on isTrustedDeviceAllowed, or removing a member from an organization that requires MFA can weaken MFA for those members. Changing organization membership can also grant or revoke sign-in access to applications restricted by organization membership.',
  },
  {
    name: 'delete:organizations',
    description: 'Delete organizations.',
  },
  {
    name: 'read:organization_roles',
    description: 'Read organization roles and their assigned organization and API resource scopes.',
  },
  {
    name: 'read:organization_scopes',
    description: 'Read organization scopes.',
  },
  {
    name: 'read:sign_in_experience',
    description:
      'Read default sign-in experience, account center settings, custom phrases, custom profile fields, username case-sensitivity conflicts, and check passwords against the tenant password policy.',
  },
  {
    name: 'update:sign_in_experience',
    description:
      'Update sign-in experience, account center settings, custom phrases, and custom profile fields. This scope can weaken authentication security policies such as MFA, Sentinel lockout, CAPTCHA, password policy, automatic social account linking, Account Center personal access token creation, maximum authentication age, and WebAuthn related origins.',
  },
  {
    name: 'read:hooks',
    description: 'Read webhooks and recent webhook delivery logs.',
  },
  {
    name: 'create:hooks',
    description: 'Create webhooks.',
  },
  {
    name: 'update:hooks',
    description:
      'Update webhooks, rotate signing keys, and trigger webhook tests or redeliveries. Testing a webhook sends an HTTP POST to a caller-supplied URL and echoes non-2xx response bodies, which can expose internal responses when SSRF protection is disabled or relaxed.',
  },
  {
    name: 'delete:hooks',
    description: 'Delete webhooks.',
  },
  {
    name: 'read:one_time_tokens',
    description: 'Read one-time token metadata without exposing raw token values.',
  },
  {
    name: 'create:one_time_tokens',
    description:
      'Create one-time tokens for magic-link sign-in or verification for any email address. A magic link signs in as the existing user with that email, which enables impersonation, or registers a new account even when sign-up is disabled, which applies email-domain just-in-time organization provisioning. Explicit just-in-time organizations or roles in the token context require the all scope.',
  },
  {
    name: 'update:one_time_tokens',
    description: 'Verify and consume one-time tokens or update their status.',
  },
  {
    name: 'delete:one_time_tokens',
    description: 'Delete one-time tokens.',
  },
  {
    name: 'create:verification_codes',
    description: 'Request and send generic verification codes.',
  },
  {
    name: 'update:verification_codes',
    description: 'Verify and consume generic verification codes.',
  },
  {
    name: 'create:subject_tokens',
    description:
      'Create subject tokens to impersonate users without granting other management permissions. Custom JWT scripts can read the arbitrary token context as subjectTokenContext.',
  },
  {
    name: 'read:applications',
    description:
      'Read applications, SAML applications, application secrets metadata, roles, organizations, access control, sign-in experience, custom domains, and user consent scopes without exposing raw secrets.',
  },
  {
    name: 'read:roles',
    description: 'Read roles and their assigned users, applications, and scopes.',
  },
  {
    name: 'read:api_resources',
    description: 'Read API resources and their scopes.',
  },
  {
    name: 'read:connectors',
    description:
      'Read social, email, SMS, and enterprise SSO connectors, factories, providers, IdP-initiated auth configs, and public signing certificates without exposing connector secrets.',
  },
  {
    name: 'read:tenant_settings',
    description:
      'Read tenant settings, custom domains, email templates, CAPTCHA provider metadata, OIDC key metadata and session settings, Actions and JWT customizer scripts (with environment variable values masked; do not hardcode secrets in scripts), license metadata, and user-assets service status.',
  },
  {
    name: 'read:logs',
    description:
      'Read audit logs with sensitive payloads sanitized. Note: GET /api/logs excludes webhook delivery logs (TriggerHook.*), but GET /api/logs/{id} is unfiltered by prefix, so callers who know a webhook deliveryId can read that delivery event payload and receiver response body (excluding webhook config headers and signing keys).',
  },
  {
    name: 'read:dashboard',
    description: 'Read tenant-wide dashboard user statistics (total, new, and active user counts).',
  },
]);

/**
 * Backfill the 30 built-in fine-grained Management API scopes onto every non-admin tenant's
 * canonical local Management API resource.
 */
const alteration: AlterationScript = {
  beforeUp: async (pool) => {
    await withoutStatementTimeout(pool, async (connection) => {
      await syncManagementApiScopes(connection, phase1ManagementApiScopeCatalog);
    });
  },
  up: async (connection) => {
    await verifyManagementApiScopes(connection, phase1ManagementApiScopeCatalog);
  },
  beforeDown: async (pool) => {
    await withoutStatementTimeout(pool, async (connection) => {
      await removeManagementApiScopes(connection, phase1ManagementApiScopeCatalog);
    });
  },
  down: async () => {
    /** Batches commit one by one in `beforeDown`, so removal cannot run inside this transaction. */
  },
};

export default alteration;

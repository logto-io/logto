import { z } from 'zod';

import {
  Applications,
  Users,
  Organizations,
  Resources,
  Scopes,
  ApplicationSignInExperiences,
} from '../db-entries/index.js';
import { consentedResourceScopesGuard } from '../foundations/index.js';

/** Scopes shown in each section of the consent page, grouped by resource indicator. */
export const approvedScopesGuard = z.object({
  /** User-level API permissions only. OIDC scopes are handled separately. */
  user: consentedResourceScopesGuard,
  organization: consentedResourceScopesGuard,
});

export type ApprovedScopes = z.infer<typeof approvedScopesGuard>;

/**
 * Define the public user info that can be exposed to the public. e.g. on the user consent page.
 */
export const publicUserInfoGuard = Users.guard.pick({
  id: true,
  name: true,
  avatar: true,
  username: true,
  primaryEmail: true,
  primaryPhone: true,
});
export type PublicUserInfo = z.infer<typeof publicUserInfoGuard>;

/**
 * Define the public application info that can be exposed to the public. e.g. on the user consent page.
 *
 * The overrides lift the applications-table column length bounds for CIMD clients: `id` carries
 * the identifier URL (up to 2048 characters), and `name` the remote document's `client_name`,
 * which is unbounded and empty when the document omits it.
 */
export const publicApplicationGuard = Applications.guard
  .pick({
    id: true,
    name: true,
  })
  .extend({
    id: z.string(),
    name: z.string(),
  });
export type PublicApplication = z.infer<typeof publicApplicationGuard>;
export const applicationSignInExperienceGuard = ApplicationSignInExperiences.guard.pick({
  branding: true,
  displayName: true,
  privacyPolicyUrl: true,
  termsOfUseUrl: true,
});

export const missingResourceScopesGuard = z.object({
  // The original resource id has a maximum length of 21 restriction. We need to make it compatible with the logto reserved organization name.
  // use string here, as we do not care about the resource id length here.
  resource: Resources.guard.pick({ name: true, indicator: true }).extend({ id: z.string() }),
  scopes: Scopes.guard.pick({ id: true, name: true, description: true }).array(),
});

/**
 * Define the missing resource scopes for the consent page.
 */
export type MissingResourceScopes = z.infer<typeof missingResourceScopesGuard>;

/**
 * Define the public organization info that can be exposed to the public. e.g. on the user consent page.
 */
export const publicOrganizationGuard = Organizations.guard
  .pick({
    id: true,
    name: true,
  })
  .extend({
    /**
     * Whether the user has consented to this application's access to the organization,
     * regardless of which individual scopes they have approved.
     */
    isOrganizationConsented: z.boolean().optional(),
    missingResourceScopes: missingResourceScopesGuard.array().optional(),
    /** Requested, app-enabled scopes previously approved for this organization across devices. */
    consentedResourceScopes: missingResourceScopesGuard.array().optional(),
  });

export type PublicOrganization = z.infer<typeof publicOrganizationGuard>;

/** Consent screen payload returned by `GET /api/interaction/consent`. */
export const consentInfoResponseGuard = z.object({
  application: publicApplicationGuard.merge(applicationSignInExperienceGuard.partial()),
  user: publicUserInfoGuard,
  /** Set for incremental organization consent. Echo on submit even when there are no organizations. */
  organizationConsent: z.literal(true).optional(),
  /** Pinned target organization ID in Bound Mode (`organization_id` param). */
  organizationId: z.string().optional(),
  organizations: publicOrganizationGuard.array().optional(),
  missingOIDCScope: z.string().array().optional(),
  missingResourceScopes: missingResourceScopesGuard.array().optional(),
  /** Requested, app-enabled user-level API scopes previously approved across devices. */
  consentedResourceScopes: missingResourceScopesGuard.array().optional(),
  // Device flow consent does not require a redirect_uri.
  redirectUri: z.string().optional(),
});

export type ConsentInfoResponse = z.infer<typeof consentInfoResponseGuard>;

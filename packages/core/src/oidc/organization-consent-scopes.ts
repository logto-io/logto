import { ReservedResource } from '@logto/core-kit';
import {
  type ApplicationUserConsentOrganization,
  type ConsentedResourceScopes,
  type MissingResourceScopes,
  type OrganizationScope,
  type PublicOrganization,
  type Resource,
  type Scope,
} from '@logto/schemas';
import { splitScope } from '@logto/shared';
import { deduplicate, type Nullable } from '@silverhand/essentials';

import RequestError from '#src/errors/RequestError/index.js';
import { type ApplicationUserConsentOrganizationScopes } from '#src/queries/application-user-consent-organizations.js';
import type Libraries from '#src/tenants/Libraries.js';
import type Queries from '#src/tenants/Queries.js';
import assertThat from '#src/utils/assert-that.js';

/** Organization-level scopes and API resource scopes enabled for user consent on an application. */
export type EnabledOrganizationConsentConfig = {
  organizationScopes: readonly OrganizationScope[];
  organizationResourceScopes: ReadonlyArray<{
    resource: Resource;
    scopes: readonly Scope[];
  }>;
};

/** One organization's consent state for the current request. */
type OrganizationConsentScopes = Required<
  Pick<
    PublicOrganization,
    'isOrganizationConsented' | 'missingResourceScopes' | 'consentedResourceScopes'
  >
>;

/** Assert that `userId` belongs to `organizationId`, or throw `403 organization.require_membership`. */
export const assertOrganizationMembership = async (
  queries: Queries,
  organizationId: string,
  userId: string
) => {
  const isMember = await queries.organizations.relations.users.exists({
    organizationId,
    userId,
  });

  assertThat(isMember, new RequestError({ code: 'organization.require_membership', status: 403 }));
};

/** Split and deduplicate a whitespace-separated OAuth `scope` parameter string. */
export const parseRequestedScopes = (scope?: unknown): string[] =>
  typeof scope === 'string' ? deduplicate(splitScope(scope, /\s+/)) : [];

/**
 * Collect all resource indicators requested by the current authorization interaction.
 *
 * `oidc-provider`'s `checkResource` middleware already materializes `defaultResource` into
 * `interactionDetails.params.resource` before persisting the interaction.
 */
export const getRequestedResourceIndicators = (resource?: unknown): ReadonlySet<string> => {
  if (typeof resource === 'string') {
    return resource.length > 0 ? new Set([resource]) : new Set();
  }

  if (Array.isArray(resource)) {
    return new Set(
      resource.filter((item): item is string => typeof item === 'string' && item.length > 0)
    );
  }

  return new Set();
};

/** Fetch the organization scopes and organization API resource scopes enabled on an application. */
export const getEnabledOrganizationConsentConfig = async (
  libraries: Pick<Libraries, 'applications'>,
  applicationId: string
): Promise<EnabledOrganizationConsentConfig> => {
  const [organizationScopes, organizationResourceScopes] = await Promise.all([
    libraries.applications.getApplicationUserConsentOrganizationScopes(applicationId),
    libraries.applications.getApplicationUserConsentOrganizationResourceScopes(applicationId),
  ]);

  return {
    organizationScopes,
    organizationResourceScopes,
  };
};

const filterOrganizationConsentConfig = (
  config: EnabledOrganizationConsentConfig,
  includeScope: (resourceIndicator: string, scopeName: string) => boolean
) => ({
  organizationScopes: config.organizationScopes.filter(({ name }) =>
    includeScope(ReservedResource.Organization, name)
  ),
  organizationResourceScopes: config.organizationResourceScopes.flatMap(({ resource, scopes }) => {
    const matchedScopes = scopes.filter(({ name }) => includeScope(resource.indicator, name));
    return matchedScopes.length > 0 ? [{ resource, scopes: matchedScopes }] : [];
  }),
});

/**
 * Keep enabled organization scopes requested by the app. On submit, also filter by the
 * selected organization's approved scopes when provided.
 */
export const getValidRequestedOrganizationScopes = ({
  enabledConfig,
  requestedScopes,
  requestedResourceIndicators,
  approvedScopes,
}: {
  enabledConfig: EnabledOrganizationConsentConfig;
  requestedScopes: readonly string[];
  requestedResourceIndicators: ReadonlySet<string>;
  approvedScopes?: ConsentedResourceScopes;
}): EnabledOrganizationConsentConfig => {
  const requestedScopeSet = new Set(requestedScopes);

  return filterOrganizationConsentConfig(
    enabledConfig,
    (indicator, scopeName) =>
      requestedResourceIndicators.has(indicator) &&
      requestedScopeSet.has(scopeName) &&
      (!approvedScopes || Boolean(approvedScopes[indicator]?.includes(scopeName)))
  );
};

/** The user section never lists the reserved organization resource, even if the prompt does. */
export const getApprovedUserResourceScopes = (
  validScopes: readonly MissingResourceScopes[],
  approvedScopes?: ConsentedResourceScopes
) => {
  if (!approvedScopes) {
    return validScopes;
  }

  return validScopes.flatMap(({ resource, scopes }) => {
    if (resource.indicator === ReservedResource.Organization) {
      return [];
    }

    const approved = scopes.filter(({ name }) =>
      approvedScopes[resource.indicator]?.includes(name)
    );
    return approved.length > 0 ? [{ resource, scopes: approved }] : [];
  });
};

/** The reserved organization resource belongs in `organization_scopes`, never in `resource_scopes`. */
export const toConsentedResourceScopes = (
  resources: ReadonlyArray<{
    resource: { indicator: string };
    scopes: ReadonlyArray<{ name: string }>;
  }>
): ConsentedResourceScopes =>
  Object.fromEntries(
    resources
      .filter(({ resource }) => resource.indicator !== ReservedResource.Organization)
      .map(
        ({ resource, scopes }) =>
          [resource.indicator, deduplicate(scopes.map(({ name }) => name))] as const
      )
      .filter(([, scopes]) => scopes.length > 0)
  );

/** Convert an organization consent scope configuration into the persisted JSONB column payload. */
export const toConsentedOrganizationScopePayload = (
  config: EnabledOrganizationConsentConfig
): ApplicationUserConsentOrganizationScopes => ({
  organizationScopes: deduplicate(config.organizationScopes.map(({ name }) => name)),
  resourceScopes: toConsentedResourceScopes(config.organizationResourceScopes),
});

const toMissingResourceScopesList = ({
  organizationScopes,
  organizationResourceScopes,
}: ReturnType<typeof filterOrganizationConsentConfig>): MissingResourceScopes[] => [
  ...(organizationScopes.length > 0
    ? [
        {
          resource: {
            id: ReservedResource.Organization,
            name: ReservedResource.Organization,
            indicator: ReservedResource.Organization,
          },
          scopes: organizationScopes,
        },
      ]
    : []),
  ...organizationResourceScopes,
];

const getEffectivePersistedScopes = (
  consentRow: Nullable<ApplicationUserConsentOrganization>,
  enabledConfig: EnabledOrganizationConsentConfig
): {
  organizationScopes: ReadonlySet<string>;
  resourceScopes: Record<string, ReadonlySet<string>>;
} => {
  if (!consentRow) {
    return { organizationScopes: new Set(), resourceScopes: {} };
  }

  // Temporary fallback: a legacy row with NULL scope columns (not yet backfilled) stands for every
  // app-enabled scope.
  if (consentRow.organizationScopes === null && consentRow.resourceScopes === null) {
    return {
      organizationScopes: new Set(enabledConfig.organizationScopes.map(({ name }) => name)),
      resourceScopes: Object.fromEntries(
        enabledConfig.organizationResourceScopes.map(({ resource, scopes }) => [
          resource.indicator,
          new Set(scopes.map(({ name }) => name)),
        ])
      ),
    };
  }

  return {
    organizationScopes: new Set(consentRow.organizationScopes ?? []),
    resourceScopes: Object.fromEntries(
      Object.entries(consentRow.resourceScopes ?? {}).map(([indicator, scopes]) => [
        indicator,
        new Set(scopes),
      ])
    ),
  };
};

/**
 * Report prior organization access consent separately from newly requested vs previously consented
 * permissions, computed from app-enabled config and the stored consent row (no live-role queries).
 *
 * Requested scopes the session Grant still rejects from a pre-launch consent
 * (`legacyRejectedResourceScopes`) count as missing even when the row approved them, since the
 * Grant withholds them from tokens until the user confirms them again.
 */
export const computeOrganizationConsentScopes = ({
  enabledConfig,
  requestedOrgConfig,
  consentRow,
  legacyRejectedResourceScopes = {},
}: {
  enabledConfig: EnabledOrganizationConsentConfig;
  requestedOrgConfig: EnabledOrganizationConsentConfig;
  consentRow: Nullable<ApplicationUserConsentOrganization>;
  legacyRejectedResourceScopes?: Readonly<Record<string, readonly string[]>>;
}): OrganizationConsentScopes => {
  const persisted = getEffectivePersistedScopes(consentRow, enabledConfig);
  const isPersistedScope = (indicator: string, scopeName: string) =>
    !legacyRejectedResourceScopes[indicator]?.includes(scopeName) &&
    (indicator === ReservedResource.Organization
      ? persisted.organizationScopes.has(scopeName)
      : Boolean(persisted.resourceScopes[indicator]?.has(scopeName)));

  const missingResourceScopes = toMissingResourceScopesList(
    filterOrganizationConsentConfig(
      requestedOrgConfig,
      (indicator, scopeName) => !isPersistedScope(indicator, scopeName)
    )
  );

  return {
    isOrganizationConsented: Boolean(consentRow),
    missingResourceScopes,
    consentedResourceScopes: toMissingResourceScopesList(
      filterOrganizationConsentConfig(enabledConfig, isPersistedScope)
    ),
  };
};

/** Merge user-level API scopes and valid organization scopes for the session `Grant`. */
export const buildIncrementalConsentResourceScopesToGrant = ({
  userResourceScopes,
  requestedOrgScopes,
}: {
  userResourceScopes: readonly MissingResourceScopes[];
  requestedOrgScopes: ApplicationUserConsentOrganizationScopes;
}): Record<string, string[]> => {
  const entries: Array<readonly [string, readonly string[]]> = [
    ...userResourceScopes.map(
      ({ resource, scopes }) => [resource.indicator, scopes.map(({ name }) => name)] as const
    ),
    ...(requestedOrgScopes.organizationScopes.length > 0
      ? [[ReservedResource.Organization, requestedOrgScopes.organizationScopes] as const]
      : []),
    ...Object.entries(requestedOrgScopes.resourceScopes),
  ];

  const merged = new Map<string, string[]>();

  for (const [indicator, scopes] of entries) {
    if (scopes.length === 0) {
      continue;
    }

    const existing = merged.get(indicator) ?? [];
    merged.set(indicator, deduplicate([...existing, ...scopes]));
  }

  return Object.fromEntries(merged.entries());
};

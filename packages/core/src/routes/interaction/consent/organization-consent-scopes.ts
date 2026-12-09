import { ReservedResource } from '@logto/core-kit';
import {
  type ApplicationUserConsentOrganization,
  type MissingResourceScopes,
  type OrganizationConsentScopesResponse,
  type OrganizationScope,
  type Resource,
  type Scope,
} from '@logto/schemas';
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
  typeof scope === 'string' ? deduplicate(scope.split(/\s+/).filter(Boolean)) : [];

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

/** Filter enabled organization consent configuration down to scopes requested by the interaction. */
export const getValidRequestedOrganizationScopes = ({
  enabledConfig,
  requestedScopes,
  requestedResourceIndicators,
}: {
  enabledConfig: EnabledOrganizationConsentConfig;
  requestedScopes: readonly string[];
  requestedResourceIndicators: ReadonlySet<string>;
}): EnabledOrganizationConsentConfig => {
  const requestedScopeSet = new Set(requestedScopes);

  return filterOrganizationConsentConfig(
    enabledConfig,
    (indicator, scopeName) =>
      requestedResourceIndicators.has(indicator) && requestedScopeSet.has(scopeName)
  );
};

/** Convert an organization consent scope configuration into the persisted JSONB column payload. */
export const toConsentedOrganizationScopePayload = (
  config: EnabledOrganizationConsentConfig
): ApplicationUserConsentOrganizationScopes => ({
  organizationScopes: deduplicate(config.organizationScopes.map(({ name }) => name)),
  resourceScopes: Object.fromEntries(
    config.organizationResourceScopes
      .map(
        ({ resource, scopes }) =>
          [resource.indicator, deduplicate(scopes.map(({ name }) => name))] as const
      )
      .filter(([, scopes]) => scopes.length > 0)
  ),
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

  // DEV: Incremental organization consent — temporary fallback for pre-backfill legacy NULL rows.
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
 * Compute an organization's connection status and split between newly requested and previously
 * consented permissions from app-enabled config and the stored consent row (no live-role queries).
 */
export const computeOrganizationConsentScopes = ({
  enabledConfig,
  requestedOrgConfig,
  consentRow,
}: {
  enabledConfig: EnabledOrganizationConsentConfig;
  requestedOrgConfig: EnabledOrganizationConsentConfig;
  consentRow: Nullable<ApplicationUserConsentOrganization>;
}): OrganizationConsentScopesResponse => {
  const persisted = getEffectivePersistedScopes(consentRow, enabledConfig);
  const isPersistedScope = (indicator: string, scopeName: string) =>
    indicator === ReservedResource.Organization
      ? persisted.organizationScopes.has(scopeName)
      : Boolean(persisted.resourceScopes[indicator]?.has(scopeName));

  return {
    isConnected: Boolean(consentRow),
    missingResourceScopes: toMissingResourceScopesList(
      filterOrganizationConsentConfig(
        requestedOrgConfig,
        (indicator, scopeName) => !isPersistedScope(indicator, scopeName)
      )
    ),
    consentedResourceScopes: toMissingResourceScopesList(
      filterOrganizationConsentConfig(enabledConfig, isPersistedScope)
    ),
  };
};

/** Resolve one organization's consent scopes from app config and stored consent without live-role queries. */
export const resolveOrganizationConsentScopes = async ({
  queries,
  libraries,
  applicationId,
  userId,
  organizationId,
  requestedScopes,
  requestedResourceIndicators,
}: {
  queries: Queries;
  libraries: Libraries;
  applicationId: string;
  userId: string;
  organizationId: string;
  requestedScopes: readonly string[];
  requestedResourceIndicators: ReadonlySet<string>;
}): Promise<OrganizationConsentScopesResponse> => {
  const [enabledConfig, consentRow] = await Promise.all([
    getEnabledOrganizationConsentConfig(libraries, applicationId),
    queries.applications.userConsentOrganizations.findConsent(
      applicationId,
      userId,
      organizationId
    ),
  ]);

  return computeOrganizationConsentScopes({
    enabledConfig,
    requestedOrgConfig: getValidRequestedOrganizationScopes({
      enabledConfig,
      requestedScopes,
      requestedResourceIndicators,
    }),
    consentRow,
  });
};

/** Merge personal missing resource scopes with this request's valid organization scopes for the session `Grant`. */
export const buildIncrementalConsentResourceScopesToGrant = ({
  personalMissingResourceScopes,
  requestedOrgScopes,
}: {
  personalMissingResourceScopes: readonly MissingResourceScopes[];
  requestedOrgScopes: ApplicationUserConsentOrganizationScopes;
}): Record<string, string[]> => {
  const entries: Array<readonly [string, readonly string[]]> = [
    ...personalMissingResourceScopes.map(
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

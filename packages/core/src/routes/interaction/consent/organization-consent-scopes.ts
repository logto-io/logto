import { ReservedResource } from '@logto/core-kit';
import {
  missingResourceScopesGuard,
  type ApplicationUserConsentOrganization,
  type MissingResourceScopes,
  type OrganizationConsentScopesResponse,
  type OrganizationScope,
  type Resource,
  type Scope,
} from '@logto/schemas';
import { deduplicate, type Nullable } from '@silverhand/essentials';

import RequestError from '#src/errors/RequestError/index.js';
import type Libraries from '#src/tenants/Libraries.js';
import type Queries from '#src/tenants/Queries.js';
import assertThat from '#src/utils/assert-that.js';

export type EnabledOrganizationConsentConfig = {
  organizationScopes: readonly OrganizationScope[];
  organizationResourceScopes: ReadonlyArray<{
    resource: Resource;
    scopes: readonly Scope[];
  }>;
};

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

export const parseRequestedScopes = (scope?: unknown): string[] =>
  typeof scope === 'string' ? deduplicate(scope.split(/\s+/).filter(Boolean)) : [];

export const parseRequestedResources = (resource?: unknown): string[] => {
  if (typeof resource === 'string') {
    return resource.length > 0 ? [resource] : [];
  }

  if (Array.isArray(resource)) {
    return deduplicate(
      resource.filter((item): item is string => typeof item === 'string' && item.length > 0)
    );
  }

  return [];
};

export const parseBoundOrganizationId = (organizationId?: unknown): string | undefined =>
  typeof organizationId === 'string' && organizationId.length > 0 ? organizationId : undefined;

export const getRequestedResourceIndicators = (
  resource: unknown,
  allMissingResourceScopes: Record<string, string[]>
): ReadonlySet<string> =>
  new Set([...parseRequestedResources(resource), ...Object.keys(allMissingResourceScopes)]);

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

  const organizationScopes = requestedResourceIndicators.has(ReservedResource.Organization)
    ? enabledConfig.organizationScopes.filter(({ name }) => requestedScopeSet.has(name))
    : [];

  const organizationResourceScopes = enabledConfig.organizationResourceScopes.flatMap(
    ({ resource, scopes }) => {
      if (!requestedResourceIndicators.has(resource.indicator)) {
        return [];
      }

      const matchedScopes = scopes.filter(({ name }) => requestedScopeSet.has(name));

      return matchedScopes.length > 0 ? [{ resource, scopes: matchedScopes }] : [];
    }
  );

  return {
    organizationScopes,
    organizationResourceScopes,
  };
};

const toMissingResourceScopesList = (
  config: EnabledOrganizationConsentConfig
): MissingResourceScopes[] => {
  const organizationEntry =
    config.organizationScopes.length > 0
      ? [
          missingResourceScopesGuard.parse({
            resource: {
              id: ReservedResource.Organization,
              name: ReservedResource.Organization,
              indicator: ReservedResource.Organization,
            },
            scopes: config.organizationScopes,
          }),
        ]
      : [];

  const resourceEntries = config.organizationResourceScopes
    .filter(({ scopes }) => scopes.length > 0)
    .map(({ resource, scopes }) => missingResourceScopesGuard.parse({ resource, scopes }));

  return [...organizationEntry, ...resourceEntries];
};

const getEffectivePersistedScopes = (
  consentRow: Nullable<ApplicationUserConsentOrganization>,
  enabledConfig: EnabledOrganizationConsentConfig
): {
  organizationScopes: ReadonlySet<string>;
  resourceScopes: Record<string, ReadonlySet<string>>;
} => {
  if (!consentRow) {
    return {
      organizationScopes: new Set(),
      resourceScopes: {},
    };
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

export const computeOrganizationConsentScopes = ({
  enabledConfig,
  requestedOrgConfig,
  consentRow,
}: {
  enabledConfig: EnabledOrganizationConsentConfig;
  requestedOrgConfig: EnabledOrganizationConsentConfig;
  consentRow: Nullable<ApplicationUserConsentOrganization>;
}): OrganizationConsentScopesResponse => {
  const isConnected = Boolean(consentRow);
  const persisted = getEffectivePersistedScopes(consentRow, enabledConfig);

  const consentedConfig: EnabledOrganizationConsentConfig = {
    organizationScopes: enabledConfig.organizationScopes.filter(({ name }) =>
      persisted.organizationScopes.has(name)
    ),
    organizationResourceScopes: enabledConfig.organizationResourceScopes.flatMap(
      ({ resource, scopes }) => {
        const persistedScopes = persisted.resourceScopes[resource.indicator];

        if (!persistedScopes) {
          return [];
        }

        const matched = scopes.filter(({ name }) => persistedScopes.has(name));

        return matched.length > 0 ? [{ resource, scopes: matched }] : [];
      }
    ),
  };

  const missingConfig: EnabledOrganizationConsentConfig = {
    organizationScopes: requestedOrgConfig.organizationScopes.filter(
      ({ name }) => !persisted.organizationScopes.has(name)
    ),
    organizationResourceScopes: requestedOrgConfig.organizationResourceScopes.flatMap(
      ({ resource, scopes }) => {
        const persistedScopes = persisted.resourceScopes[resource.indicator];
        const missing = scopes.filter(({ name }) => !persistedScopes?.has(name));

        return missing.length > 0 ? [{ resource, scopes: missing }] : [];
      }
    ),
  };

  return {
    isConnected,
    missingResourceScopes: toMissingResourceScopesList(missingConfig),
    consentedResourceScopes: toMissingResourceScopesList(consentedConfig),
  };
};

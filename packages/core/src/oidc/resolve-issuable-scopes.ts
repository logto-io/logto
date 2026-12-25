import { ReservedResource } from '@logto/core-kit';
import { splitScope } from '@logto/shared';
import { type Provider } from 'oidc-provider';

import { EnvSet } from '#src/env-set/index.js';
import type Libraries from '#src/tenants/Libraries.js';
import type Queries from '#src/tenants/Queries.js';

import { shouldTreatAsCimdClient } from './cimd/index.js';
import { filterResourceScopesForTheCimdClient } from './cimd/resource-scopes.js';
import { filterResourceScopesForTheThirdPartyApplication } from './resource.js';

type Grant = InstanceType<Provider['Grant']>;

type ScopeFilterOptions = {
  includeOrganizationResourceScopes?: boolean;
  includeResourceScopes?: boolean;
};

type FilterIssuableScopesOptions = {
  envSet: EnvSet;
  queries: Queries;
  libraries: Pick<Libraries, 'applications'>;
  clientId: string;
  userId: string;
  organizationId?: string;
  grantIssuedAt?: number;
  filterIndicator: string;
  roleScopes: ReadonlyArray<{ id: string; name: string }>;
  filterOptions?: ScopeFilterOptions;
};

type ResolveIssuableResourceScopesOptions = {
  envSet: EnvSet;
  queries: Queries;
  libraries: Pick<Libraries, 'applications' | 'users'>;
  clientId: string;
  userId: string | undefined;
  indicator: string;
  organizationId?: string;
  grantIssuedAt?: number;
};

type ResolveIssuableOrganizationScopesOptions = {
  envSet: EnvSet;
  queries: Queries;
  libraries: Pick<Libraries, 'applications'>;
  clientId: string;
  userId: string;
  organizationId: string;
  grant: Grant;
};

const filterByOrganizationConsent = async ({
  queries,
  applicationId,
  userId,
  organizationId,
  indicator,
  scopeNames,
}: {
  queries: Queries;
  applicationId: string;
  userId: string;
  organizationId: string;
  indicator: string;
  scopeNames: string[];
}): Promise<string[]> => {
  const consent = await queries.applications.userConsentOrganizations.findConsent(
    applicationId,
    userId,
    organizationId
  );

  // `checkOrganizationAccess` already rejects registered third-party requests without a consent
  // record; fail closed as a safety net if it is absent (e.g. concurrent revocation).
  if (!consent) {
    return [];
  }

  const { resourceScopes, organizationScopes } = consent;

  // TODO @xiaoyijun: Remove once legacy NULL records are backfilled and columns become NOT NULL.
  // Pre-backfill records already narrow to the app's enabled scopes via
  // `filterResourceScopesForTheThirdPartyApplication`.
  if (resourceScopes === null || organizationScopes === null) {
    return scopeNames;
  }

  const consentedScopes = new Set(
    indicator === ReservedResource.Organization
      ? organizationScopes
      : (resourceScopes[indicator] ?? [])
  );

  return scopeNames.filter((name) => consentedScopes.has(name));
};

const filterIssuableScopes = async ({
  envSet,
  queries,
  libraries,
  clientId,
  userId,
  organizationId,
  grantIssuedAt,
  filterIndicator,
  roleScopes,
  filterOptions = {},
}: FilterIssuableScopesOptions): Promise<string[]> => {
  if (shouldTreatAsCimdClient(envSet, clientId)) {
    const allowedScopes = await filterResourceScopesForTheCimdClient(
      queries,
      filterIndicator,
      roleScopes,
      filterOptions
    );

    return allowedScopes.map(({ name }) => name);
  }

  const allowedScopes = await filterResourceScopesForTheThirdPartyApplication(
    libraries,
    clientId,
    filterIndicator,
    roleScopes,
    filterOptions
  );
  const scopeNames = allowedScopes.map(({ name }) => name);

  // DEV: Incremental user and organization consent
  if (!EnvSet.values.isDevFeaturesEnabled || scopeNames.length === 0) {
    return scopeNames;
  }

  if (organizationId) {
    return filterByOrganizationConsent({
      queries,
      applicationId: clientId,
      userId,
      organizationId,
      indicator: filterIndicator,
      scopeNames,
    });
  }

  // Compare the Grant's creation time with the first user consent record so that consenting
  // on another device doesn't change which scopes an older session gets on refresh.
  const consent = await queries.applications.userConsentUsers.findConsent(
    clientId,
    userId,
    grantIssuedAt
  );

  if (!consent) {
    return scopeNames;
  }

  // The shared Grant can include scopes approved only for an organization.
  const consentedScopes = new Set(consent.resourceScopes[filterIndicator]);
  return scopeNames.filter((name) => consentedScopes.has(name));
};

/** Third-party apps and CIMD clients only; first-party callers use live role scopes directly. */
export const resolveIssuableResourceScopes = async ({
  envSet,
  queries,
  libraries,
  clientId,
  userId,
  indicator,
  organizationId,
  grantIssuedAt,
}: ResolveIssuableResourceScopesOptions): Promise<string[]> => {
  // `ReservedResource.Organization` is a consent-only virtual indicator; real organization tokens
  // are issued via `resolveIssuableOrganizationScopes`.
  if (!userId || indicator === ReservedResource.Organization) {
    return [];
  }

  const roleScopes = organizationId
    ? await queries.organizations.relations.usersRoles.getUserResourceScopes(
        userId,
        indicator,
        organizationId
      )
    : await libraries.users.findUserScopesForResourceIndicator(userId, indicator);

  return filterIssuableScopes({
    envSet,
    queries,
    libraries,
    clientId,
    userId,
    organizationId,
    grantIssuedAt,
    filterIndicator: indicator,
    roleScopes,
    filterOptions: organizationId
      ? { includeResourceScopes: false }
      : { includeOrganizationResourceScopes: false },
  });
};

/** Third-party apps and CIMD clients only; first-party callers use live role scopes directly. */
export const resolveIssuableOrganizationScopes = async ({
  envSet,
  queries,
  libraries,
  clientId,
  userId,
  organizationId,
  grant,
}: ResolveIssuableOrganizationScopesOptions): Promise<string[]> => {
  const roleScopes = await queries.organizations.relations.usersRoles.getUserScopes(
    organizationId,
    userId
  );
  const allowedScopeNames = await filterIssuableScopes({
    envSet,
    queries,
    libraries,
    clientId,
    userId,
    organizationId,
    filterIndicator: ReservedResource.Organization,
    roleScopes,
  });

  // The refresh-token grant's organization-token branch skips `grant.getResourceScopeFiltered`, and
  // the flat RT scope set can't tell an organization scope from a same-named API or OIDC scope.
  const grantedScopes = new Set(splitScope(grant.getResourceScope(ReservedResource.Organization)));

  return allowedScopeNames.filter((name) => grantedScopes.has(name));
};

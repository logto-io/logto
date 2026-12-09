import { ReservedResource } from '@logto/core-kit';
import { type Provider } from 'oidc-provider';

import { EnvSet } from '#src/env-set/index.js';
import { type ApplicationUserConsentOrganizationScopes } from '#src/queries/application-user-consent-organizations.js';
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
  filterIndicator: string;
  roleScopes: ReadonlyArray<{ id: string; name: string }>;
  filterOptions?: ScopeFilterOptions;
  orgConsentedScopes?: ReadonlySet<string>;
};

type ResolveIssuableResourceScopesOptions = {
  envSet: EnvSet;
  queries: Queries;
  libraries: Pick<Libraries, 'applications' | 'users'>;
  clientId: string;
  userId: string | undefined;
  indicator: string;
  organizationId?: string;
  orgConsentedScopes?: ReadonlySet<string>;
};

type ResolveIssuableOrganizationScopesOptions = {
  envSet: EnvSet;
  queries: Queries;
  libraries: Pick<Libraries, 'applications'>;
  clientId: string;
  userId: string;
  organizationId: string;
  grant: Grant;
  orgConsentedScopes?: ReadonlySet<string>;
};

const findOrganizationConsentScopes = async ({
  envSet,
  queries,
  applicationId,
  userId,
  organizationId,
  selectScopes,
}: {
  envSet: EnvSet;
  queries: Queries;
  applicationId: string;
  userId: string;
  organizationId: string;
  selectScopes: (scopes: ApplicationUserConsentOrganizationScopes) => readonly string[];
}): Promise<ReadonlySet<string> | undefined> => {
  // DEV: Incremental organization consent
  if (!EnvSet.values.isDevFeaturesEnabled || shouldTreatAsCimdClient(envSet, applicationId)) {
    return;
  }

  const row = await queries.applications.userConsentOrganizations.findConsent(
    applicationId,
    userId,
    organizationId
  );

  // `checkOrganizationAccess` already rejects registered third-party requests without a consent
  // row; fail closed as a safety net if the row is absent (e.g. concurrent revocation).
  if (!row) {
    return new Set();
  }

  // TODO @xiaoyijun: Remove once legacy NULL rows are backfilled and columns become NOT NULL.
  // Pre-backfill rows already narrow to the app's enabled scopes via
  // `filterResourceScopesForTheThirdPartyApplication`.
  if (row.resourceScopes === null || row.organizationScopes === null) {
    return;
  }

  return new Set(
    selectScopes({
      resourceScopes: row.resourceScopes,
      organizationScopes: row.organizationScopes,
    })
  );
};

/** Registered third-party apps only; returns `undefined` when per-org filtering does not apply. */
export const resolveOrganizationConsentedResourceScopes = async ({
  envSet,
  queries,
  applicationId,
  userId,
  organizationId,
  indicator,
}: {
  envSet: EnvSet;
  queries: Queries;
  applicationId: string;
  userId: string | undefined;
  organizationId: string | undefined;
  indicator: string;
}): Promise<ReadonlySet<string> | undefined> => {
  if (!userId || !organizationId || indicator === ReservedResource.Organization) {
    return;
  }

  return findOrganizationConsentScopes({
    envSet,
    queries,
    applicationId,
    userId,
    organizationId,
    selectScopes: ({ resourceScopes }) => resourceScopes[indicator] ?? [],
  });
};

/** Registered third-party apps only; returns `undefined` when per-org filtering does not apply. */
export const resolveOrganizationConsentedScopes = async ({
  envSet,
  queries,
  applicationId,
  userId,
  organizationId,
}: {
  envSet: EnvSet;
  queries: Queries;
  applicationId: string;
  userId: string;
  organizationId: string;
}): Promise<ReadonlySet<string> | undefined> =>
  findOrganizationConsentScopes({
    envSet,
    queries,
    applicationId,
    userId,
    organizationId,
    selectScopes: ({ organizationScopes }) => organizationScopes,
  });

const filterIssuableScopes = async ({
  envSet,
  queries,
  libraries,
  clientId,
  filterIndicator,
  roleScopes,
  filterOptions = {},
  orgConsentedScopes,
}: FilterIssuableScopesOptions): Promise<string[]> => {
  const allowedScopes = shouldTreatAsCimdClient(envSet, clientId)
    ? await filterResourceScopesForTheCimdClient(
        queries,
        filterIndicator,
        roleScopes,
        filterOptions
      )
    : await filterResourceScopesForTheThirdPartyApplication(
        libraries,
        clientId,
        filterIndicator,
        roleScopes,
        filterOptions
      );

  const scopeNames = allowedScopes.map(({ name }) => name);
  return orgConsentedScopes
    ? scopeNames.filter((name) => orgConsentedScopes.has(name))
    : scopeNames;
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
  orgConsentedScopes,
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
    filterIndicator: indicator,
    roleScopes,
    filterOptions: organizationId
      ? { includeResourceScopes: false }
      : { includeOrganizationResourceScopes: false },
    orgConsentedScopes: organizationId ? orgConsentedScopes : undefined,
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
  orgConsentedScopes,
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
    filterIndicator: ReservedResource.Organization,
    roleScopes,
    orgConsentedScopes,
  });

  // The refresh-token grant's organization-token branch skips `grant.getResourceScopeFiltered`, and
  // the flat RT scope set can't tell an organization scope from a same-named API or OIDC scope.
  const grantedScopes = new Set(
    grant.getResourceScope(ReservedResource.Organization).split(' ').filter(Boolean)
  );

  return allowedScopeNames.filter((name) => grantedScopes.has(name));
};

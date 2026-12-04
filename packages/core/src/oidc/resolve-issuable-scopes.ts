import { ReservedResource } from '@logto/core-kit';
import { type Provider } from 'oidc-provider';

import { type EnvSet } from '#src/env-set/index.js';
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
};

type ResolveIssuableResourceScopesOptions = {
  envSet: EnvSet;
  queries: Queries;
  libraries: Pick<Libraries, 'applications' | 'users'>;
  clientId: string;
  userId: string | undefined;
  indicator: string;
  organizationId?: string;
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

const filterIssuableScopes = async ({
  envSet,
  queries,
  libraries,
  clientId,
  filterIndicator,
  roleScopes,
  filterOptions = {},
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

  return allowedScopes.map(({ name }) => name);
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
    filterIndicator: ReservedResource.Organization,
    roleScopes,
  });

  // The refresh-token grant's organization-token branch skips `grant.getResourceScopeFiltered`, and
  // the flat RT scope set can't tell an organization scope from a same-named API or OIDC scope.
  const grantedScopes = new Set(
    grant.getResourceScope(ReservedResource.Organization).split(' ').filter(Boolean)
  );

  return allowedScopeNames.filter((name) => grantedScopes.has(name));
};

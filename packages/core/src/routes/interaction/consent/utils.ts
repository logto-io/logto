import { ReservedResource, ReservedScope, UserScope } from '@logto/core-kit';
import { type MissingResourceScopes, type Scope, missingResourceScopesGuard } from '@logto/schemas';
import { deduplicate } from '@silverhand/essentials';
import { type Provider, errors } from 'oidc-provider';

import { EnvSet } from '#src/env-set/index.js';
import { shouldTreatAsCimdClient } from '#src/oidc/cimd/index.js';
import { filterResourceScopesForTheCimdClient } from '#src/oidc/cimd/resource-scopes.js';
import {
  filterResourceScopesForTheThirdPartyApplication,
  findResourceScopes,
  isReservedResource,
  isThirdPartyApplication,
} from '#src/oidc/resource.js';
import type Libraries from '#src/tenants/Libraries.js';
import type Queries from '#src/tenants/Queries.js';
import assertThat from '#src/utils/assert-that.js';

const { InvalidClient, InvalidRedirectUri, InvalidRequest, InvalidScope, InvalidTarget } = errors;

/**
 * Parse the missing resource scopes info with details. We need to display the resource name and scope details on the consent page.
 */
const parseMissingResourceScopesInfo = async (
  queries: Queries,
  missingResourceScopes?: Record<string, string[]>
): Promise<MissingResourceScopes[]> => {
  if (!missingResourceScopes) {
    return [];
  }

  const resourcesWithScopes = await Promise.all(
    Object.entries(missingResourceScopes).map(async ([resourceIndicator, scopeNames]) => {
      // Organization resources are reserved resources, we don't need to find the resource details
      if (resourceIndicator === ReservedResource.Organization) {
        const [_, organizationScopes] = await queries.organizations.scopes.findAll();
        const scopes = scopeNames.map((scopeName) => {
          const scope = organizationScopes.find((scope) => scope.name === scopeName);

          // Will be guarded by OIDC provider, should not happen
          assertThat(
            scope,
            new InvalidTarget(`scope with name ${scopeName} not found for organization resource`)
          );

          return scope;
        });

        return {
          resource: {
            id: resourceIndicator,
            name: resourceIndicator,
            indicator: resourceIndicator,
          },
          scopes,
        };
      }

      const resource = await queries.resources.findResourceByIndicator(resourceIndicator);

      // Will be guarded by OIDC provider, should not happen
      assertThat(
        resource,
        new InvalidTarget(`resource with indicator ${resourceIndicator} not found`)
      );

      // Find the scopes details
      const scopes = await Promise.all(
        scopeNames.map(async (scopeName) =>
          queries.scopes.findScopeByNameAndResourceId(scopeName, resource.id)
        )
      );

      return {
        resource,
        scopes: scopes
          // eslint-disable-next-line no-implicit-coercion -- filter out not found scopes (should not happen)
          .filter((scope): scope is Scope => !!scope),
      };
    })
  );

  return (
    resourcesWithScopes
      // Filter out if all resource scopes are not found (should not happen)
      .filter(({ scopes }) => scopes.length > 0)
      .map((resourceWithGroups) => missingResourceScopesGuard.parse(resourceWithGroups))
  );
};

/**
 * Find the requested or snapshot OIDC scopes that the client's current scope no longer allows.
 *
 * The issuance-time counterpart is `getOidcScopesNoLongerAllowed` in `#src/oidc/client-scope.js`,
 * which narrows against an existing Grant instead of this pre-Grant allowlist.
 */
export const findStaleOidcScopes = ({
  clientScope,
  requestedScope,
  missingOIDCScope,
}: {
  clientScope: string | undefined;
  requestedScope: unknown;
  missingOIDCScope: string[];
}): string[] => {
  /** Mirrors the provider `scopes` configuration, keeping resource scope names out of the comparison. */
  const oidcScopes = new Set<string>([
    ...Object.values(ReservedScope),
    ...Object.values(UserScope),
  ]);
  const allowedScopes = new Set(clientScope?.split(' '));
  const requestedOidcScopes =
    typeof requestedScope === 'string'
      ? requestedScope.split(' ').filter((scope) => oidcScopes.has(scope))
      : [];

  return deduplicate([...requestedOidcScopes, ...missingOIDCScope]).filter(
    (scope) => !allowedScopes.has(scope)
  );
};

/**
 * The scopes a submission grants were validated at interaction creation, up to 1 hour ago, and
 * the provider's resume stack never re-runs `checkScope` — re-assert them against the freshly
 * resolved client before anything is written. Resource scopes re-check their own source tables
 * in `filterAndParseMissingResourceScopes`.
 */
export const revalidateConsentClient = async ({
  provider,
  queries,
  applicationId,
  treatAsCimdClient,
  redirectUri,
  requestedScope,
  missingOIDCScope,
}: {
  provider: Provider;
  queries: Queries;
  applicationId: string;
  treatAsCimdClient: boolean;
  redirectUri: unknown;
  requestedScope: unknown;
  missingOIDCScope: string[];
}) => {
  /** A CIMD client is third-party by definition; only registered ids consult the classifier. */
  if (!treatAsCimdClient && !(await isThirdPartyApplication(queries, applicationId))) {
    return;
  }

  const client = await provider.Client.find(applicationId);
  assertThat(client, new InvalidClient('client must be available'));

  if (treatAsCimdClient) {
    /**
     * The oidc-provider resume path re-runs `checkClient` (re-fetching the metadata document
     * when its cache has expired) but not `check_redirect_uri`, so a URI removed from the
     * current document would still receive the authorization code. Re-assert it here against
     * whatever document the cache serves at submission time — best effort, not airtight: a
     * cache expiry between this check and resume can still swap in a changed document
     * unchecked. It narrows the exposure from the whole login-to-consent span to that
     * cache-boundary race.
     */
    assertThat(
      typeof redirectUri === 'string' && client.redirectUriAllowed(redirectUri),
      new InvalidRedirectUri('redirect_uri must still be allowed by the client metadata document')
    );
  }

  const staleOidcScopes = findStaleOidcScopes({
    clientScope: client.scope,
    requestedScope,
    missingOIDCScope,
  });

  assertThat(
    staleOidcScopes.length === 0,
    new InvalidScope(
      'requested scope is no longer allowed for the client',
      staleOidcScopes.join(' ')
    )
  );
};

/** Join personal missing resource scopes and per-organization missing resource scopes into one Grant map. */
export const buildResourceScopesToGrant = (
  missingResourceScopes: readonly MissingResourceScopes[],
  organizationsWithMissingResourceScopes: ReadonlyArray<{
    missingResourceScopes: readonly MissingResourceScopes[];
  }>
): Record<string, string[]> => {
  const merged = new Map<string, string[]>();

  for (const group of [
    missingResourceScopes,
    ...organizationsWithMissingResourceScopes.map((item) => item.missingResourceScopes),
  ]) {
    for (const { resource, scopes } of group) {
      const scopeNames = scopes.map(({ name }) => name);
      if (scopeNames.length === 0) {
        continue;
      }

      const existing = merged.get(resource.indicator) ?? [];
      merged.set(resource.indicator, deduplicate([...existing, ...scopeNames]));
    }
  }

  return Object.fromEntries(merged.entries());
};

/**
 * Build the resource scopes to reject on the grant — the requested-but-not-granted remainder of
 * each group.
 *
 * An empty rejection is cleaned off the grant, so an all-ineligible group would stay "missing"
 * and reopen consent forever — reject it whole for a CIMD client, where the rejection dies with
 * the per-authorization grant; a registered client's long-lived grant must stay re-askable for
 * later eligibility changes.
 */
export const buildResourceScopesToReject = (
  allMissingResourceScopes: Record<string, string[]>,
  resourceScopesToGrant: Record<string, string[]>,
  treatAsCimdClient: boolean
): Record<string, string[]> =>
  Object.fromEntries(
    Object.entries(allMissingResourceScopes).map(([resourceIndicator, scopes]) => {
      const resource = resourceScopesToGrant[resourceIndicator];

      if (!resource) {
        return [resourceIndicator, treatAsCimdClient ? scopes : []];
      }

      return [resourceIndicator, scopes.filter((scope) => !resource.includes(scope))];
    })
  );

/**
 * The missingResourceScopes in the prompt details are from `getResourceServerInfo`,
 * which contains resource scopes and organization resource scopes.
 * We need to separate the organization resource scopes from the resource scopes.
 * The "scopes" in `missingResourceScopes` do not have "id", so we have to rebuild the scopes list first.
 */
export const filterAndParseMissingResourceScopes = async ({
  resourceScopes,
  envSet,
  queries,
  libraries,
  userId,
  applicationId,
  organizationId,
}: {
  resourceScopes: Record<string, string[]>;
  envSet: EnvSet;
  queries: Queries;
  libraries: Libraries;
  userId: string;
  applicationId: string;
  organizationId?: string;
}) => {
  const filteredResourceScopes = Object.fromEntries(
    await Promise.all(
      Object.entries(resourceScopes).map(
        async ([resourceIndicator, missingScopes]): Promise<[string, string[]]> => {
          // Per-org API scopes come from that organization's roles only (skipping global roles);
          // keep `ReservedResource.Organization` on `findResourceScopes` to preserve its short-circuit.
          const findRoleScopes = async () =>
            organizationId && !isReservedResource(resourceIndicator)
              ? queries.organizations.relations.usersRoles.getUserResourceScopes(
                  userId,
                  resourceIndicator,
                  organizationId
                )
              : findResourceScopes({
                  queries,
                  libraries,
                  indicator: resourceIndicator,
                  userId,
                  findFromOrganizations: false,
                });

          if (shouldTreatAsCimdClient(envSet, applicationId)) {
            /**
             * CIMD clients are unregistered: the tenant-wide ceiling replaces the
             * per-application consent configuration the third-party filter reads.
             */
            const filteredScopes = await filterResourceScopesForTheCimdClient(
              queries,
              resourceIndicator,
              await findRoleScopes(),
              {
                includeOrganizationResourceScopes: Boolean(organizationId),
                includeResourceScopes: !organizationId,
              }
            );

            return [
              resourceIndicator,
              missingScopes.filter((scope) => filteredScopes.some(({ name }) => name === scope)),
            ];
          }

          const isThirdPartyApp = await isThirdPartyApplication(queries, applicationId);

          // Registered third-party apps list every personal API scope they enable regardless of
          // global roles; token issuance still trims by roles.
          // DEV: Incremental organization consent
          if (
            EnvSet.values.isDevFeaturesEnabled &&
            isThirdPartyApp &&
            !organizationId &&
            !isReservedResource(resourceIndicator)
          ) {
            const enabledResources =
              await libraries.applications.getApplicationUserConsentResourceScopes(applicationId);
            const enabledScopeNames = new Set(
              enabledResources
                .find(({ resource }) => resource.indicator === resourceIndicator)
                ?.scopes.map(({ name }) => name)
            );

            return [resourceIndicator, missingScopes.filter((name) => enabledScopeNames.has(name))];
          }

          const scopes = await findRoleScopes();

          // Filter the scopes for the third-party application.
          // Although the "missingResourceScopes" from the prompt details are already filtered,
          // there may be duplicated scopes from either resources or organization resources.
          const filteredScopes = isThirdPartyApp
            ? await filterResourceScopesForTheThirdPartyApplication(
                libraries,
                applicationId,
                resourceIndicator,
                scopes,
                {
                  includeOrganizationResourceScopes: Boolean(organizationId),
                  includeResourceScopes: !organizationId,
                }
              )
            : scopes;

          return [
            resourceIndicator,
            missingScopes.filter((scope) => filteredScopes.some(({ name }) => name === scope)),
          ];
        }
      )
    )
  );

  return parseMissingResourceScopesInfo(queries, filteredResourceScopes);
};

/**
 * Validate and persist user-consented organizations for an interaction consent submission.
 *
 * Validates organization membership, enforces the single-organization rule for CIMD clients,
 * and populates newly inserted registered-app consent rows from the app's currently enabled
 * org-level scopes rather than this round's role-trimmed scopes, since `insert` uses
 * `on conflict do nothing` and never updates an existing row.
 */
export const saveUserConsentOrganizations = async ({
  queries,
  libraries: {
    applications: {
      validateUserConsentOrganizationMembership,
      getApplicationEnabledOrganizationConsentScopes,
    },
  },
  applicationId,
  userId,
  organizationIds,
  treatAsCimdClient,
}: {
  queries: Queries;
  libraries: Libraries;
  applicationId: string;
  userId: string;
  organizationIds: string[] | undefined;
  treatAsCimdClient: boolean;
}) => {
  if (!organizationIds?.length) {
    return;
  }

  /** One grant carries one organization for a CIMD client. */
  if (treatAsCimdClient) {
    assertThat(
      organizationIds.length === 1,
      new InvalidRequest('at most one organization can be consented to a CIMD client')
    );
  }

  // Assert that user is a member of all organizations
  await validateUserConsentOrganizationMembership(userId, organizationIds);

  /** The CIMD counterpart is grant-keyed — `consent()` writes it after `grant.save()`. */
  if (!treatAsCimdClient) {
    const { resourceScopes, organizationScopes } =
      await getApplicationEnabledOrganizationConsentScopes(applicationId);

    await queries.applications.userConsentOrganizations.insert(
      ...organizationIds.map((organizationId) => ({
        applicationId,
        userId,
        organizationId,
        resourceScopes,
        organizationScopes,
      }))
    );
  }
};

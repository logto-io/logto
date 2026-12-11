/**
 * @file DEV: Incremental organization consent — temporary self-healing for legacy `Grant.rejected`.
 *
 * Before incremental organization consent, the third-party consent submission wrote the API
 * resource scopes a user could not use at that moment (no role yet, or a role only in an
 * unselected organization) into `Grant.rejected`. `oidc-provider` counts rejected scopes as
 * already decided, so they never reopen consent and are subtracted from every token for the
 * Grant's whole lifetime (up to 180 days).
 *
 * The helpers here only read and mutate the in-memory Grant and never query the database. Remove
 * this module together with its call sites (the interaction policy, the consent GET and POST
 * routes, and `consent()`) 180 days after incremental organization consent launches, once every
 * Grant created before the launch has expired.
 */
import { deduplicate } from '@silverhand/essentials';
import { type Provider } from 'oidc-provider';

type Grant = InstanceType<Provider['Grant']>;

/** Resource scope names keyed by resource indicator. */
export type ResourceScopeRecord = Record<string, string[]>;

const splitScope = (scope?: string): string[] => scope?.split(' ').filter(Boolean) ?? [];

const pickRejectedResourceScopes = (
  grant: Pick<Grant, 'rejected'>,
  indicators: Iterable<string>,
  isHealable: (indicator: string, scope: string) => boolean
): ResourceScopeRecord =>
  Object.fromEntries(
    [...new Set(indicators)].flatMap((indicator) => {
      const scopes = splitScope(grant.rejected?.resources?.[indicator]).filter((scope) =>
        isHealable(indicator, scope)
      );

      return scopes.length > 0 ? [[indicator, scopes]] : [];
    })
  );

/**
 * The rejected scopes the provider would ask about again if they were not rejected: requested by
 * this authorization and still candidates of the resource server. A rejected scope the
 * application no longer enables, or the user can no longer receive, is never a candidate, so it
 * never reopens consent in a loop.
 */
export const getHealableLegacyRejectedResourceScopes = (
  grant: Pick<Grant, 'rejected'>,
  requestedScopes: ReadonlySet<string>,
  resourceServers: Readonly<Record<string, { scope: string }>>
): ResourceScopeRecord => {
  const candidates = new Map(
    Object.entries(resourceServers).map(([indicator, { scope }]) => [
      indicator,
      new Set(splitScope(scope)),
    ])
  );

  return pickRejectedResourceScopes(
    grant,
    candidates.keys(),
    (indicator, scope) =>
      requestedScopes.has(scope) && Boolean(candidates.get(indicator)?.has(scope))
  );
};

/**
 * The rejected scopes this authorization requests again, for the consent routes to treat as
 * missing. The routes apply their own role and application configuration filters afterwards.
 */
export const getLegacyRejectedResourceScopesForRequest = (
  grant: Pick<Grant, 'rejected'>,
  requestedScopes: readonly string[],
  requestedResourceIndicators: Iterable<string>
): ResourceScopeRecord => {
  const requested = new Set(requestedScopes);

  return pickRejectedResourceScopes(grant, requestedResourceIndicators, (_, scope) =>
    requested.has(scope)
  );
};

/** Merge two resource scope records without mutating either. */
export const mergeResourceScopeRecords = (
  first: Readonly<ResourceScopeRecord>,
  second: Readonly<ResourceScopeRecord>
): ResourceScopeRecord =>
  Object.fromEntries(
    deduplicate([...Object.keys(first), ...Object.keys(second)]).map((indicator) => [
      indicator,
      deduplicate([...(first[indicator] ?? []), ...(second[indicator] ?? [])]),
    ])
  );

/**
 * Remove the scopes this consent grants from `Grant.rejected`, which would otherwise subtract them
 * from every token. Empty containers are dropped so a fully healed Grant carries no `rejected`.
 */
export const clearLegacyRejectedScopesFromGrant = (
  grant: Pick<Grant, 'rejected'>,
  grantedResourceScopes: Readonly<ResourceScopeRecord>
) => {
  const { rejected } = grant;

  if (!rejected?.resources) {
    return;
  }

  const resources = Object.fromEntries(
    Object.entries(rejected.resources).flatMap(([indicator, scope]) => {
      const granted = new Set(grantedResourceScopes[indicator]);
      const remaining = splitScope(scope).filter((name) => !granted.has(name));

      return remaining.length > 0 ? [[indicator, remaining.join(' ')]] : [];
    })
  );
  const hasResources = Object.keys(resources).length > 0;

  // eslint-disable-next-line @silverhand/fp/no-mutation -- the provider's Grant is a mutable model saved right after
  grant.rejected =
    Boolean(rejected.openid) || hasResources
      ? { openid: rejected.openid, resources: hasResources ? resources : undefined }
      : undefined;
};

/**
 * @file Temporary in-memory self-healing helpers for legacy `Grant.rejected` entries.
 *
 * Prior to incremental organization consent, third-party consent submissions wrote ungranted
 * resource scopes (e.g. scopes only held in unselected organizations or lacking a live role)
 * into `Grant.rejected`. New third-party flows no longer write to `Grant.rejected`.
 *
 * This isolated, pure in-memory module (zero database queries) is wired at 3 touchpoints so
 * pre-launch active sessions heal dynamically upon re-consent:
 * 1. `packages/core/src/oidc/interaction-policy.ts` — detect healable rejected resource scopes
 *    (`requested ∩ candidate ∩ Grant.rejected`) to trigger consent without looping on disabled scopes.
 * 2. `packages/core/src/routes/interaction/consent/` — surface healable rejected scopes in
 *    `GET /api/interaction/consent` and `GET /api/interaction/consent/organizations/:organizationId`
 *    (and include healable personal rejected scopes when granting in `POST /api/interaction/consent`).
 * 3. `packages/core/src/libraries/session/consent.ts` — clear confirmed scopes from `grant.rejected`
 *    in memory before `grant.save()`.
 *
 * Removal schedule: delete this file and its 3 call sites once 180 days (the hard `Grant` TTL)
 * have elapsed after Phase 4 launch — no data migration is required.
 */
import { deduplicate } from '@silverhand/essentials';
import { type Provider } from 'oidc-provider';

type Grant = InstanceType<Provider['Grant']>;

export type GrantWithRejected = Pick<Grant, 'rejected'>;

type ResourceServerCandidate = {
  scope?: string;
  scopes?: ReadonlySet<string>;
};

const parseScopeList = (value?: string): string[] =>
  typeof value === 'string' ? deduplicate(value.split(/\s+/).filter(Boolean)) : [];

const getCandidateScopeSet = (resourceServer: ResourceServerCandidate): ReadonlySet<string> => {
  if (resourceServer.scopes) {
    return resourceServer.scopes;
  }

  return new Set(parseScopeList(resourceServer.scope));
};

/**
 * Compute requested resource scopes that are still present in `grant.rejected.resources` AND
 * remain valid candidates for their resource server (`requested ∩ candidate ∩ grant.rejected`).
 *
 * Intersecting with `resourceServers[indicator]` mirrors `oidc-provider`'s `rs_scopes_missing`
 * check so scopes disabled by the application or ineligible for the request never trigger a
 * consent loop.
 */
export const getHealableLegacyRejectedResourceScopes = ({
  grant,
  requestedScopes,
  resourceServers,
}: {
  grant?: GrantWithRejected;
  requestedScopes: ReadonlySet<string>;
  resourceServers?: Readonly<Record<string, ResourceServerCandidate>>;
}): Record<string, string[]> => {
  const rejectedResources = grant?.rejected?.resources;

  if (!rejectedResources || !resourceServers || requestedScopes.size === 0) {
    return {};
  }

  return Object.fromEntries(
    Object.entries(resourceServers).flatMap(([indicator, resourceServer]) => {
      const rejectedScopes = parseScopeList(rejectedResources[indicator]);

      if (rejectedScopes.length === 0) {
        return [];
      }

      const candidateScopes = getCandidateScopeSet(resourceServer);
      const healable = rejectedScopes.filter(
        (scope) => requestedScopes.has(scope) && candidateScopes.has(scope)
      );

      return healable.length > 0 ? [[indicator, healable] as const] : [];
    })
  );
};

/**
 * Extract requested resource scopes currently recorded in `grant.rejected.resources` for the
 * requested resource indicators. Callers intersect these scopes with live personal / app-enabled
 * candidate scopes so disabled or ineligible scopes are never surfaced or granted.
 */
export const getLegacyRejectedResourceScopesForRequest = ({
  grant,
  requestedScopes,
  requestedResourceIndicators,
}: {
  grant?: GrantWithRejected;
  requestedScopes: ReadonlySet<string>;
  requestedResourceIndicators: ReadonlySet<string>;
}): Record<string, string[]> => {
  const rejectedResources = grant?.rejected?.resources;

  if (!rejectedResources || requestedScopes.size === 0 || requestedResourceIndicators.size === 0) {
    return {};
  }

  return Object.fromEntries(
    Object.entries(rejectedResources).flatMap(([indicator, rawScopes]) => {
      if (!requestedResourceIndicators.has(indicator)) {
        return [];
      }

      const matched = parseScopeList(rawScopes).filter((scope) => requestedScopes.has(scope));

      return matched.length > 0 ? [[indicator, matched] as const] : [];
    })
  );
};

/**
 * Merge two `indicator -> scope[]` maps without duplicating scopes or mutating inputs.
 */
export const mergeResourceScopeRecords = (
  base: Readonly<Record<string, readonly string[]>>,
  extra: Readonly<Record<string, readonly string[]>>
): Record<string, string[]> => {
  const merged = new Map<string, string[]>();

  for (const source of [base, extra]) {
    for (const [indicator, scopes] of Object.entries(source)) {
      if (scopes.length === 0) {
        continue;
      }

      const existing = merged.get(indicator) ?? [];
      merged.set(indicator, deduplicate([...existing, ...scopes]));
    }
  }

  return Object.fromEntries(merged.entries());
};

const clearRejectedOidcScopes = (
  rejected: NonNullable<GrantWithRejected['rejected']>,
  oidcScopes: readonly string[]
): void => {
  if (!rejected.openid) {
    return;
  }

  const confirmedOidcScopes = new Set(oidcScopes.filter(Boolean));
  const remainingOidcScopes = parseScopeList(rejected.openid.scope).filter(
    (scope) => !confirmedOidcScopes.has(scope)
  );

  if (remainingOidcScopes.length > 0) {
    // eslint-disable-next-line @silverhand/fp/no-mutation -- in-memory Grant.rejected cleanup before grant.save()
    rejected.openid.scope = remainingOidcScopes.join(' ');
  } else {
    Reflect.deleteProperty(rejected.openid, 'scope');
  }

  if (!rejected.openid.scope && (!rejected.openid.claims || rejected.openid.claims.length === 0)) {
    Reflect.deleteProperty(rejected, 'openid');
  }
};

const clearRejectedResourceScopes = (
  rejected: NonNullable<GrantWithRejected['rejected']>,
  resourceScopes: Readonly<Record<string, readonly string[]>>
): void => {
  if (!rejected.resources) {
    return;
  }

  for (const [indicator, rawScopes] of Object.entries(rejected.resources)) {
    const confirmedForResource = new Set((resourceScopes[indicator] ?? []).filter(Boolean));
    const remainingScopes = parseScopeList(rawScopes).filter(
      (scope) => !confirmedForResource.has(scope)
    );

    if (remainingScopes.length > 0) {
      // eslint-disable-next-line @silverhand/fp/no-mutation -- in-memory Grant.rejected cleanup before grant.save()
      rejected.resources[indicator] = remainingScopes.join(' ');
    } else {
      Reflect.deleteProperty(rejected.resources, indicator);
    }
  }

  if (Object.keys(rejected.resources).length === 0) {
    Reflect.deleteProperty(rejected, 'resources');
  }
};

/**
 * Clear confirmed OIDC and resource scopes from `grant.rejected` in memory before `grant.save()`,
 * cleaning up empty resource entries and removing empty `openid` / `resources` / `rejected`
 * containers so stale empty strings or objects are never persisted.
 */
export const clearLegacyRejectedScopesFromGrant = (
  grant: GrantWithRejected,
  {
    oidcScopes = [],
    resourceScopes = {},
  }: {
    oidcScopes?: readonly string[];
    resourceScopes?: Readonly<Record<string, readonly string[]>>;
  }
): void => {
  const { rejected } = grant;

  if (!rejected) {
    return;
  }

  clearRejectedOidcScopes(rejected, oidcScopes);
  clearRejectedResourceScopes(rejected, resourceScopes);

  if (Object.keys(rejected).length === 0) {
    Reflect.deleteProperty(grant, 'rejected');
  }
};

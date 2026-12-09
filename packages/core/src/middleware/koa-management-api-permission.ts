import { type ManagementApiScope, PredefinedScope } from '@logto/schemas';
import { deduplicate, has, once } from '@silverhand/essentials';
import type { MiddlewareType } from 'koa';
import type Router from 'koa-router';
import type { IMiddleware } from 'koa-router';

import RequestError from '#src/errors/RequestError/index.js';
import assertThat from '#src/utils/assert-that.js';
import { fineGrainedManagementApiScopeNames } from '#src/utils/resource.js';

import { type WithAuthContext } from './koa-auth/index.js';

/** Scope identifier accepted in Management API route permission policies. */
type ManagementApiScopeName = ManagementApiScope | PredefinedScope.All;

/**
 * A single alternative within an `anyOf` policy: either a single scope or a non-empty AND tuple
 * of scopes that must all be present on the token.
 */
type ManagementApiPermissionAlternative =
  | ManagementApiScopeName
  | readonly [ManagementApiScopeName, ...ManagementApiScopeName[]];

/**
 * Static permission policy declared on a Management API route.
 *
 * - A single scope (e.g. `ManagementApiScope.ReadUsers`)
 * - An `anyOf` (OR) object where each alternative is a single scope or an AND tuple, allowing
 *   narrower scopes to be introduced later without breaking existing callers.
 */
export type ManagementApiPermissionPolicy =
  | ManagementApiScopeName
  | Readonly<{
      anyOf: readonly [ManagementApiPermissionAlternative, ...ManagementApiPermissionAlternative[]];
    }>;

type WithManagementApiPermissionPolicy<Type> = Type & {
  policy: ManagementApiPermissionPolicy;
};

const knownManagementApiScopes: ReadonlySet<string> = new Set<string>([
  PredefinedScope.All,
  ...fineGrainedManagementApiScopeNames,
]);

/** Returns whether `scope` is a recognized built-in Management API scope (including `all`). */
export const isKnownManagementApiScope = (scope: string): scope is ManagementApiScopeName =>
  knownManagementApiScopes.has(scope);

/**
 * Normalizes a policy into disjunctive normal form (OR of AND-tuples) so runtime evaluation,
 * OpenAPI generation, and CI route-stack validation share one canonical representation.
 */
export const normalizeManagementApiPermissionPolicy = (
  policy: ManagementApiPermissionPolicy
): ReadonlyArray<readonly ManagementApiScopeName[]> => {
  if (typeof policy === 'string') {
    return [[policy]];
  }

  return policy.anyOf.map((alternative) =>
    typeof alternative === 'string' ? [alternative] : alternative
  );
};

/** Returns all deduplicated scope names referenced by a permission policy. */
export const extractPolicyScopes = (
  policy: ManagementApiPermissionPolicy
): ManagementApiScopeName[] =>
  deduplicate(normalizeManagementApiPermissionPolicy(policy).flatMap((group) => [...group]));

/**
 * Checks whether `auth.scopes` satisfies `policy`.
 * A token carrying `PredefinedScope.All` (`all`) satisfies every Management API policy.
 */
export const hasManagementApiPermission = (
  auth: WithAuthContext['auth'],
  policy: ManagementApiPermissionPolicy
): boolean => {
  if (auth.scopes.has(PredefinedScope.All)) {
    return true;
  }

  return normalizeManagementApiPermissionPolicy(policy).some((requiredScopes) =>
    requiredScopes.every((scope) => auth.scopes.has(scope))
  );
};

/**
 * Asserts that `auth.scopes` satisfies `policy`, throwing `403 auth.forbidden` with
 * `{ requiredScopes }` otherwise.
 */
export const assertHasManagementApiPermission = (
  auth: WithAuthContext['auth'],
  policy: ManagementApiPermissionPolicy
): void => {
  assertThat(
    hasManagementApiPermission(auth, policy),
    new RequestError(
      { code: 'auth.forbidden', status: 403 },
      { requiredScopes: extractPolicyScopes(policy) }
    )
  );
};

/**
 * Lightweight inline scope guard for cross-domain write switches inside route handlers
 * (e.g. `assertHasScope(ctx.auth, PredefinedScope.All)`). Routes calling this inside a handler
 * should list `403` in `koaGuard({ status: [...] })`.
 */
export const assertHasScope = (
  auth: WithAuthContext['auth'],
  scope: ManagementApiScopeName
): void => {
  assertThat(
    auth.scopes.has(PredefinedScope.All) || auth.scopes.has(scope),
    new RequestError({ code: 'auth.forbidden', status: 403 }, { requiredScopes: [scope] })
  );
};

export const isManagementApiPermissionMiddleware = (
  function_: unknown
): function_ is WithManagementApiPermissionPolicy<IMiddleware> =>
  typeof function_ === 'function' &&
  function_.name === 'managementApiPermissionMiddleware' &&
  has(function_, 'policy');

const freezeAlternative = (
  alternative: ManagementApiPermissionAlternative
): ManagementApiPermissionAlternative => {
  if (typeof alternative === 'string') {
    return alternative;
  }

  const [first, ...rest] = alternative;
  return Object.freeze([first, ...rest] as const);
};

const freezePolicy = (policy: ManagementApiPermissionPolicy): ManagementApiPermissionPolicy => {
  if (typeof policy === 'string') {
    return policy;
  }

  const [first, ...rest] = policy.anyOf;
  return Object.freeze({
    anyOf: Object.freeze([
      freezeAlternative(first),
      ...rest.map((alternative) => freezeAlternative(alternative)),
    ] as const),
  });
};

/**
 * Static route-level Management API permission middleware. Place first on every scoped route
 * (before `koaPagination`, `koaGuard`, and `koaQuotaGuard`) so policy metadata is statically
 * readable by OpenAPI generation, CI checks, and `registerManagementApiPolicyEnforcer`.
 */
export default function koaManagementApiPermission(
  policy: ManagementApiPermissionPolicy
): WithManagementApiPermissionPolicy<MiddlewareType<unknown, { auth: WithAuthContext['auth'] }>> {
  const frozenPolicy = freezePolicy(policy);

  const managementApiPermissionMiddleware: WithManagementApiPermissionPolicy<
    MiddlewareType<unknown, { auth: WithAuthContext['auth'] }>
  > = async (ctx, next) => {
    assertHasManagementApiPermission(ctx.auth, frozenPolicy);
    return next();
  };

  // eslint-disable-next-line @silverhand/fp/no-mutation -- attach static policy metadata for OpenAPI, CI, and router-level enforcer
  managementApiPermissionMiddleware.policy = frozenPolicy;

  return managementApiPermissionMiddleware;
}

/**
 * Registers a router-level Management API policy enforcer immediately after `koaAuth` on
 * `managementRouter`, indexing `router.stack` lazily on the first request so routes mounted after
 * registration cannot be missed.
 *
 * Evaluates both declared `koaManagementApiPermission` policies and the default-`all` fail-closed
 * fallback before any file-level `router.use()`, `koaPagination`, `koaGuard`, `koaQuotaGuard`, or
 * DB lookup executes. Every matched layer for the HTTP method must be satisfied, so overlapping
 * routes (e.g. `GET /configs/oidc/session` vs `/configs/oidc/:keyType`) must declare matching
 * policies. Unmatched requests (`404`, `405`, `OPTIONS`) pass through unchanged.
 */
export const registerManagementApiPolicyEnforcer = <
  StateT,
  ContextT extends { auth: WithAuthContext['auth'] },
>(
  router: Router<StateT, ContextT>
): void => {
  const getRouterIndex = once(() => {
    const ownLayers = new WeakSet<Router.Layer>(router.stack);
    const routePolicyMap = new WeakMap<Router.Layer, ManagementApiPermissionPolicy>();

    for (const layer of router.stack) {
      if (layer.methods.length === 0) {
        continue;
      }

      const permissionMiddleware = layer.stack.find((middleware) =>
        isManagementApiPermissionMiddleware(middleware)
      );

      if (permissionMiddleware) {
        routePolicyMap.set(layer, permissionMiddleware.policy);
      }
    }

    return { ownLayers, routePolicyMap };
  });

  router.use(async (ctx, next) => {
    const { ownLayers, routePolicyMap } = getRouterIndex();
    const matchedRoutes = (ctx.matched ?? []).filter(
      (layer) => layer.methods.includes(ctx.method) && ownLayers.has(layer)
    );

    if (matchedRoutes.length === 0) {
      return next();
    }

    for (const layer of matchedRoutes) {
      const policy = routePolicyMap.get(layer);

      if (policy) {
        assertHasManagementApiPermission(ctx.auth, policy);
      } else {
        assertHasScope(ctx.auth, PredefinedScope.All);
      }
    }

    return next();
  });
};

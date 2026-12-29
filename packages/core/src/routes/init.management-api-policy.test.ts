import { ManagementApiScope, PredefinedScope } from '@logto/schemas';
import Koa from 'koa';
import type Router from 'koa-router';
import Sinon from 'sinon';
import request from 'supertest';
import { z } from 'zod';

import { EnvSet } from '#src/env-set/index.js';
import koaErrorHandler from '#src/middleware/koa-error-handler.js';
import { isGuardMiddleware } from '#src/middleware/koa-guard.js';
import koaI18next from '#src/middleware/koa-i18next.js';
import {
  extractPolicyScopes,
  isKnownManagementApiScope,
  isManagementApiPermissionMiddleware,
  type ManagementApiPermissionPolicy,
  normalizeManagementApiPermissionPolicy,
} from '#src/middleware/koa-management-api-permission.js';
import { isPaginationMiddleware } from '#src/middleware/koa-pagination.js';
import { isQuotaGuardMiddleware } from '#src/middleware/koa-quota-guard.js';
import { resetDevFeaturesEnabled, setDevFeaturesEnabled } from '#src/test-utils/dev-features.js';
import { MockTenant } from '#src/test-utils/tenant.js';

const { jest } = import.meta;

const mockAuthScopes = new Set<string>(['unrecognized:scope']);

const mockAuthMiddleware = async (ctx: { auth?: unknown }, next: () => Promise<void>) => {
  ctx.auth = { type: 'app', id: 'm2m-app', scopes: mockAuthScopes };
  return next();
};

const actualKoaAuth = await import('#src/middleware/koa-auth/index.js');

jest.unstable_mockModule('#src/middleware/koa-auth/index.js', () => ({
  ...actualKoaAuth,
  default: () => mockAuthMiddleware,
}));

const { createRouters } = await import('./init.js');

const getManagementRouter = (tenant: MockTenant) => {
  const managementRouter = createRouters(tenant)[2];

  if (!managementRouter) {
    throw new Error('Expected managementRouter from createRouters()');
  }

  return managementRouter;
};

/**
 * Non-GET endpoints explicitly allowed to accept a `read:*` scope (read-only queries over POST).
 */
const readScopeNonGetAllowlist = new Set<string>(['POST /sign-in-exp/default/check-password']);

// Credential retrieval requires full Management API access even though it uses GET.
const allOnlyGetAllowlist = new Set<string>([
  'GET /configs/test-identifiers',
  'GET /users/:userId/social-connectors/:connectorId/access-token',
]);

/**
 * Allowed scope resource suffixes per route path prefix (first path segment).
 * Prevents copy-paste mistakes such as attaching `read:users` to an `/organizations` route.
 */
const allowedDomainsByFirstSegment: Readonly<Record<string, readonly string[]>> = Object.freeze({
  users: ['users'],
  'dev-retained-users': ['users'],
  organizations: ['organizations'],
  'organization-invitations': ['organizations'],
  'organization-roles': ['organization_roles'],
  'organization-scopes': ['organization_scopes'],
  applications: ['applications'],
  'saml-applications': ['applications'],
  cimd: ['applications'],
  roles: ['roles'],
  resources: ['api_resources'],
  'sign-in-exp': ['sign_in_experience'],
  'account-center': ['sign_in_experience'],
  'custom-phrases': ['sign_in_experience'],
  'custom-profile-fields': ['sign_in_experience'],
  hooks: ['hooks'],
  connectors: ['connectors'],
  'connector-factories': ['connectors'],
  'sso-connectors': ['connectors'],
  'sso-connector-providers': ['connectors'],
  domains: ['tenant_settings'],
  'email-templates': ['tenant_settings'],
  configs: ['tenant_settings'],
  'captcha-provider': ['tenant_settings'],
  'sentinel-activities': ['tenant_settings'],
  'user-assets': ['tenant_settings'],
  secrets: ['tenant_settings'],
  systems: ['tenant_settings'],
  logs: ['logs'],
  dashboard: ['dashboard'],
  'one-time-tokens': ['one_time_tokens'],
  'verification-codes': ['verification_codes'],
  'subject-tokens': ['subject_tokens'],
});

/**
 * Sensitive write/delete/delegation path patterns that MUST remain `all`-only to
 * prevent privilege escalation or unauthorized secret/IdP/code mutation.
 */
const allOnlyWritePathPatterns: readonly RegExp[] = [
  /^\/roles(?:\/|$)/,
  /^\/users\/:userId\/roles(?:\/|$)/,
  /^\/users\/:userId\/personal-access-tokens(?:\/|$)/,
  /^\/users\/:userId\/mfa-verifications(?:\/|$)/,
  /^\/users\/:userId\/identities(?:\/|$)/,
  /^\/users\/:userId\/logto-configs(?:\/|$)/,
  /^\/applications(?:\/|$)/,
  /^\/saml-applications(?:\/|$)/,
  /^\/connectors(?:\/|$)/,
  /^\/sso-connectors(?:\/|$)/,
  /^\/configs\/(?:jwt-customizer|oidc|actions)(?:\/|$)/,
  /^\/sign-in-exp\/default\/custom-ui-assets(?:\/|$)/,
  /^\/logs(?:\/|$)/,
  /^\/organizations\/:id\/applications(?:\/|$)/,
  /^\/organizations\/:id\/users\/(?::userId\/)?roles(?:\/|$)/,
  /^\/organizations\/:id\/jit(?:\/|$)/,
  /^\/organization-invitations(?:\/|$)/,
  /^\/organization-roles(?:\/|$)/,
  /^\/organization-scopes(?:\/|$)/,
];

const getLayerEffectivePolicy = (layer: Router.Layer): ManagementApiPermissionPolicy => {
  const permissionMiddleware = layer.stack.find((middleware) =>
    isManagementApiPermissionMiddleware(middleware)
  );

  return permissionMiddleware ? permissionMiddleware.policy : PredefinedScope.All;
};

const buildConcretePath = (layer: Router.Layer): string => {
  const params = Object.fromEntries(layer.paramNames.map(({ name }) => [name, 'sample-id']));
  return layer.url(params);
};

const assertPermissionMiddlewareOrder = (layer: Router.Layer, permissionIndex: number) => {
  const guardIndex = layer.stack.findIndex((middleware) => isGuardMiddleware(middleware));
  const quotaIndex = layer.stack.findIndex((middleware) => isQuotaGuardMiddleware(middleware));
  const paginationIndex = layer.stack.findIndex((middleware) => isPaginationMiddleware(middleware));

  if (guardIndex >= 0) {
    expect(permissionIndex).toBeLessThan(guardIndex);
  }
  if (quotaIndex >= 0) {
    expect(permissionIndex).toBeLessThan(quotaIndex);
  }
  if (paginationIndex >= 0) {
    expect(permissionIndex).toBeLessThan(paginationIndex);
  }
};

const assertMethodAndDomainInvariants = (
  layer: Router.Layer,
  methods: readonly string[],
  scopeName: string
) => {
  const [action, domain] = scopeName.split(':');
  const [firstSegment = ''] = layer.path.split('/').slice(1);
  const allowedDomains = allowedDomainsByFirstSegment[firstSegment];

  for (const method of methods) {
    const operationKey = `${method} ${layer.path}`;

    if (method === 'GET') {
      expect(action).toBe('read');
    } else if (!readScopeNonGetAllowlist.has(operationKey)) {
      expect(action).not.toBe('read');
    }

    if (method !== 'GET') {
      for (const pattern of allOnlyWritePathPatterns) {
        expect(pattern.test(layer.path)).toBe(false);
      }
    }
  }

  expect(allowedDomains).toBeDefined();
  expect(allowedDomains).toContain(domain);
};

const assertAllOnlyGetAllowlisted = (
  layer: Router.Layer,
  methods: readonly string[],
  policyScopes: readonly string[]
) => {
  if (methods.includes('GET') && policyScopes.includes(PredefinedScope.All)) {
    // Any GET route that stays `all`-only must be explicitly allowlisted so 100% `read:*`
    // GET coverage cannot silently shrink.
    expect({
      path: layer.path,
      allowedAllOnlyGet: allOnlyGetAllowlist.has(`GET ${layer.path}`),
    }).toEqual({
      path: layer.path,
      allowedAllOnlyGet: true,
    });
  }
};

describe.each([false, true])('Management API route policies (isCloud=%s)', (isCloud) => {
  beforeEach(() => {
    Sinon.stub(EnvSet.values, 'isCloud').value(isCloud);
  });

  afterEach(() => {
    Sinon.restore();
    resetDevFeaturesEnabled();
  });

  it.each([false, true])(
    'validates middleware ordering, uniqueness, 100% GET coverage, catalog consistency, overlapping routes, and domain/method invariants (devFeaturesEnabled=%s)',
    (devFeaturesEnabled) => {
      setDevFeaturesEnabled(devFeaturesEnabled);
      const managementRouter = getManagementRouter(new MockTenant());
      const routeLayers = managementRouter.stack.filter((layer) => layer.methods.length > 0);
      const referencedScopes = new Set<string>();

      expect(routeLayers.length).toBeGreaterThan(0);

      for (const layer of routeLayers) {
        const [firstSegment = ''] = layer.path.split('/').slice(1);
        // Every mounted route prefix must be mapped in `allowedDomainsByFirstSegment`
        expect(allowedDomainsByFirstSegment[firstSegment]).toBeDefined();

        const concretePath = buildConcretePath(layer);
        expect(layer.match(concretePath)).toBe(true);

        // Overlapping routes for the same HTTP method (e.g. `/configs/oidc/session` vs `/configs/oidc/:keyType`)
        // must declare identical policies because the enforcer evaluates every matched layer.
        const normalizedPolicy = normalizeManagementApiPermissionPolicy(
          getLayerEffectivePolicy(layer)
        );
        for (const method of layer.methods) {
          const overlappingLayers = routeLayers.filter(
            (candidate) => candidate.methods.includes(method) && candidate.match(concretePath)
          );
          for (const overlappingLayer of overlappingLayers) {
            expect(
              normalizeManagementApiPermissionPolicy(getLayerEffectivePolicy(overlappingLayer))
            ).toEqual(normalizedPolicy);
          }
        }

        const methods = layer.methods.filter((method) => method !== 'HEAD');
        const permissionIndices = layer.stack
          .map((middleware, index) =>
            isManagementApiPermissionMiddleware(middleware) ? index : -1
          )
          .filter((index) => index >= 0);

        // 1. No duplicate permission middleware per route
        expect(permissionIndices.length).toBeLessThanOrEqual(1);

        const permissionIndex = permissionIndices[0];
        if (permissionIndex === undefined) {
          // Every mounted Management API GET route must declare an explicit policy (a `read:*`
          // scope, or an allowlisted `koaManagementApiPermission(PredefinedScope.All)` entry in
          // `allOnlyGetAllowlist` for any future credential-only GET endpoint).
          expect({ path: layer.path, hasGet: methods.includes('GET') }).toEqual({
            path: layer.path,
            hasGet: false,
          });
          continue;
        }

        const permissionMiddleware = layer.stack[permissionIndex];
        if (!permissionMiddleware || !isManagementApiPermissionMiddleware(permissionMiddleware)) {
          throw new Error(`Expected permission middleware at index ${permissionIndex}`);
        }

        // 2. Permission middleware must sit before koaPagination, koaGuard, and koaQuotaGuard
        assertPermissionMiddlewareOrder(layer, permissionIndex);

        const policyScopes = extractPolicyScopes(permissionMiddleware.policy).map(String);
        assertAllOnlyGetAllowlisted(layer, methods, policyScopes);

        for (const scopeName of policyScopes) {
          // 3. Every referenced scope must exist in the built-in catalog
          expect(isKnownManagementApiScope(scopeName)).toBe(true);
          referencedScopes.add(scopeName);

          if (scopeName !== PredefinedScope.All) {
            // 4-6. HTTP method <-> action, sensitive all-only guard, and path prefix <-> domain
            assertMethodAndDomainInvariants(layer, methods, scopeName);
          }
        }
      }

      // 7. Zero orphan scopes in ManagementApiScope catalog
      for (const catalogScope of Object.values<string>(ManagementApiScope)) {
        expect(referencedScopes.has(catalogScope)).toBe(true);
      }
    }
  );

  it('sweeps every mounted route layer × HTTP method to verify 403 rejection before router.use() DB lookups', async () => {
    const validateThirdPartyApplicationById = jest.fn();
    const validateProtectedApplicationById = jest.fn();
    const orgAppsExists = jest.fn();
    const orgUsersExists = jest.fn();

    const tenant = new MockTenant(undefined, undefined, undefined, {
      applications: {
        validateThirdPartyApplicationById,
        validateProtectedApplicationById,
      },
    });
    /* eslint-disable @silverhand/fp/no-mutation -- spy on membership lookups */
    tenant.queries.organizations.relations.apps.exists = orgAppsExists;
    tenant.queries.organizations.relations.users.exists = orgUsersExists;
    /* eslint-enable @silverhand/fp/no-mutation */

    const managementRouter = getManagementRouter(tenant);
    const routeLayers = managementRouter.stack.filter((layer) => layer.methods.length > 0);
    const app = new Koa();
    app.use(koaI18next());
    app.use(koaErrorHandler());
    app.use(managementRouter.routes()).use(managementRouter.allowedMethods());

    const forbiddenBodyGuard = z.object({
      code: z.literal('auth.forbidden'),
      data: z.object({
        requiredScopes: z.array(z.string()).nonempty(),
      }),
    });

    const server = app.listen(0);

    try {
      const client = request(server);

      for (const layer of routeLayers) {
        const concretePath = buildConcretePath(layer);

        for (const method of layer.methods) {
          const requestByMethod: Record<string, (() => request.Test) | undefined> = {
            GET: () => client.get(concretePath),
            HEAD: () => client.head(concretePath),
            POST: () => client.post(concretePath),
            PUT: () => client.put(concretePath),
            PATCH: () => client.patch(concretePath),
            DELETE: () => client.delete(concretePath),
          };
          const buildRequest = requestByMethod[method];
          if (!buildRequest) {
            throw new Error(`Unsupported HTTP method in router stack: ${method}`);
          }

          // eslint-disable-next-line no-await-in-loop -- sequential loopback sweep keeps socket count to 1
          const response = await buildRequest();

          expect(response.status).toBe(403);
          if (method !== 'HEAD') {
            expect(forbiddenBodyGuard.safeParse(response.body).success).toBe(true);
          }
        }
      }

      expect(validateThirdPartyApplicationById).not.toHaveBeenCalled();
      expect(validateProtectedApplicationById).not.toHaveBeenCalled();
      expect(orgAppsExists).not.toHaveBeenCalled();
      expect(orgUsersExists).not.toHaveBeenCalled();

      // OPTIONS and unknown paths fall through instead of 403
      const optionsResponse = await client.options('/users');
      expect(optionsResponse.status).toBe(200);

      const notFoundResponse = await client.get('/definitely-not-a-route');
      expect(notFoundResponse.status).toBe(404);
    } finally {
      server.close();
    }
  });
});

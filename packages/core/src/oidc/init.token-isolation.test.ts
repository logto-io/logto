import { ReservedResource } from '@logto/core-kit';
import { defaultTenantId } from '@logto/schemas';
import { errors } from 'oidc-provider';

import { MockTenant } from '#src/test-utils/tenant.js';

import { consentAuthorizationRoutes } from './init.js';
import {
  accountId,
  cimdClientId,
  createIsolatedTenant,
  createProvider,
  firstPartyClientId,
  indicator,
  orgAuthScope,
  organizationId,
  registeredClientId,
  resolveScope,
  type ContextOptions,
} from './init.token-isolation.test-utils.js';

const userConsent = {
  tenantId: defaultTenantId,
  applicationId: registeredClientId,
  userId: accountId,
  createdAt: 0,
  resourceScopes: { [indicator]: ['global:billing'] },
};

const setupEmptyOrgConsent = () => {
  const { tenant, findConsent } = createIsolatedTenant({ isThirdParty: true });
  findConsent.mockResolvedValue({
    tenantId: defaultTenantId,
    applicationId: registeredClientId,
    organizationId,
    userId: accountId,
    resourceScopes: {},
    organizationScopes: [],
  });
  const resolve = async (options: Omit<ContextOptions, 'clientId'>) =>
    resolveScope(createProvider(tenant), { clientId: registeredClientId, ...options });
  return { resolve, findConsent };
};

const setupRegistered = () => {
  const mocks = createIsolatedTenant({ isThirdParty: true });
  const provider = createProvider(mocks.tenant);
  const resolve = async (
    options: Omit<ContextOptions, 'clientId'>,
    resourceIndicator = indicator
  ) => resolveScope(provider, { clientId: registeredClientId, ...options }, resourceIndicator);
  return { ...mocks, provider, resolve };
};

const setupCimd = () => {
  const mocks = createIsolatedTenant({ isThirdParty: true });
  const provider = createProvider(mocks.tenant, true);
  const resolve = async (
    options: Omit<ContextOptions, 'clientId'>,
    resourceIndicator = indicator
  ) => resolveScope(provider, { clientId: cimdClientId, ...options }, resourceIndicator);
  return { ...mocks, resolve };
};

describe('getResourceServerInfo token-route context isolation', () => {
  it('pins the four consent/authorization route names against the provider router', () => {
    const provider = createProvider(new MockTenant());
    // `Provider#pathFor` is a runtime method on oidc-provider missing from `@types/oidc-provider`.
    const pathFor: unknown = Reflect.get(provider, 'pathFor');
    expect(typeof pathFor).toBe('function');

    expect([...consentAuthorizationRoutes].slice().sort()).toEqual([
      'authorization',
      'code_verification',
      'device_resume',
      'resume',
    ]);

    for (const route of consentAuthorizationRoutes) {
      expect(() =>
        (pathFor as (name: string, options?: Record<string, string>) => string).call(
          provider,
          route,
          { uid: 'uid' }
        )
      ).not.toThrow();
    }
  });

  describe.each([
    { label: 'registered third-party app', clientId: registeredClientId, isCimd: false },
    { label: 'CIMD client', clientId: cimdClientId, isCimd: true },
  ])('$label', ({ clientId, isCimd }) => {
    const setup = () => {
      const mocks = createIsolatedTenant({ isThirdParty: true });
      mocks.findUserConsent.mockResolvedValue(userConsent);
      const provider = createProvider(mocks.tenant, isCimd);
      const resolve = async (
        options: Omit<ContextOptions, 'clientId'>,
        resourceIndicator = indicator
      ) => resolveScope(provider, { clientId, ...options }, resourceIndicator);
      return { ...mocks, provider, resolve };
    };

    it('Case 1: isolates personal API scopes on token route (omits org roles & org config)', async () => {
      const ctx = setup();
      expect(await ctx.resolve({ route: 'token' })).toBe('global:billing');
      expect(ctx.findUserScopesForResourceIndicator).toHaveBeenCalledWith(accountId, indicator);
      expect(ctx.getUserResourceScopes).not.toHaveBeenCalled();
      expect(ctx.findConsent).not.toHaveBeenCalled();
      if (isCimd) {
        expect(ctx.findUserConsent).not.toHaveBeenCalled();
        expect(ctx.findApplicationById).not.toHaveBeenCalled();
        expect(ctx.tenant.queries.cimd.organizationResourceScopes.findAll).not.toHaveBeenCalled();
      } else {
        expect(ctx.findUserConsent).toHaveBeenCalledWith(clientId, accountId);
        expect(ctx.getApplicationUserConsentOrganizationResourceScopes).not.toHaveBeenCalled();
      }
    });

    it('Case 2: isolates org API scopes on token route (omits personal global roles & personal config)', async () => {
      const ctx = setup();
      expect(await ctx.resolve({ route: 'token', organizationId })).toBe('org:doc');
      expect(ctx.getUserResourceScopes).toHaveBeenCalledWith(accountId, indicator, organizationId);
      expect(ctx.findUserScopesForResourceIndicator).not.toHaveBeenCalled();
      expect(ctx.findUserConsent).not.toHaveBeenCalled();
      if (isCimd) {
        expect(ctx.findApplicationById).not.toHaveBeenCalled();
        expect(ctx.tenant.queries.cimd.resourceScopes.findAll).not.toHaveBeenCalled();
        expect(ctx.findConsent).not.toHaveBeenCalled();
      } else {
        expect(ctx.getApplicationUserConsentResourceScopes).not.toHaveBeenCalled();
        expect(ctx.findConsent).toHaveBeenCalledWith(clientId, accountId, organizationId);
      }
    });

    it.each([undefined, organizationId])(
      'Case 4: returns empty scope for ReservedResource.Organization on token route (organizationId=%s)',
      async (orgId) => {
        const { resolve, findApplicationById, findAllOrgScopes, findConsent } = setup();

        expect(
          await resolve({ route: 'token', organizationId: orgId }, ReservedResource.Organization)
        ).toBe('');
        expect(findAllOrgScopes).not.toHaveBeenCalled();
        expect(findConsent).not.toHaveBeenCalled();
        if (isCimd) {
          expect(findApplicationById).not.toHaveBeenCalled();
        }
      }
    );

    it.each(['pushed_authorization_request', 'device_authorization'])(
      'safely falls into isolated mode on %s without throwing for valid resources',
      async (route) => {
        const { resolve } = setup();
        const options = { route, withAccount: false };

        expect(await resolve(options)).toBe('');
        expect(await resolve(options, ReservedResource.Organization)).toBe('');
        await expect(resolve(options, 'https://unknown.example.com')).rejects.toThrow(
          errors.InvalidTarget
        );
      }
    );

    it('fails closed into isolated mode when route is missing or unrecognized', async () => {
      const { resolve } = setup();

      expect(await resolve({ route: '' })).toBe('global:billing');
      expect(await resolve({ route: 'unexpected_route' })).toBe('global:billing');
    });
  });

  it('limits user tokens to approvals for this API that roles and app settings still allow', async () => {
    const { resolve, findUserConsent } = setupRegistered();
    expect(await resolve({ route: 'token' })).toBe('');

    findUserConsent.mockResolvedValue({ ...userConsent, resourceScopes: {} });
    expect(await resolve({ route: 'token' })).toBe('');

    findUserConsent.mockResolvedValue({
      ...userConsent,
      resourceScopes: {
        [indicator]: ['global:only'],
        'https://other.example.com': ['global:billing'],
      },
    });
    expect(await resolve({ route: 'token' })).toBe('');

    findUserConsent.mockResolvedValue({
      ...userConsent,
      resourceScopes: { [indicator]: ['global:billing', 'global:only', 'org:only'] },
    });
    expect(await resolve({ route: 'token' })).toBe('global:billing');
  });

  it('keeps first-party application behavior unchanged on token and authorization routes', async () => {
    const {
      tenant,
      findUserScopesForResourceIndicator,
      findAllOrgScopes,
      findConsent,
      findUserConsent,
    } = createIsolatedTenant({ isThirdParty: false });
    const provider = createProvider(tenant);
    const resolve = async (options: Omit<ContextOptions, 'clientId'>, target = indicator) =>
      resolveScope(provider, { clientId: firstPartyClientId, ...options }, target);

    expect(await resolve({ route: 'token' })).toBe('global:billing org:doc');
    expect(await resolve({ route: 'token', organizationId })).toBe('global:billing org:doc');
    expect(await resolve({ route: 'authorization', organizationId })).toBe(
      'global:billing org:doc'
    );
    expect(await resolve({ route: 'token' }, ReservedResource.Organization)).toBe('invite:member');
    expect(findUserScopesForResourceIndicator).toHaveBeenCalledWith(
      accountId,
      indicator,
      true,
      undefined
    );
    expect(findUserScopesForResourceIndicator).toHaveBeenCalledWith(
      accountId,
      indicator,
      true,
      organizationId
    );
    expect(findAllOrgScopes).toHaveBeenCalledTimes(1);
    expect(findConsent).not.toHaveBeenCalled();
    expect(findUserConsent).not.toHaveBeenCalled();
  });

  describe('untrimmed consent-stage organization candidates (registered third-party app)', () => {
    it.each([...consentAuthorizationRoutes])(
      'offers every app-enabled personal and org API scope without live roles on %s',
      async (route) => {
        const { resolve, findUserScopesForResourceIndicator, getUserResourceScopes } =
          setupRegistered();

        // `org:only` is personal config without a global role and `global:only` is org config
        // without an org role; both are offered because candidates follow the app configuration.
        const scopes = await Promise.all(
          [undefined, organizationId].map(async (organizationIdOption) =>
            resolve({
              route,
              scope: orgAuthScope,
              organizationId: organizationIdOption,
            })
          )
        );
        expect(scopes).toEqual([
          'global:billing org:only org:doc org:doc_b global:only',
          'global:billing org:only org:doc org:doc_b global:only',
        ]);

        expect(findUserScopesForResourceIndicator).not.toHaveBeenCalled();
        expect(getUserResourceScopes).not.toHaveBeenCalled();
      }
    );

    it('offers only app-enabled personal scopes when UserScope.Organizations is missing, even with organization_id', async () => {
      const {
        resolve,
        findUserScopesForResourceIndicator,
        getApplicationUserConsentOrganizationResourceScopes,
      } = setupRegistered();

      expect(await resolve({ route: 'authorization', scope: 'openid profile' })).toBe(
        'global:billing org:only'
      );
      expect(
        await resolve({ route: 'authorization', scope: 'openid profile', organizationId })
      ).toBe('global:billing org:only');
      expect(
        await resolve(
          { route: 'authorization', scope: 'openid profile', organizationId },
          ReservedResource.Organization
        )
      ).toBe('');
      expect(findUserScopesForResourceIndicator).not.toHaveBeenCalled();
      expect(getApplicationUserConsentOrganizationResourceScopes).not.toHaveBeenCalled();
    });

    it('offers app-enabled organization scopes for ReservedResource.Organization without listing all tenant scopes', async () => {
      const { resolve, findAllOrgScopes } = setupRegistered();

      expect(
        await resolve({ route: 'resume', scope: orgAuthScope }, ReservedResource.Organization)
      ).toBe('invite:member');
      expect(findAllOrgScopes).not.toHaveBeenCalled();
    });

    it('keeps token routes isolated and trimmed by live organization roles', async () => {
      const { resolve, getUserResourceScopes } = setupRegistered();

      expect(await resolve({ route: 'token', organizationId, scope: orgAuthScope })).toBe(
        'org:doc'
      );
      expect(getUserResourceScopes).toHaveBeenCalledWith(accountId, indicator, organizationId);
    });
  });

  describe('consent-stage candidates (CIMD client)', () => {
    it('unions personal and organization scopes trimmed by live roles without cross-multiplying', async () => {
      const { resolve, findUserScopesForResourceIndicator, getUserResourceScopes } = setupCimd();

      // `global:only` and `org:only` are excluded (no cross-multiplication).
      expect(await resolve({ route: 'authorization', scope: orgAuthScope })).toBe(
        'global:billing org:doc org:doc_b'
      );
      expect(await resolve({ route: 'authorization', organizationId, scope: orgAuthScope })).toBe(
        'global:billing org:doc'
      );
      expect(
        await resolve({ route: 'authorization', withAccount: false, scope: orgAuthScope })
      ).toBe('');
      expect(await resolve({ route: 'authorization' }, ReservedResource.Organization)).toBe(
        'invite:member'
      );
      expect(findUserScopesForResourceIndicator).toHaveBeenCalledWith(accountId, indicator);
      expect(getUserResourceScopes).toHaveBeenCalledWith(accountId, indicator, undefined);
      expect(getUserResourceScopes).toHaveBeenCalledWith(accountId, indicator, organizationId);
    });

    it('skips org API scopes on consent routes without UserScope.Organizations', async () => {
      const { resolve, getUserResourceScopes } = setupCimd();

      expect(await resolve({ route: 'authorization', scope: 'openid profile' })).toBe(
        'global:billing'
      );
      expect(await resolve({ route: 'resume', scope: 'openid profile' })).toBe('global:billing');
      expect(getUserResourceScopes).not.toHaveBeenCalled();
    });
  });

  describe('per-organization consented resource scopes', () => {
    it('narrows token-route org API scopes via findConsent', async () => {
      const { resolve, findConsent } = setupEmptyOrgConsent();

      expect(await resolve({ route: 'token', organizationId })).toBe('');
      expect(findConsent).toHaveBeenCalledWith(registeredClientId, accountId, organizationId);
    });
  });
});

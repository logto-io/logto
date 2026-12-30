import { ReservedResource } from '@logto/core-kit';
import { defaultTenantId } from '@logto/schemas';
import { errors } from 'oidc-provider';

import { resetDevFeaturesEnabled, setDevFeaturesEnabled } from '#src/test-utils/dev-features.js';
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

const { jest } = import.meta;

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
  setDevFeaturesEnabled(true);
  const mocks = createIsolatedTenant({ isThirdParty: true });
  const provider = createProvider(mocks.tenant);
  const resolve = async (
    options: Omit<ContextOptions, 'clientId'>,
    resourceIndicator = indicator
  ) => resolveScope(provider, { clientId: registeredClientId, ...options }, resourceIndicator);
  return { ...mocks, provider, resolve };
};

describe('getResourceServerInfo token-route context isolation', () => {
  afterEach(() => {
    resetDevFeaturesEnabled();
  });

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

    it('computes consent-stage per-context union without cross-multiplying (with and without organization_id)', async () => {
      // Registered apps keep the role-trimmed consent-stage candidates only with dev features off.
      setDevFeaturesEnabled(isCimd);
      const { resolve, findUserScopesForResourceIndicator, getUserResourceScopes } = setup();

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

    it('narrows org roles to consented orgs on post-consent resume and repeat org-scoped auth (registered only)', async () => {
      setDevFeaturesEnabled(isCimd);
      const { provider, resolve, findOrganizationIds, getUserResourceScopes } = setup();
      findOrganizationIds.mockResolvedValue([organizationId]);
      const mockGrantScope = (scope: string) =>
        jest.spyOn(provider.Grant, 'find').mockResolvedValueOnce({
          getOIDCScope: () => scope,
        } as Awaited<ReturnType<typeof provider.Grant.find>>);

      const resumeScope = await resolve({
        route: 'resume',
        hasConsentResult: true,
        scope: orgAuthScope,
      });

      mockGrantScope(orgAuthScope);
      findOrganizationIds.mockResolvedValueOnce([]);
      const repeatOrgAuthScope = await resolve({
        route: 'authorization',
        sessionGrantId: 'grant_1',
        scope: orgAuthScope,
      });

      // Existing Grant lacking `UserScope.Organizations` must still query all orgs for the org picker.
      mockGrantScope('openid profile');
      const personalGrantAuthScope = await resolve({
        route: 'authorization',
        sessionGrantId: 'grant_2',
        scope: orgAuthScope,
      });

      if (isCimd) {
        expect(findOrganizationIds).not.toHaveBeenCalled();
        expect(resumeScope).toBe('global:billing org:doc org:doc_b');
        expect(repeatOrgAuthScope).toBe('global:billing org:doc org:doc_b');
      } else {
        expect(findOrganizationIds).toHaveBeenCalledTimes(2);
        expect(getUserResourceScopes).toHaveBeenCalledWith(accountId, indicator, [organizationId]);
        expect(resumeScope).toBe('global:billing org:doc');
        expect(repeatOrgAuthScope).toBe('global:billing');
      }
      expect(personalGrantAuthScope).toBe('global:billing org:doc org:doc_b');
    });

    it('skips org API scopes and Grant lookups on consent routes without UserScope.Organizations', async () => {
      // Registered apps keep the role-trimmed consent-stage candidates only with dev features off.
      setDevFeaturesEnabled(isCimd);
      const { provider, resolve, findOrganizationIds, getUserResourceScopes } = setup();
      findOrganizationIds.mockResolvedValue([organizationId]);
      const grantFindSpy = jest.spyOn(provider.Grant, 'find');

      expect(await resolve({ route: 'authorization', scope: 'openid profile' })).toBe(
        'global:billing'
      );
      expect(
        await resolve({
          route: 'authorization',
          scope: 'openid profile',
          sessionGrantId: 'grant_1',
        })
      ).toBe('global:billing');
      expect(
        await resolve({ route: 'resume', hasConsentResult: true, scope: 'openid profile' })
      ).toBe('global:billing');
      expect(grantFindSpy).not.toHaveBeenCalled();
      expect(findOrganizationIds).not.toHaveBeenCalled();
      expect(getUserResourceScopes).not.toHaveBeenCalled();
    });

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

  it('keeps user scopes for an existing Grant without user consent when dev features are disabled', async () => {
    const { resolve, findUserConsent } = setupRegistered();
    setDevFeaturesEnabled(false);
    expect(await resolve({ route: 'token' })).toBe('global:billing');
    expect(findUserConsent).not.toHaveBeenCalled();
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
        const {
          provider,
          resolve,
          findUserScopesForResourceIndicator,
          getUserResourceScopes,
          findOrganizationIds,
        } = setupRegistered();
        const grantFindSpy = jest.spyOn(provider.Grant, 'find');

        // `org:only` is personal config without a global role and `global:only` is org config
        // without an org role; both are offered because candidates follow the app configuration.
        const scopes = await Promise.all(
          [undefined, organizationId].map(async (organizationIdOption) =>
            resolve({
              route,
              scope: orgAuthScope,
              organizationId: organizationIdOption,
              hasConsentResult: true,
              sessionGrantId: 'grant_1',
            })
          )
        );
        expect(scopes).toEqual([
          'global:billing org:only org:doc org:doc_b global:only',
          'global:billing org:only org:doc org:doc_b global:only',
        ]);

        expect(findUserScopesForResourceIndicator).not.toHaveBeenCalled();
        expect(getUserResourceScopes).not.toHaveBeenCalled();
        expect(findOrganizationIds).not.toHaveBeenCalled();
        expect(grantFindSpy).not.toHaveBeenCalled();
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

    it('keeps CIMD consent-stage candidates trimmed by live organization roles', async () => {
      setDevFeaturesEnabled(true);
      const { tenant, getUserResourceScopes } = createIsolatedTenant({ isThirdParty: true });

      expect(
        await resolveScope(createProvider(tenant, true), {
          clientId: cimdClientId,
          route: 'authorization',
          scope: orgAuthScope,
        })
      ).toBe('global:billing org:doc org:doc_b');
      expect(getUserResourceScopes).toHaveBeenCalledWith(accountId, indicator, undefined);
    });
  });

  describe('per-organization consented resource scopes', () => {
    it('narrows token-route org API scopes via findConsent', async () => {
      setDevFeaturesEnabled(true);
      const { resolve, findConsent } = setupEmptyOrgConsent();

      expect(await resolve({ route: 'token', organizationId })).toBe('');
      expect(findConsent).toHaveBeenCalledWith(registeredClientId, accountId, organizationId);
    });

    it('skips per-org consent enforcement when dev features are disabled', async () => {
      setDevFeaturesEnabled(false);
      const { resolve, findConsent } = setupEmptyOrgConsent();

      expect(await resolve({ route: 'token', organizationId })).toBe('org:doc');
      expect(findConsent).not.toHaveBeenCalled();
    });
  });
});

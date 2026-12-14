import { ReservedResource } from '@logto/core-kit';
import {
  defaultTenantId,
  type OrganizationScope,
  type Resource,
  type ResourceScopeEntity,
  type Scope,
} from '@logto/schemas';

import { mockResource } from '#src/__mocks__/index.js';
import { EnvSet } from '#src/env-set/index.js';
import { resetDevFeaturesEnabled, setDevFeaturesEnabled } from '#src/test-utils/dev-features.js';
import { mockEnvSet } from '#src/test-utils/env-set.js';
import { MockTenant } from '#src/test-utils/tenant.js';

import { filterAndParseMissingResourceScopes } from './utils.js';

const { jest } = import.meta;

class MockCimdEnvSet extends EnvSet {
  override get oidc(): EnvSet['oidc'] {
    return { ...mockEnvSet.oidc, cimdEnabled: true };
  }
}

describe('filterAndParseMissingResourceScopes', () => {
  const cimdEnvSet = new MockCimdEnvSet(defaultTenantId, EnvSet.values.dbUrl);

  afterEach(() => {
    resetDevFeaturesEnabled();
  });

  const indicator = 'https://api.notes.com';
  const apiResource: Resource = { ...mockResource, id: 'resource_1', name: 'Notes API', indicator };
  const buildScope = (id: string, name: string): Scope => ({
    tenantId: 'default',
    id,
    resourceId: apiResource.id,
    name,
    description: null,
    createdAt: 0,
  });
  const globalOnlyScope = buildScope('scope_global', 'global:billing');
  const orgApiScope = buildScope('scope_org_api', 'org:doc');
  const orgScope: OrganizationScope = {
    tenantId: 'default',
    id: 'org_scope_1',
    name: 'invite:member',
    description: null,
  };
  const unconfiguredOrgScope: OrganizationScope = {
    tenantId: 'default',
    id: 'org_scope_2',
    name: 'org:admin',
    description: null,
  };

  const setupTenant = (orgRoleScopes: readonly ResourceScopeEntity[] = []) => {
    const findResourceByIndicator = jest.fn(async (target: string) =>
      target === indicator ? apiResource : null
    );
    const findApplicationById = jest.fn().mockResolvedValue({ isThirdParty: true });
    const findUserScopesForResourceIndicator = jest.fn().mockResolvedValue([globalOnlyScope]);
    const getUserResourceScopes = jest.fn().mockResolvedValue(orgRoleScopes);
    const findAllOrgScopes = jest.fn().mockResolvedValue([2, [orgScope, unconfiguredOrgScope]]);
    const scopesByName = new Map([
      [globalOnlyScope.name, globalOnlyScope],
      [orgApiScope.name, orgApiScope],
    ]);

    const tenant = new MockTenant(
      undefined,
      {
        resources: { findResourceByIndicator },
        scopes: {
          findScopeByNameAndResourceId: jest.fn(
            async (name: string) => scopesByName.get(name) ?? null
          ),
        },
        applications: { findApplicationById },
        cimd: {
          resourceScopes: {
            insert: jest.fn(),
            findAll: jest.fn().mockResolvedValue([globalOnlyScope]),
            delete: jest.fn(),
          },
          organizationResourceScopes: {
            insert: jest.fn(),
            findAll: jest.fn().mockResolvedValue([globalOnlyScope, orgApiScope]),
            delete: jest.fn(),
          },
          organizationScopes: {
            insert: jest.fn(),
            findAll: jest.fn().mockResolvedValue([orgScope]),
            delete: jest.fn(),
          },
        },
      },
      undefined,
      {
        users: { findUserScopesForResourceIndicator },
        applications: {
          getApplicationUserConsentResourceScopes: jest
            .fn()
            .mockResolvedValue([{ resource: apiResource, scopes: [globalOnlyScope] }]),
          getApplicationUserConsentOrganizationResourceScopes: jest
            .fn()
            .mockResolvedValue([{ resource: apiResource, scopes: [globalOnlyScope, orgApiScope] }]),
          getApplicationUserConsentOrganizationScopes: jest.fn().mockResolvedValue([orgScope]),
        },
      }
    );

    jest.spyOn(tenant.queries.organizations.scopes, 'findAll').mockImplementation(findAllOrgScopes);
    jest
      .spyOn(tenant.queries.organizations.relations.usersRoles, 'getUserResourceScopes')
      .mockImplementation(getUserResourceScopes);

    return {
      tenant,
      findResourceByIndicator,
      findApplicationById,
      findUserScopesForResourceIndicator,
      getUserResourceScopes,
      findAllOrgScopes,
    };
  };

  describe.each([
    { label: 'registered third-party app', applicationId: 'third_party_app_id', isCimd: false },
    {
      label: 'CIMD client',
      applicationId: 'https://client.example.com/metadata.json',
      isCimd: true,
    },
  ])('$label', ({ applicationId, isCimd }) => {
    it('resolves per-org API scopes from org roles only and excludes global-only scopes', async () => {
      const mocks = setupTenant([
        {
          id: orgApiScope.id,
          name: orgApiScope.name,
          resource: { id: apiResource.id, name: apiResource.name },
        },
      ]);

      const result = await filterAndParseMissingResourceScopes({
        resourceScopes: { [indicator]: [globalOnlyScope.name, orgApiScope.name] },
        envSet: isCimd ? cimdEnvSet : mocks.tenant.envSet,
        queries: mocks.tenant.queries,
        libraries: mocks.tenant.libraries,
        userId: 'alice',
        applicationId,
        organizationId: 'org_a',
      });

      expect(result.map(({ scopes }) => scopes.map(({ name }) => name))).toEqual([
        [orgApiScope.name],
      ]);
      expect(mocks.getUserResourceScopes).toHaveBeenCalledWith('alice', indicator, 'org_a');
      expect(mocks.findUserScopesForResourceIndicator).not.toHaveBeenCalled();
      if (isCimd) {
        expect(mocks.findApplicationById).not.toHaveBeenCalled();
      }
    });

    it('keeps personal global-role resolution when organizationId is omitted', async () => {
      // Registered apps resolve personal scopes by global roles only with dev features off.
      setDevFeaturesEnabled(isCimd);
      const mocks = setupTenant();

      const result = await filterAndParseMissingResourceScopes({
        resourceScopes: { [indicator]: [globalOnlyScope.name, orgApiScope.name] },
        envSet: isCimd ? cimdEnvSet : mocks.tenant.envSet,
        queries: mocks.tenant.queries,
        libraries: mocks.tenant.libraries,
        userId: 'alice',
        applicationId,
      });

      expect(result.map(({ scopes }) => scopes.map(({ name }) => name))).toEqual([
        [globalOnlyScope.name],
      ]);
      expect(mocks.findUserScopesForResourceIndicator).toHaveBeenCalledWith(
        'alice',
        indicator,
        false,
        undefined
      );
      expect(mocks.getUserResourceScopes).not.toHaveBeenCalled();
    });

    it.each([undefined, 'org_a'])(
      'preserves ReservedResource.Organization short-circuit without querying resources (organizationId=%s)',
      async (orgId) => {
        const mocks = setupTenant();

        const result = await filterAndParseMissingResourceScopes({
          resourceScopes: {
            [ReservedResource.Organization]: [orgScope.name, unconfiguredOrgScope.name],
          },
          envSet: isCimd ? cimdEnvSet : mocks.tenant.envSet,
          queries: mocks.tenant.queries,
          libraries: mocks.tenant.libraries,
          userId: 'alice',
          applicationId,
          organizationId: orgId,
        });

        expect(result.map(({ scopes }) => scopes.map(({ name }) => name))).toEqual([
          [orgScope.name],
        ]);
        expect(mocks.findAllOrgScopes).toHaveBeenCalled();
        expect(mocks.getUserResourceScopes).not.toHaveBeenCalled();
        expect(mocks.findResourceByIndicator).not.toHaveBeenCalled();
      }
    );
  });

  it('lists registered personal API scopes by the app personal configuration without global roles', async () => {
    setDevFeaturesEnabled(true);
    const mocks = setupTenant();
    mocks.findUserScopesForResourceIndicator.mockResolvedValue([]);

    const result = await filterAndParseMissingResourceScopes({
      resourceScopes: { [indicator]: [globalOnlyScope.name, orgApiScope.name] },
      envSet: mocks.tenant.envSet,
      queries: mocks.tenant.queries,
      libraries: mocks.tenant.libraries,
      userId: 'alice',
      applicationId: 'third_party_app_id',
    });

    // `global:billing` is the personal configuration; `org:doc` is only enabled at org level.
    expect(result.map(({ scopes }) => scopes.map(({ name }) => name))).toEqual([
      [globalOnlyScope.name],
    ]);
    expect(mocks.findUserScopesForResourceIndicator).not.toHaveBeenCalled();
  });
});

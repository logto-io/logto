/* eslint-disable max-lines -- Scope resolver tests share fixtures and mock factories in one file. */
import { ReservedResource } from '@logto/core-kit';
import {
  defaultTenantId,
  type ApplicationUserConsentOrganization,
  type OrganizationScope,
  type ResourceScopeEntity,
  type Scope,
} from '@logto/schemas';
import { type Nullable } from '@silverhand/essentials';
import { type Provider } from 'oidc-provider';

import { EnvSet } from '#src/env-set/index.js';
import { resetDevFeaturesEnabled, setDevFeaturesEnabled } from '#src/test-utils/dev-features.js';
import { mockEnvSet } from '#src/test-utils/env-set.js';
import { MockTenant } from '#src/test-utils/tenant.js';

import {
  resolveIssuableOrganizationScopes,
  resolveIssuableResourceScopes,
  resolveOrganizationConsentedResourceScopes,
  resolveOrganizationConsentedScopes,
} from './resolve-issuable-scopes.js';

const { jest } = import.meta;

type Grant = InstanceType<Provider['Grant']>;

const indicator = 'https://api.notes.com';
const registeredClientId = 'third_party_app_id';
const cimdClientId = 'https://client.example.com/client-metadata.json';
const userId = 'alice';
const organizationId = 'org_a';

class MockCimdEnvSet extends EnvSet {
  override get oidc(): EnvSet['oidc'] {
    return { ...mockEnvSet.oidc, cimdEnabled: true };
  }
}

const cimdEnvSet = new MockCimdEnvSet(defaultTenantId, EnvSet.values.dbUrl);

const buildScope = (id: string, name: string): Scope => ({
  tenantId: defaultTenantId,
  id,
  resourceId: 'resource_1',
  name,
  description: null,
  createdAt: 0,
});

const buildResourceScope = (id: string, name: string): ResourceScopeEntity => ({
  id,
  name,
  resource: { id: 'resource_1', name: 'Notes API' },
});

const buildOrganizationScope = (id: string, name: string): OrganizationScope => ({
  tenantId: defaultTenantId,
  id,
  name,
  description: null,
});

const personalReadScope = buildScope('scope_personal_read', 'global:read');
const personalWriteScope = buildScope('scope_personal_write', 'global:write');
const orgApiReadScope = buildScope('scope_org_api_read', 'org:read');
const orgApiWriteScope = buildScope('scope_org_api_write', 'org:write');
const inviteMemberOrgScope = buildOrganizationScope('org_scope_invite', 'invite:member');
const manageBillingOrgScope = buildOrganizationScope('org_scope_billing', 'manage:billing');
const auditLogOrgScope = buildOrganizationScope('org_scope_audit', 'audit:log');

const createMockGrant = (resourceScopes: Record<string, string>) => {
  const getResourceScope = jest.fn((resource: string) => resourceScopes[resource] ?? '');
  const grant = { getResourceScope } as unknown as Grant;
  return { grant, getResourceScope };
};

const createMocks = ({
  personalRoleScopes = [personalReadScope, personalWriteScope],
  orgApiRoleScopes = [
    buildResourceScope(orgApiReadScope.id, orgApiReadScope.name),
    buildResourceScope(orgApiWriteScope.id, orgApiWriteScope.name),
  ],
  orgRoleScopes = [inviteMemberOrgScope, manageBillingOrgScope, auditLogOrgScope],
  enabledPersonalScopes = [personalReadScope, personalWriteScope],
  enabledOrgApiScopes = [orgApiReadScope, orgApiWriteScope],
  enabledOrgScopes = [inviteMemberOrgScope, manageBillingOrgScope],
}: {
  personalRoleScopes?: readonly Scope[];
  orgApiRoleScopes?: readonly ResourceScopeEntity[];
  orgRoleScopes?: readonly OrganizationScope[];
  enabledPersonalScopes?: readonly Scope[];
  enabledOrgApiScopes?: readonly Scope[];
  enabledOrgScopes?: readonly OrganizationScope[];
} = {}) => {
  const findUserScopesForResourceIndicator = jest.fn().mockResolvedValue(personalRoleScopes);
  const getUserResourceScopes = jest.fn().mockResolvedValue(orgApiRoleScopes);
  const getUserScopes = jest.fn().mockResolvedValue(orgRoleScopes);
  const getApplicationUserConsentResourceScopes = jest
    .fn()
    .mockResolvedValue([{ resource: { indicator }, scopes: enabledPersonalScopes }]);
  const getApplicationUserConsentOrganizationResourceScopes = jest
    .fn()
    .mockResolvedValue([{ resource: { indicator }, scopes: enabledOrgApiScopes }]);
  const getApplicationUserConsentOrganizationScopes = jest.fn().mockResolvedValue(enabledOrgScopes);
  const findAllCimdResourceScopes = jest.fn().mockResolvedValue(enabledPersonalScopes);
  const findAllCimdOrganizationResourceScopes = jest.fn().mockResolvedValue(enabledOrgApiScopes);
  const findAllCimdOrganizationScopes = jest.fn().mockResolvedValue(enabledOrgScopes);

  const tenant = new MockTenant(
    undefined,
    {
      cimd: {
        resourceScopes: {
          insert: jest.fn(),
          findAll: findAllCimdResourceScopes,
          delete: jest.fn(),
        },
        organizationResourceScopes: {
          insert: jest.fn(),
          findAll: findAllCimdOrganizationResourceScopes,
          delete: jest.fn(),
        },
        organizationScopes: {
          insert: jest.fn(),
          findAll: findAllCimdOrganizationScopes,
          delete: jest.fn(),
        },
      },
    },
    undefined,
    {
      users: { findUserScopesForResourceIndicator },
      applications: {
        getApplicationUserConsentResourceScopes,
        getApplicationUserConsentOrganizationResourceScopes,
        getApplicationUserConsentOrganizationScopes,
      },
    }
  );

  jest
    .spyOn(tenant.queries.organizations.relations.usersRoles, 'getUserResourceScopes')
    .mockImplementation(getUserResourceScopes);
  jest
    .spyOn(tenant.queries.organizations.relations.usersRoles, 'getUserScopes')
    .mockImplementation(getUserScopes);

  return {
    tenant,
    findUserScopesForResourceIndicator,
    getUserResourceScopes,
    getUserScopes,
    getApplicationUserConsentResourceScopes,
    getApplicationUserConsentOrganizationResourceScopes,
    getApplicationUserConsentOrganizationScopes,
    findAllCimdResourceScopes,
    findAllCimdOrganizationResourceScopes,
    findAllCimdOrganizationScopes,
  };
};

const createConsentMocks = (
  row: Nullable<Pick<ApplicationUserConsentOrganization, 'resourceScopes' | 'organizationScopes'>>
) => {
  const tenant = new MockTenant();
  const findConsent = jest
    .spyOn(tenant.queries.applications.userConsentOrganizations, 'findConsent')
    .mockResolvedValue(
      row
        ? {
            tenantId: defaultTenantId,
            applicationId: registeredClientId,
            organizationId,
            userId,
            resourceScopes: row.resourceScopes,
            organizationScopes: row.organizationScopes,
          }
        : null
    );

  return { tenant, findConsent };
};

describe('resolveIssuableResourceScopes & resolveIssuableOrganizationScopes', () => {
  afterEach(() => {
    resetDevFeaturesEnabled();
  });
  describe.each([
    { label: 'registered third-party app', clientId: registeredClientId, isCimd: false },
    { label: 'CIMD client', clientId: cimdClientId, isCimd: true },
  ])('$label', ({ clientId, isCimd }) => {
    const getEnvSet = (tenant: MockTenant) => (isCimd ? cimdEnvSet : tenant.envSet);

    describe('resolveIssuableResourceScopes', () => {
      it('resolves personal API scopes from personal global roles and personal config/ceiling only', async () => {
        const mocks = createMocks({
          personalRoleScopes: [personalReadScope, orgApiReadScope],
          enabledPersonalScopes: [personalReadScope],
          enabledOrgApiScopes: [orgApiReadScope],
        });

        const scopes = await resolveIssuableResourceScopes({
          envSet: getEnvSet(mocks.tenant),
          queries: mocks.tenant.queries,
          libraries: mocks.tenant.libraries,
          clientId,
          userId,
          indicator,
        });

        expect(scopes).toEqual(['global:read']);
        expect(mocks.findUserScopesForResourceIndicator).toHaveBeenCalledWith(userId, indicator);
        expect(mocks.getUserResourceScopes).not.toHaveBeenCalled();
        expect(mocks.getUserScopes).not.toHaveBeenCalled();
        if (isCimd) {
          expect(mocks.findAllCimdResourceScopes).toHaveBeenCalledTimes(1);
          expect(mocks.findAllCimdOrganizationResourceScopes).not.toHaveBeenCalled();
          expect(mocks.getApplicationUserConsentResourceScopes).not.toHaveBeenCalled();
        } else {
          expect(mocks.getApplicationUserConsentResourceScopes).toHaveBeenCalledWith(clientId);
          expect(mocks.getApplicationUserConsentOrganizationResourceScopes).not.toHaveBeenCalled();
          expect(mocks.findAllCimdResourceScopes).not.toHaveBeenCalled();
        }
      });

      it('resolves organization API scopes from target organization roles and org resource config/ceiling only', async () => {
        const mocks = createMocks({
          orgApiRoleScopes: [
            buildResourceScope(orgApiReadScope.id, orgApiReadScope.name),
            buildResourceScope(personalReadScope.id, personalReadScope.name),
          ],
          enabledPersonalScopes: [personalReadScope],
          enabledOrgApiScopes: [orgApiReadScope],
        });

        const scopes = await resolveIssuableResourceScopes({
          envSet: getEnvSet(mocks.tenant),
          queries: mocks.tenant.queries,
          libraries: mocks.tenant.libraries,
          clientId,
          userId,
          indicator,
          organizationId,
        });

        expect(scopes).toEqual(['org:read']);
        expect(mocks.getUserResourceScopes).toHaveBeenCalledWith(userId, indicator, organizationId);
        expect(mocks.findUserScopesForResourceIndicator).not.toHaveBeenCalled();
        expect(mocks.getUserScopes).not.toHaveBeenCalled();
        if (isCimd) {
          expect(mocks.findAllCimdOrganizationResourceScopes).toHaveBeenCalledTimes(1);
          expect(mocks.findAllCimdResourceScopes).not.toHaveBeenCalled();
          expect(mocks.getApplicationUserConsentOrganizationResourceScopes).not.toHaveBeenCalled();
        } else {
          expect(mocks.getApplicationUserConsentOrganizationResourceScopes).toHaveBeenCalledWith(
            clientId
          );
          expect(mocks.getApplicationUserConsentResourceScopes).not.toHaveBeenCalled();
          expect(mocks.findAllCimdOrganizationResourceScopes).not.toHaveBeenCalled();
        }
      });

      it('narrows organization API scopes to orgConsentedScopes and returns [] for an empty set', async () => {
        const mocks = createMocks();

        await expect(
          resolveIssuableResourceScopes({
            envSet: getEnvSet(mocks.tenant),
            queries: mocks.tenant.queries,
            libraries: mocks.tenant.libraries,
            clientId,
            userId,
            indicator,
            organizationId,
            orgConsentedScopes: new Set([orgApiReadScope.name]),
          })
        ).resolves.toEqual(['org:read']);

        await expect(
          resolveIssuableResourceScopes({
            envSet: getEnvSet(mocks.tenant),
            queries: mocks.tenant.queries,
            libraries: mocks.tenant.libraries,
            clientId,
            userId,
            indicator,
            organizationId,
            orgConsentedScopes: new Set(),
          })
        ).resolves.toEqual([]);
      });

      it('ignores orgConsentedScopes for personal API tokens without organizationId', async () => {
        const mocks = createMocks();

        await expect(
          resolveIssuableResourceScopes({
            envSet: getEnvSet(mocks.tenant),
            queries: mocks.tenant.queries,
            libraries: mocks.tenant.libraries,
            clientId,
            userId,
            indicator,
            orgConsentedScopes: new Set(),
          })
        ).resolves.toEqual(['global:read', 'global:write']);
      });

      it.each([undefined, organizationId])(
        'returns [] without querying roles or config for ReservedResource.Organization (organizationId=%s)',
        async (orgId) => {
          const mocks = createMocks();

          const scopes = await resolveIssuableResourceScopes({
            envSet: getEnvSet(mocks.tenant),
            queries: mocks.tenant.queries,
            libraries: mocks.tenant.libraries,
            clientId,
            userId,
            indicator: ReservedResource.Organization,
            organizationId: orgId,
          });

          expect(scopes).toEqual([]);
          expect(mocks.findUserScopesForResourceIndicator).not.toHaveBeenCalled();
          expect(mocks.getUserResourceScopes).not.toHaveBeenCalled();
          expect(mocks.getUserScopes).not.toHaveBeenCalled();
          expect(mocks.getApplicationUserConsentResourceScopes).not.toHaveBeenCalled();
          expect(mocks.getApplicationUserConsentOrganizationResourceScopes).not.toHaveBeenCalled();
          expect(mocks.getApplicationUserConsentOrganizationScopes).not.toHaveBeenCalled();
          expect(mocks.findAllCimdResourceScopes).not.toHaveBeenCalled();
          expect(mocks.findAllCimdOrganizationResourceScopes).not.toHaveBeenCalled();
          expect(mocks.findAllCimdOrganizationScopes).not.toHaveBeenCalled();
        }
      );

      it.each([undefined, organizationId])(
        'returns [] without querying roles or config when userId is undefined (organizationId=%s)',
        async (orgId) => {
          const mocks = createMocks();

          const scopes = await resolveIssuableResourceScopes({
            envSet: getEnvSet(mocks.tenant),
            queries: mocks.tenant.queries,
            libraries: mocks.tenant.libraries,
            clientId,
            userId: undefined,
            indicator,
            organizationId: orgId,
          });

          expect(scopes).toEqual([]);
          expect(mocks.findUserScopesForResourceIndicator).not.toHaveBeenCalled();
          expect(mocks.getUserResourceScopes).not.toHaveBeenCalled();
          expect(mocks.getUserScopes).not.toHaveBeenCalled();
          expect(mocks.getApplicationUserConsentResourceScopes).not.toHaveBeenCalled();
          expect(mocks.getApplicationUserConsentOrganizationResourceScopes).not.toHaveBeenCalled();
          expect(mocks.findAllCimdResourceScopes).not.toHaveBeenCalled();
          expect(mocks.findAllCimdOrganizationResourceScopes).not.toHaveBeenCalled();
        }
      );
    });

    describe('resolveIssuableOrganizationScopes', () => {
      it('intersects live organization role scopes with config/ceiling and Grant[Org]', async () => {
        const mocks = createMocks({
          orgRoleScopes: [inviteMemberOrgScope, manageBillingOrgScope, auditLogOrgScope],
          enabledOrgScopes: [inviteMemberOrgScope, manageBillingOrgScope],
        });
        const { grant, getResourceScope } = createMockGrant({
          [ReservedResource.Organization]: 'invite:member audit:log',
        });

        const scopes = await resolveIssuableOrganizationScopes({
          envSet: getEnvSet(mocks.tenant),
          queries: mocks.tenant.queries,
          libraries: { applications: mocks.tenant.libraries.applications },
          clientId,
          userId,
          organizationId,
          grant,
        });

        expect(scopes).toEqual(['invite:member']);
        expect(mocks.getUserScopes).toHaveBeenCalledWith(organizationId, userId);
        expect(getResourceScope).toHaveBeenCalledWith(ReservedResource.Organization);
        if (isCimd) {
          expect(mocks.findAllCimdOrganizationScopes).toHaveBeenCalledTimes(1);
          expect(mocks.getApplicationUserConsentOrganizationScopes).not.toHaveBeenCalled();
        } else {
          expect(mocks.getApplicationUserConsentOrganizationScopes).toHaveBeenCalledWith(clientId);
          expect(mocks.findAllCimdOrganizationScopes).not.toHaveBeenCalled();
        }
      });

      it('issues all scopes present across roles, config/ceiling, and Grant[Org]', async () => {
        const mocks = createMocks({
          orgRoleScopes: [inviteMemberOrgScope, manageBillingOrgScope],
          enabledOrgScopes: [inviteMemberOrgScope, manageBillingOrgScope],
        });
        const { grant } = createMockGrant({
          [ReservedResource.Organization]: 'invite:member manage:billing',
        });

        await expect(
          resolveIssuableOrganizationScopes({
            envSet: getEnvSet(mocks.tenant),
            queries: mocks.tenant.queries,
            libraries: { applications: mocks.tenant.libraries.applications },
            clientId,
            userId,
            organizationId,
            grant,
          })
        ).resolves.toEqual(['invite:member', 'manage:billing']);
      });

      it('drops scopes disabled in config/ceiling even when present in roles and Grant[Org]', async () => {
        const mocks = createMocks({
          orgRoleScopes: [inviteMemberOrgScope, manageBillingOrgScope],
          enabledOrgScopes: [inviteMemberOrgScope],
        });
        const { grant } = createMockGrant({
          [ReservedResource.Organization]: 'invite:member manage:billing',
        });

        await expect(
          resolveIssuableOrganizationScopes({
            envSet: getEnvSet(mocks.tenant),
            queries: mocks.tenant.queries,
            libraries: { applications: mocks.tenant.libraries.applications },
            clientId,
            userId,
            organizationId,
            grant,
          })
        ).resolves.toEqual(['invite:member']);
      });

      it('narrows organization scopes to orgConsentedScopes and returns [] for an empty set', async () => {
        const mocks = createMocks({
          orgRoleScopes: [inviteMemberOrgScope, manageBillingOrgScope],
          enabledOrgScopes: [inviteMemberOrgScope, manageBillingOrgScope],
        });
        const { grant } = createMockGrant({
          [ReservedResource.Organization]: 'invite:member manage:billing',
        });

        await expect(
          resolveIssuableOrganizationScopes({
            envSet: getEnvSet(mocks.tenant),
            queries: mocks.tenant.queries,
            libraries: { applications: mocks.tenant.libraries.applications },
            clientId,
            userId,
            organizationId,
            grant,
            orgConsentedScopes: new Set(['invite:member']),
          })
        ).resolves.toEqual(['invite:member']);

        await expect(
          resolveIssuableOrganizationScopes({
            envSet: getEnvSet(mocks.tenant),
            queries: mocks.tenant.queries,
            libraries: { applications: mocks.tenant.libraries.applications },
            clientId,
            userId,
            organizationId,
            grant,
            orgConsentedScopes: new Set(),
          })
        ).resolves.toEqual([]);
      });

      it('returns [] when Grant[Org] is empty', async () => {
        const mocks = createMocks({
          orgRoleScopes: [inviteMemberOrgScope],
          enabledOrgScopes: [inviteMemberOrgScope],
        });
        const { grant, getResourceScope } = createMockGrant({
          [ReservedResource.Organization]: '',
        });

        await expect(
          resolveIssuableOrganizationScopes({
            envSet: getEnvSet(mocks.tenant),
            queries: mocks.tenant.queries,
            libraries: { applications: mocks.tenant.libraries.applications },
            clientId,
            userId,
            organizationId,
            grant,
          })
        ).resolves.toEqual([]);
        expect(getResourceScope).toHaveBeenCalledWith(ReservedResource.Organization);
      });
    });
  });

  describe('resolveOrganizationConsentedResourceScopes', () => {
    it('returns resource scopes for matching indicator and empty set for missing indicator or empty {}', async () => {
      const mocks = createConsentMocks({
        resourceScopes: { [indicator]: ['org:read'] },
        organizationScopes: ['invite:member'],
      });

      await expect(
        resolveOrganizationConsentedResourceScopes({
          envSet: mocks.tenant.envSet,
          queries: mocks.tenant.queries,
          applicationId: registeredClientId,
          userId,
          organizationId,
          indicator,
        })
      ).resolves.toEqual(new Set(['org:read']));

      await expect(
        resolveOrganizationConsentedResourceScopes({
          envSet: mocks.tenant.envSet,
          queries: mocks.tenant.queries,
          applicationId: registeredClientId,
          userId,
          organizationId,
          indicator: 'https://api.other.com',
        })
      ).resolves.toEqual(new Set());

      expect(mocks.findConsent).toHaveBeenCalledWith(registeredClientId, userId, organizationId);

      const emptyMocks = createConsentMocks({ resourceScopes: {}, organizationScopes: [] });
      await expect(
        resolveOrganizationConsentedResourceScopes({
          envSet: emptyMocks.tenant.envSet,
          queries: emptyMocks.tenant.queries,
          applicationId: registeredClientId,
          userId,
          organizationId,
          indicator,
        })
      ).resolves.toEqual(new Set());
    });

    it('returns undefined for legacy (null, null) rows', async () => {
      const mocks = createConsentMocks({ resourceScopes: null, organizationScopes: null });

      await expect(
        resolveOrganizationConsentedResourceScopes({
          envSet: mocks.tenant.envSet,
          queries: mocks.tenant.queries,
          applicationId: registeredClientId,
          userId,
          organizationId,
          indicator,
        })
      ).resolves.toBeUndefined();
    });

    it('fails closed to an empty set when the consent row is missing', async () => {
      const mocks = createConsentMocks(null);

      await expect(
        resolveOrganizationConsentedResourceScopes({
          envSet: mocks.tenant.envSet,
          queries: mocks.tenant.queries,
          applicationId: registeredClientId,
          userId,
          organizationId,
          indicator,
        })
      ).resolves.toEqual(new Set());
    });

    it('returns undefined without querying when context is non-applicable, CIMD, or dev features are disabled', async () => {
      const mocks = createConsentMocks({
        resourceScopes: { [indicator]: ['org:read'] },
        organizationScopes: ['invite:member'],
      });

      await expect(
        resolveOrganizationConsentedResourceScopes({
          envSet: mocks.tenant.envSet,
          queries: mocks.tenant.queries,
          applicationId: registeredClientId,
          userId: undefined,
          organizationId,
          indicator,
        })
      ).resolves.toBeUndefined();

      await expect(
        resolveOrganizationConsentedResourceScopes({
          envSet: mocks.tenant.envSet,
          queries: mocks.tenant.queries,
          applicationId: registeredClientId,
          userId,
          organizationId: undefined,
          indicator,
        })
      ).resolves.toBeUndefined();

      await expect(
        resolveOrganizationConsentedResourceScopes({
          envSet: mocks.tenant.envSet,
          queries: mocks.tenant.queries,
          applicationId: registeredClientId,
          userId,
          organizationId,
          indicator: ReservedResource.Organization,
        })
      ).resolves.toBeUndefined();

      await expect(
        resolveOrganizationConsentedResourceScopes({
          envSet: cimdEnvSet,
          queries: mocks.tenant.queries,
          applicationId: cimdClientId,
          userId,
          organizationId,
          indicator,
        })
      ).resolves.toBeUndefined();

      setDevFeaturesEnabled(false);
      await expect(
        resolveOrganizationConsentedResourceScopes({
          envSet: mocks.tenant.envSet,
          queries: mocks.tenant.queries,
          applicationId: registeredClientId,
          userId,
          organizationId,
          indicator,
        })
      ).resolves.toBeUndefined();

      expect(mocks.findConsent).not.toHaveBeenCalled();
    });
  });

  describe('resolveOrganizationConsentedScopes', () => {
    it('returns organization scopes and empty set for []', async () => {
      const mocks = createConsentMocks({
        resourceScopes: { [indicator]: ['org:read'] },
        organizationScopes: ['invite:member'],
      });

      await expect(
        resolveOrganizationConsentedScopes({
          envSet: mocks.tenant.envSet,
          queries: mocks.tenant.queries,
          applicationId: registeredClientId,
          userId,
          organizationId,
        })
      ).resolves.toEqual(new Set(['invite:member']));
      expect(mocks.findConsent).toHaveBeenCalledWith(registeredClientId, userId, organizationId);

      const emptyMocks = createConsentMocks({ resourceScopes: {}, organizationScopes: [] });
      await expect(
        resolveOrganizationConsentedScopes({
          envSet: emptyMocks.tenant.envSet,
          queries: emptyMocks.tenant.queries,
          applicationId: registeredClientId,
          userId,
          organizationId,
        })
      ).resolves.toEqual(new Set());
    });

    it('returns undefined for legacy (null, null) rows', async () => {
      const mocks = createConsentMocks({ resourceScopes: null, organizationScopes: null });

      await expect(
        resolveOrganizationConsentedScopes({
          envSet: mocks.tenant.envSet,
          queries: mocks.tenant.queries,
          applicationId: registeredClientId,
          userId,
          organizationId,
        })
      ).resolves.toBeUndefined();
    });

    it('fails closed to an empty set when the consent row is missing', async () => {
      const mocks = createConsentMocks(null);

      await expect(
        resolveOrganizationConsentedScopes({
          envSet: mocks.tenant.envSet,
          queries: mocks.tenant.queries,
          applicationId: registeredClientId,
          userId,
          organizationId,
        })
      ).resolves.toEqual(new Set());
    });

    it('returns undefined without querying for CIMD clients or when dev features are disabled', async () => {
      const mocks = createConsentMocks({
        resourceScopes: { [indicator]: ['org:read'] },
        organizationScopes: ['invite:member'],
      });

      await expect(
        resolveOrganizationConsentedScopes({
          envSet: cimdEnvSet,
          queries: mocks.tenant.queries,
          applicationId: cimdClientId,
          userId,
          organizationId,
        })
      ).resolves.toBeUndefined();

      setDevFeaturesEnabled(false);
      await expect(
        resolveOrganizationConsentedScopes({
          envSet: mocks.tenant.envSet,
          queries: mocks.tenant.queries,
          applicationId: registeredClientId,
          userId,
          organizationId,
        })
      ).resolves.toBeUndefined();

      expect(mocks.findConsent).not.toHaveBeenCalled();
    });
  });
});
/* eslint-enable max-lines */

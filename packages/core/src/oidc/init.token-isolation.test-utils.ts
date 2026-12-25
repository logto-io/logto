import { UserScope } from '@logto/core-kit';
import {
  defaultTenantId,
  GrantType,
  type ApplicationUserConsentOrganization,
  type OrganizationScope,
  type ResourceScopeEntity,
  type Scope,
} from '@logto/schemas';
import { assert, type Nullable } from '@silverhand/essentials';
import { type KoaContextWithOIDC } from 'oidc-provider';

import { mockResource } from '#src/__mocks__/index.js';
import { EnvSet } from '#src/env-set/index.js';
import { getProviderConfiguration } from '#src/oidc/oidc-provider-internals.js';
import { mockEnvSet } from '#src/test-utils/env-set.js';
import { createOidcContext } from '#src/test-utils/oidc-provider.js';
import { MockTenant } from '#src/test-utils/tenant.js';

import initOidc from './init.js';

const { jest } = import.meta;

export const indicator = 'https://api.notes.com';
export const registeredClientId = 'third_party_app_id';
export const firstPartyClientId = 'first_party_app_id';
export const cimdClientId = 'https://client.example.com/client-metadata.json';
export const accountId = 'alice';
export const grantIssuedAt = 1_700_000_000;
export const organizationId = 'org_a';
const otherOrganizationId = 'org_b';
export const orgAuthScope = `openid ${UserScope.Organizations}`;

class MockCimdEnvSet extends EnvSet {
  override get oidc(): EnvSet['oidc'] {
    return { ...mockEnvSet.oidc, cimdEnabled: true };
  }
}

const cimdEnvSet = new MockCimdEnvSet(defaultTenantId, EnvSet.values.dbUrl);

const buildScope = (id: string, name: string): Scope => ({
  tenantId: 'default',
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

const mockCimdTable = <T>(rows: readonly T[]) => ({
  insert: jest.fn(),
  findAll: jest.fn().mockResolvedValue(rows),
  delete: jest.fn(),
});

const personalScope = buildScope('scope_personal', 'global:billing');
const globalOnlyOrgCfgScope = buildScope('scope_global_only', 'global:only');
const orgOnlyPersonalCfgScope = buildScope('scope_org_only', 'org:only');
const orgApiScope = buildScope('scope_org_api', 'org:doc');
const orgBApiScope = buildScope('scope_org_b_api', 'org:doc_b');
const orgScope: OrganizationScope = {
  tenantId: 'default',
  id: 'org_scope_1',
  name: 'invite:member',
  description: null,
};

export const createProvider = (tenant: MockTenant, isCimd = false) =>
  initOidc(
    tenant.id,
    isCimd ? cimdEnvSet : tenant.envSet,
    tenant.queries,
    tenant.libraries,
    tenant.logtoConfigs,
    tenant.subscription
  );

export type ContextOptions = {
  clientId: string;
  route?: string;
  organizationId?: string;
  scope?: string;
  withAccount?: boolean;
  hasConsentResult?: boolean;
  sessionGrantId?: string;
};

export const resolveScope = async (
  provider: KoaContextWithOIDC['oidc']['provider'],
  {
    clientId,
    route = '',
    organizationId: orgId,
    scope,
    withAccount,
    hasConsentResult,
    sessionGrantId,
  }: ContextOptions,
  resourceIndicator = indicator
) => {
  // eslint-disable-next-line @typescript-eslint/consistent-type-assertions, no-restricted-syntax -- minimal client stub for OIDC context testing
  const client = { clientId } as KoaContextWithOIDC['oidc']['client'];
  // eslint-disable-next-line @typescript-eslint/consistent-type-assertions, no-restricted-syntax -- minimal account stub for OIDC context testing
  const account = {
    accountId,
    claims: async () => ({ sub: accountId }),
  } as KoaContextWithOIDC['oidc']['entities']['Account'];
  const grantPayload = { clientId, accountId, iat: grantIssuedAt };
  const grant = route === 'token' ? new provider.Grant(grantPayload) : undefined;
  const ctx = createOidcContext({
    provider,
    route,
    client,
    params: {
      grant_type: GrantType.RefreshToken,
      ...(orgId ? { organization_id: orgId } : {}),
      ...(scope ? { scope } : {}),
    },
    entities: withAccount === false ? {} : { Account: account, Grant: grant },
    ...(hasConsentResult ? { result: { consent: { grantId: 'grant_1' } } } : {}),
    ...(sessionGrantId
      ? {
          // eslint-disable-next-line no-restricted-syntax -- minimal session stub for grantIdFor testing
          session: {
            accountId,
            grantIdFor: () => sessionGrantId,
          } as unknown as KoaContextWithOIDC['oidc']['session'],
        }
      : {}),
  });
  assert(ctx.oidc.client, new Error('client is required'));
  const { features } = getProviderConfiguration(provider);
  const { scope: resolved } = await features.resourceIndicators.getResourceServerInfo(
    ctx,
    resourceIndicator,
    ctx.oidc.client
  );
  return resolved;
};

export const createIsolatedTenant = ({ isThirdParty }: { isThirdParty: boolean }) => {
  const findResourceByIndicator = jest.fn(async (target: string) =>
    target === indicator ? { ...mockResource, indicator, accessTokenTtl: 3600 } : null
  );
  const findApplicationById = jest.fn().mockResolvedValue({ isThirdParty });
  const findAllOrgScopes = jest.fn().mockResolvedValue([1, [orgScope]]);
  const globalRoles = [personalScope, globalOnlyOrgCfgScope];
  const orgARoles = [
    buildResourceScope(orgApiScope.id, orgApiScope.name),
    buildResourceScope(orgOnlyPersonalCfgScope.id, orgOnlyPersonalCfgScope.name),
  ];
  const orgBRoles = [buildResourceScope(orgBApiScope.id, orgBApiScope.name)];
  const personalConfig = [personalScope, orgOnlyPersonalCfgScope];
  const orgConfig = [orgApiScope, orgBApiScope, globalOnlyOrgCfgScope];

  const findUserScopesForResourceIndicator = jest.fn(
    async (_userId: string, _indicator: string, findFromOrganizations?: boolean) =>
      findFromOrganizations ? [personalScope, orgApiScope] : globalRoles
  );
  const getUserResourceScopes = jest.fn(
    async (_userId: string, _indicator: string, orgId?: string | readonly string[]) => {
      if (orgId === undefined) {
        return [...orgARoles, ...orgBRoles];
      }

      const ids = Array.isArray(orgId) ? orgId : [orgId];
      return [
        ...(ids.includes(organizationId) ? orgARoles : []),
        ...(ids.includes(otherOrganizationId) ? orgBRoles : []),
      ];
    }
  );
  const findOrganizationIds = jest.fn(async (): Promise<readonly string[]> => [organizationId]);
  const findConsent = jest.fn(
    async (
      applicationId: string,
      userId: string,
      orgId: string
    ): Promise<Nullable<ApplicationUserConsentOrganization>> => ({
      tenantId: defaultTenantId,
      applicationId,
      organizationId: orgId,
      userId,
      resourceScopes: { [indicator]: orgConfig.map(({ name }) => name) },
      organizationScopes: [orgScope.name],
    })
  );
  const getApplicationUserConsentResourceScopes = jest
    .fn()
    .mockResolvedValue([{ resource: { indicator }, scopes: personalConfig }]);
  const getApplicationUserConsentOrganizationResourceScopes = jest
    .fn()
    .mockResolvedValue([{ resource: { indicator }, scopes: orgConfig }]);
  const getApplicationUserConsentOrganizationScopes = jest.fn().mockResolvedValue([orgScope]);

  const tenant = new MockTenant(
    undefined,
    {
      resources: { findResourceByIndicator },
      applications: { findApplicationById },
      cimd: {
        resourceScopes: mockCimdTable(personalConfig),
        organizationResourceScopes: mockCimdTable(orgConfig),
        organizationScopes: mockCimdTable([orgScope]),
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

  jest.spyOn(tenant.queries.organizations.scopes, 'findAll').mockImplementation(findAllOrgScopes);
  jest
    .spyOn(tenant.queries.organizations.relations.usersRoles, 'getUserResourceScopes')
    .mockImplementation(getUserResourceScopes);
  jest
    .spyOn(tenant.queries.applications.userConsentOrganizations, 'findOrganizationIds')
    .mockImplementation(findOrganizationIds);
  jest
    .spyOn(tenant.queries.applications.userConsentOrganizations, 'findConsent')
    .mockImplementation(findConsent);
  const findUserConsent = jest
    .spyOn(tenant.queries.applications.userConsentUsers, 'findConsent')
    .mockResolvedValue(null);

  return {
    tenant,
    findApplicationById,
    findAllOrgScopes,
    findUserScopesForResourceIndicator,
    getUserResourceScopes,
    findOrganizationIds,
    findConsent,
    findUserConsent,
    getApplicationUserConsentResourceScopes,
    getApplicationUserConsentOrganizationResourceScopes,
  };
};

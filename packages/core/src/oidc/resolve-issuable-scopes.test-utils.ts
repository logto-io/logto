import {
  defaultTenantId,
  type OrganizationScope,
  type ResourceScopeEntity,
  type Scope,
} from '@logto/schemas';
import { type Nullable } from '@silverhand/essentials';

import { EnvSet } from '#src/env-set/index.js';
import { type OrganizationConsentRow } from '#src/queries/application-user-consent-organizations.js';
import { mockEnvSet } from '#src/test-utils/env-set.js';
import { createMockProvider } from '#src/test-utils/oidc-provider.js';
import { MockTenant } from '#src/test-utils/tenant.js';

const { jest } = import.meta;

type ConsentOverride = Nullable<
  Pick<OrganizationConsentRow, 'resourceScopes' | 'organizationScopes'>
>;

export const indicator = 'https://api.notes.com';
export const registeredClientId = 'third_party_app_id';
export const cimdClientId = 'https://client.example.com/client-metadata.json';
export const userId = 'alice';
export const organizationId = 'org_a';
export const otherOrganizationId = 'org_b';

class MockCimdEnvSet extends EnvSet {
  override get oidc(): EnvSet['oidc'] {
    return { ...mockEnvSet.oidc, cimdEnabled: true };
  }
}

export const cimdEnvSet = new MockCimdEnvSet(defaultTenantId, EnvSet.values.dbUrl);

const buildScope = (id: string, name: string): Scope => ({
  tenantId: defaultTenantId,
  id,
  resourceId: 'resource_1',
  name,
  description: null,
  createdAt: 0,
});

export const buildResourceScope = (id: string, name: string): ResourceScopeEntity => ({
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

export const personalReadScope = buildScope('scope_personal_read', 'global:read');
const personalWriteScope = buildScope('scope_personal_write', 'global:write');
export const orgApiReadScope = buildScope('scope_org_api_read', 'org:read');
export const orgApiWriteScope = buildScope('scope_org_api_write', 'org:write');
export const inviteMemberOrgScope = buildOrganizationScope('org_scope_invite', 'invite:member');
export const manageBillingOrgScope = buildOrganizationScope('org_scope_billing', 'manage:billing');
export const auditLogOrgScope = buildOrganizationScope('org_scope_audit', 'audit:log');

const mockProvider = createMockProvider();

export const createMockGrant = (resourceScopes: Record<string, string>) => {
  const grant = new mockProvider.Grant();
  const getResourceScope = jest
    .spyOn(grant, 'getResourceScope')
    .mockImplementation((resource: string) => resourceScopes[resource] ?? '');
  return { grant, getResourceScope };
};

export const createMocks = ({
  personalRoleScopes = [personalReadScope, personalWriteScope],
  orgApiRoleScopes = [
    buildResourceScope(orgApiReadScope.id, orgApiReadScope.name),
    buildResourceScope(orgApiWriteScope.id, orgApiWriteScope.name),
  ],
  orgRoleScopes = [inviteMemberOrgScope, manageBillingOrgScope, auditLogOrgScope],
  enabledPersonalScopes = [personalReadScope, personalWriteScope],
  enabledOrgApiScopes = [orgApiReadScope, orgApiWriteScope],
  enabledOrgScopes = [inviteMemberOrgScope, manageBillingOrgScope],
  consent,
  consentByOrganization,
}: {
  personalRoleScopes?: readonly Scope[];
  orgApiRoleScopes?: readonly ResourceScopeEntity[];
  orgRoleScopes?: readonly OrganizationScope[];
  enabledPersonalScopes?: readonly Scope[];
  enabledOrgApiScopes?: readonly Scope[];
  enabledOrgScopes?: readonly OrganizationScope[];
  consent?: ConsentOverride;
  consentByOrganization?: Record<string, ConsentOverride>;
} = {}) => {
  const defaultConsent: ConsentOverride =
    consent === undefined
      ? {
          resourceScopes: { [indicator]: enabledOrgApiScopes.map(({ name }) => name) },
          organizationScopes: enabledOrgScopes.map(({ name }) => name),
        }
      : consent;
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
  jest.spyOn(tenant.queries.applications.userConsentUsers, 'findConsent').mockResolvedValue({
    tenantId: defaultTenantId,
    applicationId: registeredClientId,
    userId,
    createdAt: 0,
    resourceScopes: { [indicator]: enabledPersonalScopes.map(({ name }) => name) },
  });
  const findConsent = jest
    .spyOn(tenant.queries.applications.userConsentOrganizations, 'findConsent')
    .mockImplementation(async (applicationId, resolvedUserId, resolvedOrgId) => {
      const entry =
        consentByOrganization && resolvedOrgId in consentByOrganization
          ? (consentByOrganization[resolvedOrgId] ?? null)
          : defaultConsent;

      return entry
        ? {
            tenantId: defaultTenantId,
            applicationId,
            organizationId: resolvedOrgId,
            userId: resolvedUserId,
            resourceScopes: entry.resourceScopes,
            organizationScopes: entry.organizationScopes,
          }
        : null;
    });

  return {
    tenant,
    findConsent,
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

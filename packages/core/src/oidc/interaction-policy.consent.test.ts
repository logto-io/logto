import { ReservedResource, UserScope } from '@logto/core-kit';
import {
  defaultTenantId,
  type ApplicationUserConsentOrganization,
  type OrganizationScope,
  type Resource,
  type Scope,
} from '@logto/schemas';
import { type Nullable } from '@silverhand/essentials';
import { type KoaContextWithOIDC } from 'oidc-provider';

import { mockResource } from '#src/__mocks__/index.js';
import { EnvSet } from '#src/env-set/index.js';
import { resetDevFeaturesEnabled, setDevFeaturesEnabled } from '#src/test-utils/dev-features.js';
import { mockEnvSet } from '#src/test-utils/env-set.js';
import { createOidcContext } from '#src/test-utils/oidc-provider.js';
import { MockTenant } from '#src/test-utils/tenant.js';

import {
  buildInteractionPolicy,
  legacyRejectedScopesReason,
  organizationConsentRequiredReason,
} from './interaction-policy.js';
import { clearLegacyRejectedScopesFromGrant } from './legacy-grant-rejection.js';

const { jest } = import.meta;

const { provider } = createOidcContext().oidc;
const accountId = 'account-id';
const registeredClientId = 'third-party-app';
const firstPartyClientId = 'first-party-app';
const cimdClientId = 'https://client.example.com/client-metadata.json';
const organizationId = 'org-a';
const apiIndicator = 'https://api.projects.example.com';
const allResources = [ReservedResource.Organization, apiIndicator];

class MockCimdEnvSet extends EnvSet {
  override get oidc(): EnvSet['oidc'] {
    return { ...mockEnvSet.oidc, cimdEnabled: true };
  }
}

const cimdEnvSet = new MockCimdEnvSet(defaultTenantId, EnvSet.values.dbUrl);
const apiResource: Resource = {
  ...mockResource,
  id: 'res-1',
  name: 'API',
  indicator: apiIndicator,
};
const makeOrgScope = (id: string, name: string): OrganizationScope => ({
  tenantId: defaultTenantId,
  id,
  name,
  description: null,
});
const makeApiScope = (id: string, name: string): Scope => ({
  tenantId: defaultTenantId,
  id,
  resourceId: apiResource.id,
  name,
  description: null,
  createdAt: 0,
});
const orgReadScope = makeOrgScope('org-scope-read', 'org:read');
const orgWriteScope = makeOrgScope('org-scope-write', 'org:write');
const apiReadScope = makeApiScope('api-scope-read', 'api:read');
const apiWriteScope = makeApiScope('api-scope-write', 'api:write');

const makeConsentRow = (
  organizationScopes: Nullable<string[]>,
  resourceScopes: Nullable<Record<string, string[]>>
): ApplicationUserConsentOrganization => ({
  tenantId: defaultTenantId,
  applicationId: registeredClientId,
  userId: accountId,
  organizationId,
  organizationScopes,
  resourceScopes,
});

const makeGrantWithRejected = (rejected: Record<string, string>) => {
  const grant = new provider.Grant({ accountId, clientId: registeredClientId });
  for (const [indicator, scope] of Object.entries(rejected)) {
    grant.rejectResourceScope(indicator, scope);
  }
  return grant;
};

const buildConsentContext = ({
  clientId = registeredClientId,
  withSession = true,
  params = {},
  resourceServers,
  grant,
  result,
  route = 'authorization',
}: {
  clientId?: string;
  withSession?: boolean;
  params?: KoaContextWithOIDC['oidc']['params'];
  resourceServers?: KoaContextWithOIDC['oidc']['resourceServers'];
  grant?: InstanceType<typeof provider.Grant>;
  result?: KoaContextWithOIDC['oidc']['result'];
  route?: string;
} = {}) => {
  const providerSession = new provider.Session();
  if (withSession) {
    providerSession.loginAccount({ accountId });
  }
  const scopeList =
    typeof params.scope === 'string' ? params.scope.split(/\s+/).filter(Boolean) : [];

  return createOidcContext({
    provider,
    session: providerSession,
    // eslint-disable-next-line @typescript-eslint/consistent-type-assertions -- minimal client stub for policy tests
    client: { clientId } as KoaContextWithOIDC['oidc']['client'],
    params,
    requestParamScopes: new Set(scopeList),
    resourceServers,
    entities: grant ? { Grant: grant } : {},
    result,
    route,
  });
};

const createConsentPolicyFixture = ({
  isThirdParty = true,
  isCimd = false,
  consentRow = null,
}: {
  isThirdParty?: boolean;
  isCimd?: boolean;
  consentRow?: Nullable<ApplicationUserConsentOrganization>;
} = {}) => {
  const findApplicationById = jest.fn().mockResolvedValue({ isThirdParty });
  const tenant = new MockTenant(undefined, { applications: { findApplicationById } }, undefined, {
    applications: {
      getApplicationUserConsentOrganizationScopes: jest
        .fn()
        .mockResolvedValue([orgReadScope, orgWriteScope]),
      getApplicationUserConsentOrganizationResourceScopes: jest
        .fn()
        .mockResolvedValue([{ resource: apiResource, scopes: [apiReadScope, apiWriteScope] }]),
    },
  });
  const findConsent = jest
    .spyOn(tenant.queries.applications.userConsentOrganizations, 'findConsent')
    .mockResolvedValue(consentRow);
  const membershipExists = jest.spyOn(tenant.queries.organizations.relations.users, 'exists');
  const getUserResourceScopes = jest.spyOn(
    tenant.queries.organizations.relations.usersRoles,
    'getUserResourceScopes'
  );

  const policy = buildInteractionPolicy({
    envSet: isCimd ? cimdEnvSet : tenant.envSet,
    queries: tenant.queries,
    libraries: tenant.libraries,
  });
  const consentPrompt = policy.get('consent');
  const orgCheck = consentPrompt?.checks.get(organizationConsentRequiredReason);
  const legacyRejectedCheck = consentPrompt?.checks.get(legacyRejectedScopesReason);
  if (!orgCheck || !legacyRejectedCheck) {
    throw new TypeError('consent checks not registered');
  }

  return {
    orgCheck,
    legacyRejectedCheck,
    spies: { findApplicationById, findConsent, membershipExists, getUserResourceScopes },
  };
};

describe('buildInteractionPolicy consent checks (incremental organization consent)', () => {
  afterEach(() => {
    resetDevFeaturesEnabled();
  });

  it('registers both consent checks with consent_required error so prompt=none returns consent_required', () => {
    const { orgCheck, legacyRejectedCheck } = createConsentPolicyFixture();

    expect(orgCheck.error).toBe('consent_required');
    expect(legacyRejectedCheck.error).toBe('consent_required');
  });

  describe('organization_consent_required check', () => {
    it('prompts for an unconnected target org without querying membership or live roles', async () => {
      setDevFeaturesEnabled(true);
      const { orgCheck, spies } = createConsentPolicyFixture({ consentRow: null });
      const ctx = buildConsentContext({
        params: {
          organization_id: organizationId,
          scope: `openid ${UserScope.Organizations} org:read api:read`,
          resource: allResources,
          prompt: 'none',
        },
      });

      await expect(orgCheck.check(ctx)).resolves.toBe(true);
      expect(spies.findConsent).toHaveBeenCalledWith({
        applicationId: registeredClientId,
        userId: accountId,
        organizationId,
      });
      expect(spies.membershipExists).not.toHaveBeenCalled();
      expect(spies.getUserResourceScopes).not.toHaveBeenCalled();
    });

    it('prompts when a connected org is missing requested org or org API scopes', async () => {
      setDevFeaturesEnabled(true);
      const { orgCheck, spies } = createConsentPolicyFixture({
        consentRow: makeConsentRow(['org:read'], { [apiIndicator]: ['api:read'] }),
      });

      await expect(
        orgCheck.check(
          buildConsentContext({
            params: {
              organization_id: organizationId,
              scope: `openid ${UserScope.Organizations} org:read org:write`,
              resource: [ReservedResource.Organization],
            },
          })
        )
      ).resolves.toBe(true);
      await expect(
        orgCheck.check(
          buildConsentContext({
            params: {
              organization_id: organizationId,
              scope: `openid ${UserScope.Organizations} api:read api:write`,
              resource: [apiIndicator],
            },
          })
        )
      ).resolves.toBe(true);
      expect(spies.membershipExists).not.toHaveBeenCalled();
      expect(spies.getUserResourceScopes).not.toHaveBeenCalled();
    });

    it('passes on resume when the connected org covers all valid requested scopes and ignores disabled scopes', async () => {
      setDevFeaturesEnabled(true);
      const { orgCheck } = createConsentPolicyFixture({
        consentRow: makeConsentRow(['org:read', 'org:write'], {
          [apiIndicator]: ['api:read', 'api:write'],
        }),
      });

      await expect(
        orgCheck.check(
          buildConsentContext({
            route: 'resume',
            params: {
              organization_id: organizationId,
              scope: `openid ${UserScope.Organizations} org:read api:read disabled:scope`,
              resource: allResources,
            },
          })
        )
      ).resolves.toBe(false);
    });

    it('handles legacy (NULL, NULL) fallback and explicit empty ([], {}) rows', async () => {
      setDevFeaturesEnabled(true);
      const legacyNull = createConsentPolicyFixture({ consentRow: makeConsentRow(null, null) });
      await expect(
        legacyNull.orgCheck.check(
          buildConsentContext({
            params: {
              organization_id: organizationId,
              scope: `openid ${UserScope.Organizations} org:read org:write api:read api:write`,
              resource: allResources,
            },
          })
        )
      ).resolves.toBe(false);

      const emptyRow = createConsentPolicyFixture({ consentRow: makeConsentRow([], {}) });
      await expect(
        emptyRow.orgCheck.check(
          buildConsentContext({
            params: {
              organization_id: organizationId,
              scope: `openid ${UserScope.Organizations} api:read`,
              resource: [apiIndicator],
            },
          })
        )
      ).resolves.toBe(true);
      await expect(
        emptyRow.orgCheck.check(
          buildConsentContext({
            params: { organization_id: organizationId, scope: `openid ${UserScope.Organizations}` },
          })
        )
      ).resolves.toBe(false);
    });

    it('is a no-op without UserScope.Organizations, organization_id, session, or for first-party / CIMD / flag-off', async () => {
      setDevFeaturesEnabled(true);
      const registered = createConsentPolicyFixture({ consentRow: null });
      const boundParams = {
        organization_id: organizationId,
        scope: `openid ${UserScope.Organizations}`,
      };

      await expect(
        registered.orgCheck.check(
          buildConsentContext({
            params: { organization_id: organizationId, scope: 'openid profile' },
          })
        )
      ).resolves.toBe(false);
      await expect(
        registered.orgCheck.check(
          buildConsentContext({ params: { scope: `openid ${UserScope.Organizations} api:read` } })
        )
      ).resolves.toBe(false);
      await expect(
        registered.orgCheck.check(buildConsentContext({ withSession: false, params: boundParams }))
      ).resolves.toBe(false);

      const firstParty = createConsentPolicyFixture({ isThirdParty: false, consentRow: null });
      await expect(
        firstParty.orgCheck.check(
          buildConsentContext({ clientId: firstPartyClientId, params: boundParams })
        )
      ).resolves.toBe(false);

      const cimd = createConsentPolicyFixture({ isCimd: true, consentRow: null });
      await expect(
        cimd.orgCheck.check(buildConsentContext({ clientId: cimdClientId, params: boundParams }))
      ).resolves.toBe(false);
      expect(cimd.spies.findApplicationById).not.toHaveBeenCalled();

      setDevFeaturesEnabled(false);
      await expect(
        registered.orgCheck.check(buildConsentContext({ params: boundParams }))
      ).resolves.toBe(false);
      expect(registered.spies.findConsent).not.toHaveBeenCalled();
    });
  });

  describe('legacy_rejected_scopes check', () => {
    it('prompts when requested candidate scopes are in Grant.rejected, ignores disabled scopes, and passes once cleared', async () => {
      setDevFeaturesEnabled(true);
      const { legacyRejectedCheck, spies } = createConsentPolicyFixture();
      const grant = makeGrantWithRejected({ [apiIndicator]: 'api:write disabled:scope' });

      await expect(
        legacyRejectedCheck.check(
          buildConsentContext({
            params: { scope: `openid ${UserScope.Organizations} api:read disabled:scope` },
            resourceServers: { [apiIndicator]: { scope: 'api:read' } },
            grant,
          })
        )
      ).resolves.toBe(false);
      expect(spies.findApplicationById).not.toHaveBeenCalled();

      const activeContext = buildConsentContext({
        params: { scope: `openid ${UserScope.Organizations} api:read api:write` },
        resourceServers: { [apiIndicator]: { scope: 'api:read api:write' } },
        grant,
      });
      await expect(legacyRejectedCheck.check(activeContext)).resolves.toBe(true);

      clearLegacyRejectedScopesFromGrant(grant, {
        resourceScopes: { [apiIndicator]: ['api:write'] },
      });
      await expect(legacyRejectedCheck.check(activeContext)).resolves.toBe(false);
    });

    it('skips when consent result is already present on resume, or for first-party / CIMD / flag-off', async () => {
      setDevFeaturesEnabled(true);
      const grant = makeGrantWithRejected({ [apiIndicator]: 'api:write' });
      const resourceServers = { [apiIndicator]: { scope: 'api:read api:write' } };
      const params = { scope: `openid ${UserScope.Organizations} api:write` };

      const registered = createConsentPolicyFixture();
      await expect(
        registered.legacyRejectedCheck.check(
          buildConsentContext({
            params,
            resourceServers,
            grant,
            result: { consent: { grantId: 'grant-1' } },
            route: 'resume',
          })
        )
      ).resolves.toBe(false);

      const firstParty = createConsentPolicyFixture({ isThirdParty: false });
      await expect(
        firstParty.legacyRejectedCheck.check(
          buildConsentContext({ clientId: firstPartyClientId, params, resourceServers, grant })
        )
      ).resolves.toBe(false);

      const cimd = createConsentPolicyFixture({ isCimd: true });
      await expect(
        cimd.legacyRejectedCheck.check(
          buildConsentContext({ clientId: cimdClientId, params, resourceServers, grant })
        )
      ).resolves.toBe(false);
      expect(cimd.spies.findApplicationById).not.toHaveBeenCalled();

      setDevFeaturesEnabled(false);
      await expect(
        registered.legacyRejectedCheck.check(
          buildConsentContext({ params, resourceServers, grant })
        )
      ).resolves.toBe(false);
    });
  });
});

import { ReservedResource, UserScope } from '@logto/core-kit';
import {
  defaultTenantId,
  deviceDemoAppApplicationId,
  type ApplicationUserConsentOrganization,
  type OrganizationScope,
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
  userConsentRequiredReason,
} from './interaction-policy.js';

const { jest } = import.meta;

class MockCimdEnvSet extends EnvSet {
  override get oidc(): EnvSet['oidc'] {
    return { ...mockEnvSet.oidc, cimdEnabled: true };
  }
}

const cimdEnvSet = new MockCimdEnvSet(defaultTenantId, EnvSet.values.dbUrl);

const accountId = 'alice';
const registeredClientId = 'third_party_app';
const cimdClientId = 'https://client.example.com/client-metadata.json';
const organizationId = 'org_a';
const api = 'https://api.example.com';

const buildScope = (id: string, name: string): Scope => ({
  tenantId: defaultTenantId,
  id,
  resourceId: 'resource_1',
  name,
  description: null,
  createdAt: 0,
});
const buildOrgScope = (id: string, name: string): OrganizationScope => ({
  tenantId: defaultTenantId,
  id,
  name,
  description: null,
});

const apiRead = buildScope('api_read', 'api:read');
const apiWrite = buildScope('api_write', 'api:write');
const orgRead = buildOrgScope('org_read', 'org:read');
const orgWrite = buildOrgScope('org_write', 'org:write');

const buildConsentRow = (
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

const setup = ({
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
      getApplicationUserConsentResourceScopes: jest
        .fn()
        .mockResolvedValue([
          { resource: { ...mockResource, indicator: api }, scopes: [apiRead, apiWrite] },
        ]),
      getApplicationUserConsentOrganizationScopes: jest.fn().mockResolvedValue([orgRead, orgWrite]),
      getApplicationUserConsentOrganizationResourceScopes: jest
        .fn()
        .mockResolvedValue([
          { resource: { ...mockResource, indicator: api }, scopes: [apiRead, apiWrite] },
        ]),
    },
  });
  const findConsent = jest
    .spyOn(tenant.queries.applications.userConsentOrganizations, 'findConsent')
    .mockResolvedValue(consentRow);
  const findUserConsent = jest
    .spyOn(tenant.queries.applications.userConsentUsers, 'findConsent')
    .mockResolvedValue(null);
  const membershipExists = jest.spyOn(tenant.queries.organizations.relations.users, 'exists');

  const consentPrompt = buildInteractionPolicy({
    envSet: isCimd ? cimdEnvSet : mockEnvSet,
    queries: tenant.queries,
    libraries: tenant.libraries,
  }).get('consent');

  const getCheck = (reason: string) => {
    const check = consentPrompt?.checks.get(reason);

    if (!check) {
      throw new TypeError(`${reason} check not found`);
    }

    return check;
  };

  return {
    consentPrompt,
    getCheck,
    findConsent,
    findUserConsent,
    findApplicationById,
    membershipExists,
    clientId: isCimd ? cimdClientId : registeredClientId,
  };
};

type OidcContext = KoaContextWithOIDC['oidc'];

const sessionStub = { accountId } as unknown as NonNullable<OidcContext['session']>;
const buildClientStub = (clientId: string) =>
  ({ clientId }) as unknown as NonNullable<OidcContext['client']>;
const buildGrantStub = (iat?: number, resources?: Record<string, string>) =>
  ({ iat, rejected: { resources } }) as unknown as NonNullable<OidcContext['entities']['Grant']>;

type ContextOptions = {
  clientId?: string;
  scope?: string;
  resource?: string | string[];
  organizationId?: string;
  withSession?: boolean;
  grantIssuedAt?: number;
  rejectedResources?: Record<string, string>;
  resourceServers?: Record<string, string>;
  result?: KoaContextWithOIDC['oidc']['result'];
};

const orgRequestScope = [
  'openid',
  UserScope.Organizations,
  orgRead.name,
  orgWrite.name,
  apiRead.name,
  apiWrite.name,
].join(' ');

const buildContext = ({
  clientId = registeredClientId,
  scope = orgRequestScope,
  resource = [api, ReservedResource.Organization],
  organizationId: orgId,
  withSession = true,
  grantIssuedAt,
  rejectedResources,
  resourceServers = {},
  result,
}: ContextOptions = {}) =>
  createOidcContext({
    session: withSession ? sessionStub : undefined,
    client: buildClientStub(clientId),
    params: { scope, resource, ...(orgId ? { organization_id: orgId } : {}) },
    requestParamScopes: new Set(scope.split(' ')),
    entities: { Grant: buildGrantStub(grantIssuedAt, rejectedResources) },
    resourceServers: Object.fromEntries(
      Object.entries(resourceServers).map(([indicator, scopes]) => [indicator, { scope: scopes }])
    ),
    result,
  });

describe('buildInteractionPolicy consent checks', () => {
  beforeEach(() => {
    setDevFeaturesEnabled(true);
  });

  afterEach(() => {
    resetDevFeaturesEnabled();
  });

  it('registers the incremental consent checks after the existing consent checks', () => {
    const { consentPrompt } = setup();
    const reasons = consentPrompt?.checks.map(({ reason }) => reason);

    expect(reasons?.slice(-4)).toEqual([
      'one_time_token_consent',
      organizationConsentRequiredReason,
      userConsentRequiredReason,
      legacyRejectedScopesReason,
    ]);
    expect(
      buildInteractionPolicy()
        .get('consent')
        ?.checks.map(({ reason }) => reason)
    ).not.toContain(organizationConsentRequiredReason);
  });

  describe('user_consent_required', () => {
    const grantIssuedAt = 1_700_000_000;
    const request = { grantIssuedAt, scope: `openid ${apiRead.name}`, resource: api };
    const emptyConsent = {
      tenantId: defaultTenantId,
      applicationId: registeredClientId,
      userId: accountId,
      createdAt: grantIssuedAt * 1000,
      resourceScopes: {},
    };

    it('uses the Grant creation time and distinguishes a legacy Grant from an empty approval', async () => {
      const { getCheck, findUserConsent } = setup();
      const check = getCheck(userConsentRequiredReason);

      await expect(check.check(buildContext(request))).resolves.toBe(false);
      expect(findUserConsent).toHaveBeenCalledWith(registeredClientId, accountId, grantIssuedAt);

      findUserConsent.mockResolvedValue(emptyConsent);
      await expect(check.check(buildContext(request))).resolves.toBe(true);
      expect(check.error).toBe('consent_required');

      findUserConsent.mockResolvedValue({
        ...emptyConsent,
        resourceScopes: { [api]: [apiRead.name] },
      });
      await expect(check.check(buildContext(request))).resolves.toBe(false);
    });

    it.each<[string, ContextOptions]>([
      ['a different API', { resource: 'https://other.example.com' }],
      ['a disabled API scope', { scope: 'openid api:disabled' }],
      ['profile scopes', { scope: 'openid profile email' }],
    ])('does not prompt for %s', async (_, options) => {
      const { getCheck, findUserConsent } = setup();
      findUserConsent.mockResolvedValue(emptyConsent);
      await expect(
        getCheck(userConsentRequiredReason).check(buildContext({ ...request, ...options }))
      ).resolves.toBe(false);
    });

    it.each<[string, ContextOptions, Parameters<typeof setup>[0]]>([
      ['an unsaved Grant', { grantIssuedAt: undefined }, {}],
      ['a consent submission', { result: { consent: { grantId: 'grant_1' } } }, {}],
      ['no session', { withSession: false }, {}],
      ['only the organization resource', { resource: ReservedResource.Organization }, {}],
      ['a first-party application', {}, { isThirdParty: false }],
      ['the built-in device demo', { clientId: deviceDemoAppApplicationId }, {}],
      ['a CIMD client', { clientId: cimdClientId }, { isCimd: true }],
    ])('skips the lookup for %s', async (_, options, setupOptions) => {
      const { getCheck, findUserConsent } = setup(setupOptions);
      await expect(
        getCheck(userConsentRequiredReason).check(buildContext({ ...request, ...options }))
      ).resolves.toBe(false);
      expect(findUserConsent).not.toHaveBeenCalled();
    });

    it('skips the lookup when dev features are disabled', async () => {
      setDevFeaturesEnabled(false);
      const { getCheck, findUserConsent } = setup();
      await expect(getCheck(userConsentRequiredReason).check(buildContext(request))).resolves.toBe(
        false
      );
      expect(findUserConsent).not.toHaveBeenCalled();
    });
  });

  describe('organization_consent_required', () => {
    it.each([
      ['no consent row', null, true],
      [
        'a row missing an organization scope',
        buildConsentRow([orgRead.name], { [api]: [apiRead.name, apiWrite.name] }),
        true,
      ],
      [
        'a row missing an organization API scope',
        buildConsentRow([orgRead.name, orgWrite.name], { [api]: [apiRead.name] }),
        true,
      ],
      [
        'a row covering every requested scope',
        buildConsentRow([orgRead.name, orgWrite.name], { [api]: [apiRead.name, apiWrite.name] }),
        false,
      ],
      ['a legacy (NULL, NULL) row', buildConsentRow(null, null), false],
    ])('returns %s → %s', async (_, consentRow, expected) => {
      const { getCheck, findConsent, membershipExists } = setup({ consentRow });
      const check = getCheck(organizationConsentRequiredReason);

      await expect(check.check(buildContext({ organizationId }))).resolves.toBe(expected);
      expect(check.error).toBe('consent_required');
      expect(findConsent).toHaveBeenCalledWith(registeredClientId, accountId, organizationId);
      // Non-members and unconnected members must look the same under `prompt=none`.
      expect(membershipExists).not.toHaveBeenCalled();
    });

    it('skips an unselected organization only on resume and still checks existing approvals', async () => {
      const { getCheck, findConsent } = setup();
      const check = getCheck(organizationConsentRequiredReason);
      const result = { consent: { grantId: 'grant_1' } };

      await expect(check.check(buildContext({ organizationId, result }))).resolves.toBe(false);
      await expect(check.check(buildContext({ organizationId }))).resolves.toBe(true);

      findConsent.mockResolvedValue(
        buildConsentRow([orgRead.name, orgWrite.name], { [api]: [apiRead.name] })
      );
      await expect(check.check(buildContext({ organizationId, result }))).resolves.toBe(true);
    });

    it('ignores requested scopes the application does not enable, so they never loop', async () => {
      const { getCheck } = setup({
        consentRow: buildConsentRow([orgRead.name], { [api]: [apiRead.name] }),
      });

      await expect(
        getCheck(organizationConsentRequiredReason).check(
          buildContext({
            organizationId,
            scope: `openid ${UserScope.Organizations} ${orgRead.name} ${apiRead.name} api:disabled`,
          })
        )
      ).resolves.toBe(false);
    });

    it('only counts organization scopes for the resources the request names', async () => {
      const { getCheck } = setup({
        consentRow: buildConsentRow([orgRead.name, orgWrite.name], {}),
      });

      await expect(
        getCheck(organizationConsentRequiredReason).check(
          buildContext({ organizationId, resource: ReservedResource.Organization })
        )
      ).resolves.toBe(false);
    });

    it.each<[string, ContextOptions, Parameters<typeof setup>[0]]>([
      [
        'organization_id without UserScope.Organizations (branding only)',
        { organizationId, scope: `openid ${orgRead.name}` },
        {},
      ],
      ['no organization_id (Picker Mode)', {}, {}],
      ['no session', { organizationId, withSession: false }, {}],
      ['a first-party application', { organizationId }, { isThirdParty: false }],
      ['a CIMD client', { organizationId, clientId: cimdClientId }, { isCimd: true }],
    ])('does not prompt for %s', async (_, contextOptions, setupOptions) => {
      const { getCheck, findConsent } = setup(setupOptions);

      await expect(
        getCheck(organizationConsentRequiredReason).check(buildContext(contextOptions))
      ).resolves.toBe(false);
      expect(findConsent).not.toHaveBeenCalled();
    });

    it('does not prompt when dev features are disabled', async () => {
      setDevFeaturesEnabled(false);
      const { getCheck, findConsent } = setup();

      await expect(
        getCheck(organizationConsentRequiredReason).check(buildContext({ organizationId }))
      ).resolves.toBe(false);
      expect(findConsent).not.toHaveBeenCalled();
    });
  });

  describe('legacy_rejected_scopes', () => {
    const healableContext: ContextOptions = {
      rejectedResources: { [api]: `${apiRead.name} api:disabled` },
      resourceServers: { [api]: `${apiRead.name} ${apiWrite.name}` },
      scope: `openid ${apiRead.name} api:disabled`,
    };

    it('prompts when the Grant rejects a requested candidate scope', async () => {
      const { getCheck } = setup();
      const check = getCheck(legacyRejectedScopesReason);

      await expect(check.check(buildContext(healableContext))).resolves.toBe(true);
      expect(check.error).toBe('consent_required');
    });

    it.each<[string, ContextOptions, Parameters<typeof setup>[0]]>([
      [
        'a rejected scope the application no longer offers',
        { ...healableContext, rejectedResources: { [api]: 'api:disabled' } },
        {},
      ],
      [
        'a rejected scope the request does not ask for',
        { ...healableContext, scope: `openid ${apiWrite.name}` },
        {},
      ],
      ['a Grant without rejected scopes', { ...healableContext, rejectedResources: undefined }, {}],
      [
        'the pass right after a consent submission',
        { ...healableContext, result: { consent: { grantId: 'grant_1' } } },
        {},
      ],
      ['a first-party application', healableContext, { isThirdParty: false }],
      ['a CIMD client', { ...healableContext, clientId: cimdClientId }, { isCimd: true }],
    ])('does not prompt for %s', async (_, contextOptions, setupOptions) => {
      const { getCheck } = setup(setupOptions);

      await expect(
        getCheck(legacyRejectedScopesReason).check(buildContext(contextOptions))
      ).resolves.toBe(false);
    });

    it('does not prompt when dev features are disabled', async () => {
      setDevFeaturesEnabled(false);
      const { getCheck } = setup();

      await expect(
        getCheck(legacyRejectedScopesReason).check(buildContext(healableContext))
      ).resolves.toBe(false);
    });
  });
});

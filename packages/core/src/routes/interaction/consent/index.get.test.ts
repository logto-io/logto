import { ReservedResource, ReservedScope, UserScope } from '@logto/core-kit';
import {
  consentInfoResponseGuard,
  defaultTenantId,
  organizationConsentScopesResponseGuard,
  type MissingResourceScopes,
} from '@logto/schemas';

import { mockUser } from '#src/__mocks__/index.js';
import { EnvSet } from '#src/env-set/index.js';

import consentRoutes from './index.js';
import {
  apiResource,
  createConsentRouteTestSetup,
  extraApiResource,
  extraBillingScope,
  firstPartyApp,
  orgA,
  orgApiReadScope,
  orgApiWriteScope,
  orgB,
  orgC,
  orgReadScope,
  orgWriteScope,
  thirdPartyApp,
  type SetupConsentRouteOptions,
} from './index.test-utils.js';

const setupConsentRouteTest = createConsentRouteTestSetup(consentRoutes);

const summarizeScopes = (list: readonly MissingResourceScopes[] = []) =>
  list.map(({ resource: { indicator }, scopes }) => ({
    indicator,
    scopes: scopes.map(({ name }) => name),
  }));

const originalIsDevFeaturesEnabled = EnvSet.values.isDevFeaturesEnabled;

afterAll(() => {
  Reflect.set(EnvSet.values, 'isDevFeaturesEnabled', originalIsDevFeaturesEnabled);
});

describe('GET /interaction/consent', () => {
  it('returns Picker Mode with unconnected-first sorting, lightweight non-initial orgs, and zero live-role queries even when organizations is not in missingOIDCScope', async () => {
    const { requester, spies } = setupConsentRouteTest({
      connectedOrgIds: [orgA.id],
      userOrganizations: [
        { id: orgA.id, name: orgA.name },
        { id: orgB.id, name: orgB.name },
        { id: orgC.id, name: orgC.name },
      ],
      consentRows: {
        [orgA.id]: {
          tenantId: defaultTenantId,
          applicationId: thirdPartyApp.id,
          userId: mockUser.id,
          organizationId: orgA.id,
          organizationScopes: [orgReadScope.name],
          resourceScopes: { [apiResource.indicator]: [orgApiReadScope.name] },
        },
        [orgB.id]: null,
      },
      promptDetails: {
        missingOIDCScope: [],
        missingResourceScopes: {},
      },
    });

    const response = await requester.get('/interaction/consent');
    const body = consentInfoResponseGuard.parse(response.body);

    expect(response.status).toBe(200);
    expect(body.organizationId).toBeUndefined();
    expect(body.organizations?.[0]).toMatchObject({
      id: orgB.id,
      name: orgB.name,
      isConnected: false,
      consentedResourceScopes: [],
    });
    expect(summarizeScopes(body.organizations?.[0]?.missingResourceScopes)).toEqual([
      {
        indicator: ReservedResource.Organization,
        scopes: [orgReadScope.name, orgWriteScope.name],
      },
      {
        indicator: apiResource.indicator,
        scopes: [orgApiReadScope.name, orgApiWriteScope.name],
      },
    ]);
    expect(body.organizations?.slice(1)).toEqual([
      { id: orgC.id, name: orgC.name, isConnected: false },
      { id: orgA.id, name: orgA.name, isConnected: true },
    ]);
    expect(spies.getOrganizationIdsAndNamesByUserId).toHaveBeenCalledWith(mockUser.id);
    expect(spies.findOrganizationIds).toHaveBeenCalledWith(thirdPartyApp.id, mockUser.id);
    expect(spies.getOrganizationsByUserId).not.toHaveBeenCalled();
    expect(spies.getUserResourceScopes).not.toHaveBeenCalled();
    expect(spies.findConsent).toHaveBeenCalledTimes(1);
    expect(spies.findConsent).toHaveBeenCalledWith(thirdPartyApp.id, mockUser.id, orgB.id);
  });

  it('returns empty organizations array in Picker Mode when user belongs to 0 organizations', async () => {
    const { requester, spies } = setupConsentRouteTest({ userOrganizations: [] });

    const response = await requester.get('/interaction/consent');
    const body = consentInfoResponseGuard.parse(response.body);

    expect(response.status).toBe(200);
    expect(body.organizations).toEqual([]);
    expect(body.organizationId).toBeUndefined();
    expect(spies.findConsent).not.toHaveBeenCalled();
  });

  it('returns Bound Mode with top-level organizationId and 1 target org splitting missing vs consented scopes', async () => {
    const { requester, spies } = setupConsentRouteTest({
      interactionParams: { organization_id: orgA.id },
      consentRows: {
        [orgA.id]: {
          tenantId: defaultTenantId,
          applicationId: thirdPartyApp.id,
          userId: mockUser.id,
          organizationId: orgA.id,
          organizationScopes: [orgReadScope.name],
          resourceScopes: {
            [apiResource.indicator]: [orgApiReadScope.name],
            [extraApiResource.indicator]: [extraBillingScope.name],
          },
        },
      },
    });

    const response = await requester.get('/interaction/consent');
    const body = consentInfoResponseGuard.parse(response.body);

    expect(response.status).toBe(200);
    expect(body.organizationId).toBe(orgA.id);
    expect(body.organizations).toHaveLength(1);
    expect(body.organizations?.[0]).toMatchObject({
      id: orgA.id,
      name: orgA.name,
      isConnected: true,
    });
    expect(summarizeScopes(body.organizations?.[0]?.missingResourceScopes)).toEqual([
      { indicator: ReservedResource.Organization, scopes: [orgWriteScope.name] },
      { indicator: apiResource.indicator, scopes: [orgApiWriteScope.name] },
    ]);
    expect(summarizeScopes(body.organizations?.[0]?.consentedResourceScopes)).toEqual([
      { indicator: ReservedResource.Organization, scopes: [orgReadScope.name] },
      { indicator: apiResource.indicator, scopes: [orgApiReadScope.name] },
      { indicator: extraApiResource.indicator, scopes: [extraBillingScope.name] },
    ]);
    expect(spies.getOrganizationIdsAndNamesByUserId).not.toHaveBeenCalled();
    expect(spies.getUserResourceScopes).not.toHaveBeenCalled();
  });

  it('blocks Bound Mode non-members with 403 organization.require_membership before reading org scopes', async () => {
    const { requester, spies } = setupConsentRouteTest({
      interactionParams: { organization_id: orgC.id },
      memberOrgIds: [orgA.id],
    });

    const response = await requester.get('/interaction/consent');

    expect(response.status).toBe(403);
    expect(response.body).toMatchObject({ code: 'organization.require_membership' });
    expect(spies.findOrganizationById).not.toHaveBeenCalled();
    expect(spies.findConsent).not.toHaveBeenCalled();
  });

  it('ignores organization_id for personal-only requests without UserScope.Organizations', async () => {
    const { requester, spies } = setupConsentRouteTest({
      interactionParams: {
        organization_id: orgC.id,
        scope: `${ReservedScope.OpenId} ${UserScope.Profile}`,
      },
      memberOrgIds: [],
    });

    const response = await requester.get('/interaction/consent');
    const body = consentInfoResponseGuard.parse(response.body);

    expect(response.status).toBe(200);
    expect(body.organizationId).toBeUndefined();
    expect(body.organizations).toEqual([]);
    expect(spies.organizationMembershipExists).not.toHaveBeenCalled();
  });

  it.each<[string, SetupConsentRouteOptions]>([
    ['isDevFeaturesEnabled is false', { isDevFeaturesEnabled: false }],
    ['application is first-party', { app: firstPartyApp }],
    ['client is CIMD', { cimdClientId: 'https://client.example.com/metadata.json' }],
  ])('preserves legacy behavior when %s', async (_label, options) => {
    const { requester, spies } = setupConsentRouteTest({
      ...options,
      interactionParams: { organization_id: orgA.id },
      promptDetails: {
        missingOIDCScope: [UserScope.Organizations],
        missingResourceScopes: {
          [apiResource.indicator]: [orgApiReadScope.name, orgApiWriteScope.name],
        },
      },
    });

    const response = await requester.get('/interaction/consent');
    const body = consentInfoResponseGuard.parse(response.body);

    expect(response.status).toBe(200);
    expect(body.organizationId).toBeUndefined();
    expect(body.organizations).toHaveLength(2);
    expect(body.organizations?.[0]).not.toHaveProperty('isConnected');
    expect(body.organizations?.[0]).not.toHaveProperty('consentedResourceScopes');
    expect(spies.getOrganizationsByUserId).toHaveBeenCalledWith(mockUser.id);
    expect(spies.getOrganizationIdsAndNamesByUserId).not.toHaveBeenCalled();
  });
});

describe('GET /interaction/consent/organizations/:organizationId', () => {
  it('returns per-org consented and missing scopes via single findConsent lookup without live-role queries', async () => {
    const { requester, spies } = setupConsentRouteTest({
      consentRows: {
        [orgA.id]: {
          tenantId: defaultTenantId,
          applicationId: thirdPartyApp.id,
          userId: mockUser.id,
          organizationId: orgA.id,
          organizationScopes: [orgReadScope.name],
          resourceScopes: { [apiResource.indicator]: [orgApiReadScope.name] },
        },
      },
    });

    const response = await requester.get(`/interaction/consent/organizations/${orgA.id}`);
    const body = organizationConsentScopesResponseGuard.parse(response.body);

    expect(response.status).toBe(200);
    expect(body.isConnected).toBe(true);
    expect(summarizeScopes(body.missingResourceScopes)).toEqual([
      { indicator: ReservedResource.Organization, scopes: [orgWriteScope.name] },
      { indicator: apiResource.indicator, scopes: [orgApiWriteScope.name] },
    ]);
    expect(summarizeScopes(body.consentedResourceScopes)).toEqual([
      { indicator: ReservedResource.Organization, scopes: [orgReadScope.name] },
      { indicator: apiResource.indicator, scopes: [orgApiReadScope.name] },
    ]);
    expect(spies.findConsent).toHaveBeenCalledTimes(1);
    expect(spies.findConsent).toHaveBeenCalledWith(thirdPartyApp.id, mockUser.id, orgA.id);
    expect(spies.getUserResourceScopes).not.toHaveBeenCalled();
  });

  it.each<[string, SetupConsentRouteOptions, string, string]>([
    [
      'another organization in Bound Mode',
      { interactionParams: { organization_id: orgA.id } },
      orgB.id,
      'organizationId does not match the bound organization_id',
    ],
    [
      'first-party applications',
      { app: firstPartyApp },
      orgA.id,
      'organization consent scopes endpoint is only available for registered third-party applications',
    ],
    [
      'CIMD clients',
      { cimdClientId: 'https://client.example.com/metadata.json' },
      orgA.id,
      'organization consent scopes endpoint is only available for registered third-party applications',
    ],
    [
      'interactions without the organizations scope',
      { interactionParams: { scope: `${ReservedScope.OpenId} ${UserScope.Profile}` } },
      orgA.id,
      'organizations scope is required',
    ],
  ])(
    'rejects %s with 400 invalid_request',
    async (_label, options, targetOrganizationId, expectedDescription) => {
      const { requester, spies } = setupConsentRouteTest(options);
      const response = await requester.get(
        `/interaction/consent/organizations/${targetOrganizationId}`
      );

      expect(response.status).toBe(400);
      expect(response.body).toMatchObject({
        code: 'oidc.invalid_request',
        error: 'invalid_request',
        error_description: expectedDescription,
      });
      expect(spies.findConsent).not.toHaveBeenCalled();
    }
  );
});

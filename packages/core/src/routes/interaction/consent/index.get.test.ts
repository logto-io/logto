import { ReservedResource, ReservedScope, UserScope } from '@logto/core-kit';
import {
  consentInfoResponseGuard,
  type ConsentedResourceScopes,
  defaultTenantId,
  deviceDemoAppApplicationId,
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
  personalScope,
  thirdPartyApp,
  type SetupConsentRouteOptions,
} from './index.test-utils.js';

const { jest } = import.meta;
const setupConsentRouteTest = createConsentRouteTestSetup(consentRoutes);

const buildUserConsent = (resourceScopes: ConsentedResourceScopes) => ({
  tenantId: defaultTenantId,
  applicationId: thirdPartyApp.id,
  userId: mockUser.id,
  createdAt: 0,
  resourceScopes,
});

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
  it('separates requested user scopes from prior approvals across sessions and APIs', async () => {
    const { requester, spies, libraries } = setupConsentRouteTest({
      interactionParams: {
        scope: `openid profile ${personalScope.name} ${extraBillingScope.name} ${orgApiWriteScope.name}`,
        resource: apiResource.indicator,
      },
      promptDetails: {
        missingOIDCScope: [UserScope.Profile],
        // The Grant lacks a prior user approval but already covers billing:read via an organization.
        missingResourceScopes: { [apiResource.indicator]: [personalScope.name] },
      },
    });
    spies.findUserConsent.mockResolvedValue(
      buildUserConsent({
        [apiResource.indicator]: [personalScope.name, orgApiWriteScope.name],
        [extraApiResource.indicator]: [extraBillingScope.name],
      })
    );
    // Write is now organization-only. The user approved billing:read only for the Billing API.
    const projectBillingScope = { ...orgApiReadScope, name: extraBillingScope.name };
    const getEnabledScopes = jest
      .spyOn(libraries.applications, 'getApplicationUserConsentResourceScopes')
      .mockResolvedValue([
        { resource: apiResource, scopes: [personalScope, projectBillingScope] },
        { resource: extraApiResource, scopes: [extraBillingScope] },
      ]);

    const response = await requester.get('/interaction/consent').expect(200);
    const body = consentInfoResponseGuard.parse(response.body);

    expect(summarizeScopes(body.consentedResourceScopes)).toEqual([
      { indicator: apiResource.indicator, scopes: [personalScope.name] },
      { indicator: extraApiResource.indicator, scopes: [extraBillingScope.name] },
    ]);
    expect(summarizeScopes(body.missingResourceScopes)).toEqual([
      { indicator: apiResource.indicator, scopes: [projectBillingScope.name] },
    ]);
    expect(body.missingOIDCScope).toEqual([UserScope.Profile]);
    expect(spies.findUserConsent).toHaveBeenCalledWith(thirdPartyApp.id, mockUser.id);
    expect(getEnabledScopes).toHaveBeenCalledTimes(1);
    expect(spies.upsertUserConsentedScopes).not.toHaveBeenCalled();
  });

  it.each([
    { state: 'missing', record: null },
    { state: 'empty', record: buildUserConsent({}) },
  ])(
    'lists requested user scopes as missing when the consent record is $state',
    async ({ record }) => {
      const { requester, spies } = setupConsentRouteTest({
        interactionParams: { scope: `openid ${personalScope.name}` },
        promptDetails: { missingResourceScopes: {} },
      });
      spies.findUserConsent.mockResolvedValue(record);
      const response = await requester.get('/interaction/consent').expect(200);
      const body = consentInfoResponseGuard.parse(response.body);

      expect(body.consentedResourceScopes).toEqual([]);
      expect(summarizeScopes(body.missingResourceScopes)).toEqual([
        { indicator: apiResource.indicator, scopes: [personalScope.name] },
      ]);
    }
  );

  it('omits enabled user scopes when the request targets another API', async () => {
    const { requester } = setupConsentRouteTest({
      interactionParams: {
        scope: `openid ${personalScope.name}`,
        resource: extraApiResource.indicator,
      },
    });
    const response = await requester.get('/interaction/consent').expect(200);

    expect(response.body.missingResourceScopes).toEqual([]);
  });

  it('does not look up user consent for the built-in device demo', async () => {
    const { requester, spies } = setupConsentRouteTest({
      app: { ...thirdPartyApp, id: deviceDemoAppApplicationId },
      interactionParams: { scope: 'openid profile', resource: undefined, redirect_uri: undefined },
      promptDetails: { missingOIDCScope: [UserScope.Profile] },
    });
    const response = await requester.get('/interaction/consent').expect(200);

    expect(response.body.missingOIDCScope).toEqual([UserScope.Profile]);
    expect(response.body).not.toHaveProperty('organizationConsent');
    expect(response.body).not.toHaveProperty('consentedResourceScopes');
    expect(spies.findUserConsent).not.toHaveBeenCalled();
  });

  it('returns Picker Mode with full consent state for every org in query order, and fixed queries even when organizations is not in missingOIDCScope', async () => {
    const { requester, spies } = setupConsentRouteTest({
      // The fully covered org comes last from the query; reordering by consent state would move it.
      userOrganizations: [
        { id: orgB.id, name: orgB.name },
        { id: orgC.id, name: orgC.name },
        { id: orgA.id, name: orgA.name },
      ],
      consentRows: {
        // Fully covers the current request.
        [orgA.id]: {
          tenantId: defaultTenantId,
          applicationId: thirdPartyApp.id,
          userId: mockUser.id,
          organizationId: orgA.id,
          organizationScopes: [orgReadScope.name, orgWriteScope.name],
          resourceScopes: {
            [apiResource.indicator]: [orgApiReadScope.name, orgApiWriteScope.name],
          },
        },
        // Connected, but the current request adds new scopes.
        [orgC.id]: {
          tenantId: defaultTenantId,
          applicationId: thirdPartyApp.id,
          userId: mockUser.id,
          organizationId: orgC.id,
          organizationScopes: [orgReadScope.name],
          resourceScopes: { [apiResource.indicator]: [orgApiReadScope.name] },
        },
      },
      promptDetails: {
        missingOIDCScope: [],
        missingResourceScopes: {},
      },
    });

    const response = await requester.get('/interaction/consent');
    const body = consentInfoResponseGuard.parse(response.body);
    const summarizeOrganization = (id: string) => {
      const organization = body.organizations?.find((item) => item.id === id);
      return {
        isOrganizationConsented: organization?.isOrganizationConsented,
        missing: summarizeScopes(organization?.missingResourceScopes),
        consented: summarizeScopes(organization?.consentedResourceScopes),
      };
    };

    expect(response.status).toBe(200);
    expect(body.organizationId).toBeUndefined();
    expect(body.organizations?.map(({ id }) => id)).toEqual([orgB.id, orgC.id, orgA.id]);
    expect(summarizeOrganization(orgB.id)).toEqual({
      isOrganizationConsented: false,
      missing: [
        {
          indicator: ReservedResource.Organization,
          scopes: [orgReadScope.name, orgWriteScope.name],
        },
        { indicator: apiResource.indicator, scopes: [orgApiReadScope.name, orgApiWriteScope.name] },
      ],
      consented: [],
    });
    expect(summarizeOrganization(orgC.id)).toEqual({
      isOrganizationConsented: true,
      missing: [
        { indicator: ReservedResource.Organization, scopes: [orgWriteScope.name] },
        { indicator: apiResource.indicator, scopes: [orgApiWriteScope.name] },
      ],
      consented: [
        { indicator: ReservedResource.Organization, scopes: [orgReadScope.name] },
        { indicator: apiResource.indicator, scopes: [orgApiReadScope.name] },
      ],
    });
    expect(summarizeOrganization(orgA.id)).toEqual({
      isOrganizationConsented: true,
      missing: [],
      consented: [
        {
          indicator: ReservedResource.Organization,
          scopes: [orgReadScope.name, orgWriteScope.name],
        },
        { indicator: apiResource.indicator, scopes: [orgApiReadScope.name, orgApiWriteScope.name] },
      ],
    });
    expect(spies.getOrganizationIdsAndNamesByUserId).toHaveBeenCalledWith(mockUser.id);
    expect(spies.findConsents).toHaveBeenCalledTimes(1);
    expect(spies.findConsents).toHaveBeenCalledWith(thirdPartyApp.id, mockUser.id, undefined);
    expect(spies.getOrganizationsByUserId).not.toHaveBeenCalled();
    expect(spies.getUserResourceScopes).not.toHaveBeenCalled();
  });

  it('returns empty organizations array in Picker Mode when user belongs to 0 organizations', async () => {
    const { requester } = setupConsentRouteTest({ userOrganizations: [] });

    const response = await requester.get('/interaction/consent');
    const body = consentInfoResponseGuard.parse(response.body);

    expect(response.status).toBe(200);
    expect(body.organizationConsent).toBe(true);
    expect(body.organizations).toEqual([]);
    expect(body.organizationId).toBeUndefined();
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
      isOrganizationConsented: true,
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
    expect(spies.findConsents).toHaveBeenCalledWith(thirdPartyApp.id, mockUser.id, orgA.id);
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
    expect(spies.findConsents).not.toHaveBeenCalled();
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
    expect(body).not.toHaveProperty('organizationConsent');
    expect(body).not.toHaveProperty('consentedResourceScopes');
    expect(spies.findUserConsent).not.toHaveBeenCalled();
    expect(body.organizationId).toBeUndefined();
    expect(body.organizations).toHaveLength(2);
    expect(body.organizations?.[0]).not.toHaveProperty('isOrganizationConsented');
    expect(body.organizations?.[0]).not.toHaveProperty('consentedResourceScopes');
    expect(spies.getOrganizationsByUserId).toHaveBeenCalledWith(mockUser.id);
    expect(spies.getOrganizationIdsAndNamesByUserId).not.toHaveBeenCalled();
  });

  it('surfaces legacy Grant.rejected scopes as missing in the personal and organization columns without leaking unavailable scopes', async () => {
    const { requester, spies } = setupConsentRouteTest({
      interactionParams: {
        scope: `${ReservedScope.OpenId} ${UserScope.Organizations} ${personalScope.name} ${orgApiReadScope.name} ${orgApiWriteScope.name} unknown:scope`,
      },
      userOrganizations: [{ id: orgA.id, name: orgA.name }],
      consentRows: {
        [orgA.id]: {
          tenantId: defaultTenantId,
          applicationId: thirdPartyApp.id,
          userId: mockUser.id,
          organizationId: orgA.id,
          organizationScopes: [],
          resourceScopes: {
            [apiResource.indicator]: [orgApiReadScope.name, orgApiWriteScope.name],
          },
        },
      },
      promptDetails: { missingOIDCScope: [], missingResourceScopes: {} },
      grantRejectedResources: {
        [apiResource.indicator]: `${personalScope.name} ${orgApiWriteScope.name} unknown:scope`,
      },
    });
    spies.findUserConsent.mockResolvedValue(
      buildUserConsent({ [apiResource.indicator]: [personalScope.name] })
    );

    const response = await requester.get('/interaction/consent');
    const body = consentInfoResponseGuard.parse(response.body);

    expect(response.status).toBe(200);
    expect(spies.findGrant).toHaveBeenCalledWith('session-grant');
    expect(body.consentedResourceScopes).toEqual([]);
    // The org-level `org_api:write` stays out of the personal column.
    expect(summarizeScopes(body.missingResourceScopes)).toEqual([
      { indicator: apiResource.indicator, scopes: [personalScope.name] },
    ]);
    expect(body.organizations?.[0]).toMatchObject({ id: orgA.id, isOrganizationConsented: true });
    expect(summarizeScopes(body.organizations?.[0]?.missingResourceScopes)).toEqual([
      { indicator: apiResource.indicator, scopes: [orgApiWriteScope.name] },
    ]);
    expect(summarizeScopes(body.organizations?.[0]?.consentedResourceScopes)).toEqual([
      { indicator: apiResource.indicator, scopes: [orgApiReadScope.name] },
    ]);
  });

  it.each<[string, SetupConsentRouteOptions]>([
    ['dev features are disabled', { isDevFeaturesEnabled: false }],
    ['the application is first-party', { app: firstPartyApp }],
  ])('does not read the session Grant when %s', async (_, options) => {
    const { requester, spies } = setupConsentRouteTest({
      ...options,
      grantRejectedResources: { [apiResource.indicator]: orgApiWriteScope.name },
    });

    const response = await requester.get('/interaction/consent');

    expect(response.status).toBe(200);
    expect(spies.findGrant).not.toHaveBeenCalled();
  });
});

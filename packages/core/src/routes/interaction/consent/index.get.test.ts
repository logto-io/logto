import { ReservedResource, ReservedScope, UserScope } from '@logto/core-kit';
import {
  consentInfoResponseGuard,
  defaultTenantId,
  type MissingResourceScopes,
  organizationConsentScopesResponseGuard,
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
} from './index.test-utils.js';

const summarizeMissingResourceScopes = (list: readonly MissingResourceScopes[] = []) =>
  list.map(({ resource: { indicator }, scopes }) => ({
    indicator,
    scopes: scopes.map(({ name }) => name),
  }));

const setupConsentRouteTest = createConsentRouteTestSetup(consentRoutes);

describe('consent GET routes (incremental organization consent)', () => {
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
      expect(body.organizations).toEqual([
        {
          id: orgB.id,
          name: orgB.name,
          isConnected: false,
          consentedResourceScopes: [],
          missingResourceScopes: [
            {
              resource: {
                id: ReservedResource.Organization,
                name: ReservedResource.Organization,
                indicator: ReservedResource.Organization,
              },
              scopes: [
                {
                  id: orgReadScope.id,
                  name: orgReadScope.name,
                  description: orgReadScope.description,
                },
                {
                  id: orgWriteScope.id,
                  name: orgWriteScope.name,
                  description: orgWriteScope.description,
                },
              ],
            },
            {
              resource: {
                id: apiResource.id,
                name: apiResource.name,
                indicator: apiResource.indicator,
              },
              scopes: [
                {
                  id: orgApiReadScope.id,
                  name: orgApiReadScope.name,
                  description: orgApiReadScope.description,
                },
                {
                  id: orgApiWriteScope.id,
                  name: orgApiWriteScope.name,
                  description: orgApiWriteScope.description,
                },
              ],
            },
          ],
        },
        { id: orgC.id, name: orgC.name, isConnected: false },
        { id: orgA.id, name: orgA.name, isConnected: true },
      ]);
      expect(spies.getOrganizationIdsAndNamesByUserId).toHaveBeenCalledWith(mockUser.id);
      expect(spies.getOrganizationsByUserId).not.toHaveBeenCalled();
      expect(spies.getUserResourceScopes).not.toHaveBeenCalled();
      expect(spies.findConsent).toHaveBeenCalledTimes(1);
      expect(spies.findConsent).toHaveBeenCalledWith({
        applicationId: thirdPartyApp.id,
        userId: mockUser.id,
        organizationId: orgB.id,
      });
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
      expect(
        summarizeMissingResourceScopes(body.organizations?.[0]?.missingResourceScopes)
      ).toEqual([
        { indicator: ReservedResource.Organization, scopes: [orgWriteScope.name] },
        { indicator: apiResource.indicator, scopes: [orgApiWriteScope.name] },
      ]);
      expect(
        summarizeMissingResourceScopes(body.organizations?.[0]?.consentedResourceScopes)
      ).toEqual([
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

    it('preserves legacy behavior when isDevFeaturesEnabled is false or client is CIMD', async () => {
      const flagOff = setupConsentRouteTest({
        isDevFeaturesEnabled: false,
        promptDetails: {
          missingOIDCScope: [UserScope.Organizations],
          missingResourceScopes: {
            [apiResource.indicator]: [orgApiReadScope.name, orgApiWriteScope.name],
          },
        },
      });

      const flagOffResponse = await flagOff.requester.get('/interaction/consent');
      const flagOffBody = consentInfoResponseGuard.parse(flagOffResponse.body);

      expect(flagOffResponse.status).toBe(200);
      expect(flagOffBody.organizationId).toBeUndefined();
      expect(flagOffBody.organizations).toHaveLength(2);
      expect(flagOffBody.organizations?.[0]).not.toHaveProperty('isConnected');
      expect(flagOffBody.organizations?.[0]).not.toHaveProperty('consentedResourceScopes');
      expect(flagOff.spies.getOrganizationsByUserId).toHaveBeenCalledWith(mockUser.id);
      expect(flagOff.spies.getOrganizationIdsAndNamesByUserId).not.toHaveBeenCalled();

      const cimd = setupConsentRouteTest({
        isDevFeaturesEnabled: true,
        cimdClientId: 'https://client.example.com/metadata.json',
        promptDetails: {
          missingOIDCScope: [UserScope.Organizations],
          missingResourceScopes: { [apiResource.indicator]: [orgApiReadScope.name] },
        },
      });

      const cimdResponse = await cimd.requester.get('/interaction/consent');
      const cimdBody = consentInfoResponseGuard.parse(cimdResponse.body);

      expect(cimdResponse.status).toBe(200);
      expect(cimdBody.organizationId).toBeUndefined();
      expect(cimdBody.organizations?.[0]).not.toHaveProperty('isConnected');
      expect(cimd.spies.getOrganizationsByUserId).toHaveBeenCalledWith(mockUser.id);
      expect(cimd.spies.getOrganizationIdsAndNamesByUserId).not.toHaveBeenCalled();
    });
  });

  describe('GET /interaction/consent/organizations/:organizationId', () => {
    it('returns 404 when isDevFeaturesEnabled is false', async () => {
      const { requester } = setupConsentRouteTest({ isDevFeaturesEnabled: false });
      const response = await requester.get(`/interaction/consent/organizations/${orgA.id}`);

      expect(response.status).toBe(404);
    });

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
      expect(body.missingResourceScopes).toHaveLength(2);
      expect(body.consentedResourceScopes).toHaveLength(2);
      expect(spies.findConsent).toHaveBeenCalledTimes(1);
      expect(spies.getUserResourceScopes).not.toHaveBeenCalled();
    });

    it('blocks non-members with 403 organization.require_membership', async () => {
      const { requester, spies } = setupConsentRouteTest({ memberOrgIds: [orgA.id] });
      const response = await requester.get(`/interaction/consent/organizations/${orgB.id}`);

      expect(response.status).toBe(403);
      expect(response.body).toMatchObject({ code: 'organization.require_membership' });
      expect(spies.findConsent).not.toHaveBeenCalled();
    });

    it('rejects requests for another org in Bound Mode, first-party apps, CIMD clients, and missing organizations scope', async () => {
      const bound = setupConsentRouteTest({
        interactionParams: { organization_id: orgA.id },
        memberOrgIds: [orgA.id, orgB.id],
      });
      const boundResponse = await bound.requester.get(
        `/interaction/consent/organizations/${orgB.id}`
      );
      expect(boundResponse.status).toBe(400);

      const firstParty = setupConsentRouteTest({ app: firstPartyApp });
      const firstPartyResponse = await firstParty.requester.get(
        `/interaction/consent/organizations/${orgA.id}`
      );
      expect(firstPartyResponse.status).toBe(400);

      const cimd = setupConsentRouteTest({
        cimdClientId: 'https://client.example.com/metadata.json',
      });
      const cimdResponse = await cimd.requester.get(
        `/interaction/consent/organizations/${orgA.id}`
      );
      expect(cimdResponse.status).toBe(400);

      const noOrgScope = setupConsentRouteTest({
        interactionParams: { scope: `${ReservedScope.OpenId} ${UserScope.Profile}` },
      });
      const noOrgScopeResponse = await noOrgScope.requester.get(
        `/interaction/consent/organizations/${orgA.id}`
      );
      expect(noOrgScopeResponse.status).toBe(400);
    });
  });
});

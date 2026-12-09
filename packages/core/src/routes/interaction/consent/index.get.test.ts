import { ReservedResource, ReservedScope, UserScope } from '@logto/core-kit';
import {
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
  firstPartyApp,
  orgA,
  orgApiReadScope,
  orgApiWriteScope,
  orgB,
  orgReadScope,
  orgWriteScope,
  thirdPartyApp,
  type SetupConsentRouteOptions,
} from './index.test-utils.js';

const setupConsentRouteTest = createConsentRouteTestSetup(consentRoutes);

const summarizeScopes = (list: readonly MissingResourceScopes[]) =>
  list.map(({ resource: { indicator }, scopes }) => ({
    indicator,
    scopes: scopes.map(({ name }) => name),
  }));

describe('consent GET routes (incremental organization consent)', () => {
  const originalIsDevFeaturesEnabled = EnvSet.values.isDevFeaturesEnabled;

  afterAll(() => {
    Reflect.set(EnvSet.values, 'isDevFeaturesEnabled', originalIsDevFeaturesEnabled);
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

    it('allows Bound Mode lookup when organizationId matches the bound organization_id', async () => {
      const { requester } = setupConsentRouteTest({
        interactionParams: { organization_id: orgA.id },
      });

      const response = await requester.get(`/interaction/consent/organizations/${orgA.id}`);
      const body = organizationConsentScopesResponseGuard.parse(response.body);

      expect(response.status).toBe(200);
      expect(body.isConnected).toBe(false);
      expect(body.consentedResourceScopes).toEqual([]);
      expect(summarizeScopes(body.missingResourceScopes)).toEqual([
        {
          indicator: ReservedResource.Organization,
          scopes: [orgReadScope.name, orgWriteScope.name],
        },
        {
          indicator: apiResource.indicator,
          scopes: [orgApiReadScope.name, orgApiWriteScope.name],
        },
      ]);
    });

    it('blocks non-members with 403 organization.require_membership', async () => {
      const { requester, spies } = setupConsentRouteTest({ memberOrgIds: [orgA.id] });
      const response = await requester.get(`/interaction/consent/organizations/${orgB.id}`);

      expect(response.status).toBe(403);
      expect(response.body).toMatchObject({ code: 'organization.require_membership' });
      expect(spies.findConsent).not.toHaveBeenCalled();
    });

    it.each<{
      label: string;
      options: SetupConsentRouteOptions;
      targetOrganizationId: string;
      expectedDescription: string;
    }>([
      {
        label: 'another organization in Bound Mode',
        options: {
          interactionParams: { organization_id: orgA.id },
          memberOrgIds: [orgA.id, orgB.id],
        },
        targetOrganizationId: orgB.id,
        expectedDescription: 'organizationId does not match the bound organization_id',
      },
      {
        label: 'first-party applications',
        options: { app: firstPartyApp },
        targetOrganizationId: orgA.id,
        expectedDescription:
          'organization consent scopes endpoint is only available for registered third-party applications',
      },
      {
        label: 'CIMD clients',
        options: { cimdClientId: 'https://client.example.com/metadata.json' },
        targetOrganizationId: orgA.id,
        expectedDescription:
          'organization consent scopes endpoint is only available for registered third-party applications',
      },
      {
        label: 'interactions without the organizations scope',
        options: {
          interactionParams: { scope: `${ReservedScope.OpenId} ${UserScope.Profile}` },
        },
        targetOrganizationId: orgA.id,
        expectedDescription: 'organizations scope is required',
      },
    ])(
      'rejects $label with 400 invalid_request',
      async ({ options, targetOrganizationId, expectedDescription }) => {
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
});

import { ReservedScope, UserScope } from '@logto/core-kit';
import { defaultTenantId, organizationConsentScopesResponseGuard } from '@logto/schemas';

import { mockUser } from '#src/__mocks__/index.js';
import { EnvSet } from '#src/env-set/index.js';

import consentRoutes from './index.js';
import {
  apiResource,
  createConsentRouteTestSetup,
  firstPartyApp,
  orgA,
  orgApiReadScope,
  orgB,
  orgReadScope,
  thirdPartyApp,
} from './index.test-utils.js';

const setupConsentRouteTest = createConsentRouteTestSetup(consentRoutes);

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

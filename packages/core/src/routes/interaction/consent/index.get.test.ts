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

describe('GET /interaction/consent/organizations/:organizationId', () => {
  const originalIsDevFeaturesEnabled = EnvSet.values.isDevFeaturesEnabled;

  afterAll(() => {
    Reflect.set(EnvSet.values, 'isDevFeaturesEnabled', originalIsDevFeaturesEnabled);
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

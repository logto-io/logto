import { UserScope } from '@logto/core-kit';
import { deviceDemoAppApplicationId } from '@logto/schemas';

import { mockUser } from '#src/__mocks__/index.js';
import { resetDevFeaturesEnabled } from '#src/test-utils/dev-features.js';

import consentRoutes from './index.js';
import {
  apiResource,
  createConsentRouteTestSetup,
  extraApiResource,
  extraBillingScope,
  firstPartyApp,
  orgApiReadScope,
  orgApiWriteScope,
  personalScope,
  type SetupConsentRouteOptions,
  thirdPartyApp,
} from './index.test-utils.js';

const { jest } = import.meta;
const setupConsentRouteTest = createConsentRouteTestSetup(consentRoutes);

afterEach(() => {
  resetDevFeaturesEnabled();
});

it('records an empty approval for an OIDC-only legacy POST', async () => {
  const { requester, spies } = setupConsentRouteTest({
    interactionParams: { scope: 'openid profile', resource: undefined },
    promptDetails: { missingOIDCScope: [UserScope.Profile] },
  });

  await requester.post('/interaction/consent').send({}).expect(200);
  expect(spies.upsertUserConsentedScopes).toHaveBeenCalledWith({
    applicationId: thirdPartyApp.id,
    userId: mockUser.id,
    resourceScopes: {},
  });
});

it.each([
  ['a legacy POST', {}],
  ['an incremental POST without lists', { organizationConsent: true }],
  [
    'an incremental POST with both lists',
    {
      organizationConsent: true,
      approvedScopes: { user: { [apiResource.indicator]: [personalScope.name] }, organization: {} },
    },
  ],
])('records requested, enabled user scopes already in the Grant on %s', async (_, body) => {
  const { requester, spies, libraries } = setupConsentRouteTest({
    interactionParams: {
      scope: `openid profile ${personalScope.name} ${orgApiReadScope.name} ${extraBillingScope.name}`,
      resource: apiResource.indicator,
    },
    promptDetails: { missingOIDCScope: [UserScope.Profile], missingResourceScopes: {} },
  });
  jest.spyOn(libraries.applications, 'getApplicationUserConsentResourceScopes').mockResolvedValue([
    { resource: apiResource, scopes: [personalScope, orgApiWriteScope] },
    { resource: extraApiResource, scopes: [extraBillingScope] },
  ]);

  await requester.post('/interaction/consent').send(body).expect(200);
  expect(spies.upsertUserConsentedScopes).toHaveBeenCalledWith({
    applicationId: thirdPartyApp.id,
    userId: mockUser.id,
    resourceScopes: { [apiResource.indicator]: [personalScope.name] },
  });
});

it.each<[string, SetupConsentRouteOptions]>([
  ['first-party app', { app: firstPartyApp }],
  ['CIMD client', { cimdClientId: 'https://client.example.com/metadata.json' }],
  ['built-in device demo', { app: { ...thirdPartyApp, id: deviceDemoAppApplicationId } }],
])('does not store user consent for a %s', async (_label, options) => {
  const { requester, spies } = setupConsentRouteTest({
    ...options,
    interactionParams: { scope: 'openid profile' },
  });

  await requester.post('/interaction/consent').send({}).expect(200);
  await requester.post('/interaction/consent').send({ organizationConsent: true }).expect(200);
  expect(spies.upsertUserConsentedScopes).not.toHaveBeenCalled();
});

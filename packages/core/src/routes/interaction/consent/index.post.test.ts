import { ReservedResource, ReservedScope, UserScope } from '@logto/core-kit';
import { createMockUtils } from '@logto/shared/esm';

import { mockUser } from '#src/__mocks__/index.js';
import { EnvSet } from '#src/env-set/index.js';

import {
  apiResource,
  createConsentRouteTestSetup,
  extraApiResource,
  extraBillingScope,
  orgA,
  orgApiReadScope,
  orgApiWriteScope,
  orgB,
  orgReadScope,
  orgWriteScope,
  personalScope,
  thirdPartyApp,
} from './index.test-utils.js';

const { jest } = import.meta;
const { mockEsmWithActual } = createMockUtils(jest);

const consentMock = jest.fn(async () => 'https://client.example.com/resume');

await mockEsmWithActual('#src/libraries/session/index.js', () => ({
  consent: consentMock,
}));

const { default: consentRoutes } = await import('./index.js');
const setupConsentRouteTest = createConsentRouteTestSetup(consentRoutes);

describe('POST /interaction/consent (incremental organization consent)', () => {
  const originalIsDevFeaturesEnabled = EnvSet.values.isDevFeaturesEnabled;

  beforeEach(() => {
    consentMock.mockClear();
  });

  afterAll(() => {
    Reflect.set(EnvSet.values, 'isDevFeaturesEnabled', originalIsDevFeaturesEnabled);
  });

  it('merges valid requested org scopes into the chosen org and writes zero Grant.rejected in Picker Mode', async () => {
    const { requester, spies } = setupConsentRouteTest({
      promptDetails: {
        missingOIDCScope: [UserScope.Profile],
        missingResourceScopes: {
          [apiResource.indicator]: [personalScope.name, orgApiReadScope.name],
          [ReservedResource.Organization]: [orgReadScope.name],
        },
      },
    });

    const response = await requester.post('/interaction/consent').send({
      organizationConsent: true,
      organizationIds: [orgA.id],
    });

    expect(response.status).toBe(200);
    expect(response.body).toEqual({ redirectTo: 'https://client.example.com/resume' });
    expect(spies.upsertUserConsentedScopes).toHaveBeenCalledWith({
      applicationId: thirdPartyApp.id,
      userId: mockUser.id,
      resourceScopes: { [apiResource.indicator]: [personalScope.name] },
    });
    expect(spies.upsertUserConsentedScopes.mock.invocationCallOrder[0]).toBeLessThan(
      consentMock.mock.invocationCallOrder[0] ?? 0
    );
    expect(spies.upsertConsentedScopes).toHaveBeenCalledWith(
      {
        applicationId: thirdPartyApp.id,
        userId: mockUser.id,
        organizationId: orgA.id,
        organizationScopes: [orgReadScope.name, orgWriteScope.name],
        resourceScopes: {
          [apiResource.indicator]: [orgApiReadScope.name, orgApiWriteScope.name],
        },
      },
      {
        organizationScopes: [orgReadScope.name, orgWriteScope.name],
        resourceScopes: {
          [apiResource.indicator]: [orgApiReadScope.name, orgApiWriteScope.name],
          [extraApiResource.indicator]: [extraBillingScope.name],
        },
      }
    );
    expect(spies.insertConsentOrganizations).not.toHaveBeenCalled();
    expect(consentMock).toHaveBeenCalledWith(
      expect.objectContaining({
        missingOIDCScopes: [UserScope.Profile],
        resourceScopesToGrant: {
          [apiResource.indicator]: [
            personalScope.name,
            orgApiReadScope.name,
            orgApiWriteScope.name,
          ],
          [ReservedResource.Organization]: [orgReadScope.name, orgWriteScope.name],
        },
        resourceScopesToReject: {},
      })
    );
  });

  it('limits each section to requested, still enabled scopes listed there', async () => {
    const { requester, spies, libraries } = setupConsentRouteTest({
      interactionParams: {
        scope: [
          UserScope.Organizations,
          orgReadScope.name,
          orgWriteScope.name,
          orgApiReadScope.name,
          orgApiWriteScope.name,
          personalScope.name,
          extraBillingScope.name,
          'delete:project',
        ].join(' '),
      },
      promptDetails: {
        missingResourceScopes: {
          [apiResource.indicator]: [personalScope.name, orgApiReadScope.name],
          [ReservedResource.Organization]: [orgReadScope.name, orgWriteScope.name],
        },
      },
    });
    // The same API scope is enabled in both sections but approved only for the organization.
    jest
      .spyOn(libraries.applications, 'getApplicationUserConsentResourceScopes')
      .mockResolvedValue([{ resource: apiResource, scopes: [personalScope, orgApiReadScope] }]);

    const response = await requester.post('/interaction/consent').send({
      organizationConsent: true,
      organizationIds: [orgA.id],
      approvedScopes: {
        user: {
          [apiResource.indicator]: [personalScope.name, orgApiWriteScope.name],
          [ReservedResource.Organization]: [orgWriteScope.name],
        },
        organization: {
          [ReservedResource.Organization]: [orgReadScope.name],
          [apiResource.indicator]: [orgApiReadScope.name, 'delete:project'],
          [extraApiResource.indicator]: [extraBillingScope.name],
        },
      },
    });

    expect(response.status).toBe(200);
    expect(spies.upsertUserConsentedScopes).toHaveBeenCalledWith({
      applicationId: thirdPartyApp.id,
      userId: mockUser.id,
      resourceScopes: { [apiResource.indicator]: [personalScope.name] },
    });
    expect(spies.upsertConsentedScopes).toHaveBeenCalledWith(
      expect.objectContaining({
        organizationId: orgA.id,
        organizationScopes: [orgReadScope.name],
        resourceScopes: { [apiResource.indicator]: [orgApiReadScope.name] },
      }),
      expect.anything()
    );
    expect(consentMock).toHaveBeenCalledWith(
      expect.objectContaining({
        resourceScopesToGrant: {
          [apiResource.indicator]: [personalScope.name, orgApiReadScope.name],
          [ReservedResource.Organization]: [orgReadScope.name],
        },
      })
    );
  });

  it('adds no scopes when both sections were empty at GET and scopes are re-enabled before POST', async () => {
    const { requester, spies, libraries } = setupConsentRouteTest({
      interactionParams: {
        scope: `${UserScope.Organizations} ${personalScope.name} ${orgApiReadScope.name}`,
        organization_id: orgA.id,
      },
      promptDetails: {
        missingResourceScopes: {
          [apiResource.indicator]: [personalScope.name, orgApiReadScope.name],
        },
      },
    });
    jest
      .spyOn(libraries.applications, 'getApplicationUserConsentResourceScopes')
      .mockResolvedValueOnce([]);
    jest
      .spyOn(libraries.applications, 'getApplicationUserConsentOrganizationResourceScopes')
      .mockResolvedValueOnce([]);
    const page = await requester.get('/interaction/consent').expect(200);
    expect(page.body).toMatchObject({
      missingResourceScopes: [],
      organizations: [{ id: orgA.id, missingResourceScopes: [], consentedResourceScopes: [] }],
    });
    expect(spies.upsertConsentedScopes).not.toHaveBeenCalled();
    expect(spies.upsertUserConsentedScopes).not.toHaveBeenCalled();

    const response = await requester.post('/interaction/consent').send({
      organizationConsent: true,
      organizationIds: [orgA.id],
      approvedScopes: { user: {}, organization: {} },
    });

    expect(response.status).toBe(200);
    expect(spies.upsertUserConsentedScopes).toHaveBeenCalledWith({
      applicationId: thirdPartyApp.id,
      userId: mockUser.id,
      resourceScopes: {},
    });
    expect(spies.upsertConsentedScopes).toHaveBeenCalledWith(
      expect.objectContaining({ organizationScopes: [], resourceScopes: {} }),
      expect.anything()
    );
    expect(consentMock).toHaveBeenCalledWith(
      expect.objectContaining({ resourceScopesToGrant: {}, resourceScopesToReject: {} })
    );
  });

  it('enforces exact single organization matching organization_id in Bound Mode', async () => {
    const { requester, spies } = setupConsentRouteTest({
      interactionParams: { organization_id: orgA.id },
      memberOrgIds: [orgA.id, orgB.id],
    });

    const wrongOrgResponse = await requester.post('/interaction/consent').send({
      organizationConsent: true,
      organizationIds: [orgB.id],
    });
    expect(wrongOrgResponse.status).toBe(400);

    const emptyOrgResponse = await requester.post('/interaction/consent').send({
      organizationConsent: true,
      organizationIds: [],
    });
    expect(emptyOrgResponse.status).toBe(400);

    const multiOrgResponse = await requester.post('/interaction/consent').send({
      organizationConsent: true,
      organizationIds: [orgA.id, orgB.id],
    });
    expect(multiOrgResponse.status).toBe(400);

    expect(spies.upsertConsentedScopes).not.toHaveBeenCalled();

    const okResponse = await requester.post('/interaction/consent').send({
      organizationConsent: true,
      organizationIds: [orgA.id],
    });
    expect(okResponse.status).toBe(200);
    expect(spies.upsertConsentedScopes).toHaveBeenCalledTimes(1);
  });

  it('enforces single org in Picker Mode when user has >= 1 org, and allows empty organizationIds for 0-org user', async () => {
    const withOrgs = setupConsentRouteTest({
      userOrganizations: [
        { id: orgA.id, name: orgA.name },
        { id: orgB.id, name: orgB.name },
      ],
    });

    const emptyResponse = await withOrgs.requester.post('/interaction/consent').send({
      organizationConsent: true,
      organizationIds: [],
    });
    expect(emptyResponse.status).toBe(400);

    const multiResponse = await withOrgs.requester.post('/interaction/consent').send({
      organizationConsent: true,
      organizationIds: [orgA.id, orgB.id],
    });
    expect(multiResponse.status).toBe(400);

    const zeroOrgs = setupConsentRouteTest({ userOrganizations: [] });

    const zeroOrgResponse = await zeroOrgs.requester.post('/interaction/consent').send({
      organizationConsent: true,
      organizationIds: [],
      approvedScopes: { user: {}, organization: {} },
    });

    expect(zeroOrgResponse.status).toBe(200);
    expect(zeroOrgs.spies.upsertConsentedScopes).not.toHaveBeenCalled();
    expect(consentMock).toHaveBeenCalledWith(
      expect.objectContaining({
        resourceScopesToGrant: {
          [ReservedResource.Organization]: [orgReadScope.name, orgWriteScope.name],
          [apiResource.indicator]: [orgApiReadScope.name, orgApiWriteScope.name],
        },
        resourceScopesToReject: {},
      })
    );
  });

  it('blocks non-member submission with 403 organization.require_membership', async () => {
    const { requester, spies } = setupConsentRouteTest({ memberOrgIds: [orgA.id] });

    const response = await requester.post('/interaction/consent').send({
      organizationConsent: true,
      organizationIds: [orgB.id],
    });

    expect(response.status).toBe(403);
    expect(response.body).toMatchObject({ code: 'organization.require_membership' });
    expect(spies.upsertConsentedScopes).not.toHaveBeenCalled();
    expect(spies.upsertUserConsentedScopes).not.toHaveBeenCalled();
  });

  it('leaves organization consent unwritten when a requested resource was deleted before submission', async () => {
    const { requester, spies } = setupConsentRouteTest({
      promptDetails: {
        missingResourceScopes: { 'https://deleted.example.com': [personalScope.name] },
      },
    });

    const response = await requester.post('/interaction/consent').send({
      organizationConsent: true,
      organizationIds: [orgA.id],
    });

    expect(response.status).toBe(400);
    expect(spies.upsertConsentedScopes).not.toHaveBeenCalled();
    expect(consentMock).not.toHaveBeenCalled();
  });

  it('rejects organizationIds when organizationConsent=true on personal-only request without organizations scope', async () => {
    const { requester, spies } = setupConsentRouteTest({
      interactionParams: {
        scope: `${ReservedScope.OpenId} ${UserScope.Profile}`,
        resource: apiResource.indicator,
      },
      promptDetails: {
        missingOIDCScope: [UserScope.Profile],
        missingResourceScopes: { [apiResource.indicator]: [personalScope.name] },
      },
    });

    const badResponse = await requester.post('/interaction/consent').send({
      organizationConsent: true,
      organizationIds: [orgA.id],
    });
    expect(badResponse.status).toBe(400);

    const okResponse = await requester.post('/interaction/consent').send({
      organizationConsent: true,
    });

    expect(okResponse.status).toBe(200);
    expect(spies.upsertConsentedScopes).not.toHaveBeenCalled();
    expect(consentMock).toHaveBeenCalledWith(
      expect.objectContaining({
        resourceScopesToGrant: { [apiResource.indicator]: [personalScope.name] },
        resourceScopesToReject: {},
      })
    );
  });

  it('preserves legacy POST /consent behavior when organizationConsent is omitted or dev features are disabled', async () => {
    const omitted = setupConsentRouteTest({
      isDevFeaturesEnabled: true,
      promptDetails: {
        missingOIDCScope: [UserScope.Organizations],
        missingResourceScopes: {
          [apiResource.indicator]: [orgApiReadScope.name, orgApiWriteScope.name],
        },
      },
    });

    const legacyResponse = await omitted.requester.post('/interaction/consent').send({
      organizationIds: [orgA.id, orgB.id],
    });

    expect(legacyResponse.status).toBe(200);
    expect(omitted.spies.upsertUserConsentedScopes).toHaveBeenCalledWith({
      applicationId: thirdPartyApp.id,
      userId: mockUser.id,
      resourceScopes: {},
    });
    expect(omitted.spies.upsertConsentedScopes).not.toHaveBeenCalled();
    expect(omitted.spies.insertConsentOrganizations).toHaveBeenCalled();
    expect(consentMock).toHaveBeenCalledWith(
      expect.objectContaining({
        resourceScopesToReject: {
          [apiResource.indicator]: [orgApiWriteScope.name],
        },
      })
    );

    consentMock.mockClear();

    const flagOff = setupConsentRouteTest({
      isDevFeaturesEnabled: false,
      promptDetails: {
        missingOIDCScope: [UserScope.Organizations],
        missingResourceScopes: { [apiResource.indicator]: [orgApiReadScope.name] },
      },
    });

    const flagOffResponse = await flagOff.requester.post('/interaction/consent').send({
      organizationConsent: true,
      organizationIds: [orgA.id, orgB.id],
      // The legacy route must ignore this unknown field, even when it is malformed.
      approvedScopes: null,
    });

    expect(flagOffResponse.status).toBe(200);
    expect(flagOff.spies.upsertConsentedScopes).not.toHaveBeenCalled();
    expect(flagOff.spies.upsertUserConsentedScopes).not.toHaveBeenCalled();
    expect(flagOff.spies.insertConsentOrganizations).toHaveBeenCalled();
  });

  it('rejects malformed approvedScopes when dev features are enabled', async () => {
    const { requester, spies } = setupConsentRouteTest();
    const response = await requester.post('/interaction/consent').send({
      organizationConsent: true,
      organizationIds: [orgA.id],
      approvedScopes: null,
    });

    expect(response.status).toBe(400);
    expect(response.body).toMatchObject({ code: 'guard.invalid_input' });
    expect(spies.upsertConsentedScopes).not.toHaveBeenCalled();
  });

  it('grants legacy Grant.rejected scopes the user confirms again', async () => {
    const { requester } = setupConsentRouteTest({
      interactionParams: {
        scope: `${ReservedScope.OpenId} ${UserScope.Organizations} ${personalScope.name} ${orgApiReadScope.name}`,
        resource: [apiResource.indicator],
      },
      promptDetails: { missingOIDCScope: [], missingResourceScopes: {} },
      grantRejectedResources: {
        [apiResource.indicator]: `${personalScope.name} ${orgApiReadScope.name}`,
      },
    });

    const response = await requester.post('/interaction/consent').send({
      organizationConsent: true,
      organizationIds: [orgA.id],
    });

    expect(response.status).toBe(200);
    expect(consentMock).toHaveBeenCalledWith(
      expect.objectContaining({
        resourceScopesToGrant: {
          [apiResource.indicator]: [personalScope.name, orgApiReadScope.name],
        },
        resourceScopesToReject: {},
      })
    );
  });
});

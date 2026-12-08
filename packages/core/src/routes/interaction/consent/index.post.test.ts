import { ReservedResource, ReservedScope, UserScope } from '@logto/core-kit';
import { createMockUtils } from '@logto/shared/esm';

import { mockUser } from '#src/__mocks__/index.js';

import {
  apiResource,
  createConsentRouteTestSetup,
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
  beforeEach(() => {
    consentMock.mockClear();
  });

  it('merges valid requested org scopes into the chosen org and writes zero Grant.rejected in Picker Mode', async () => {
    const { requester, spies } = setupConsentRouteTest({
      promptDetails: {
        missingOIDCScope: [UserScope.Profile],
        missingResourceScopes: {
          [apiResource.indicator]: [personalScope.name, orgApiReadScope.name],
        },
      },
    });

    const response = await requester.post('/interaction/consent').send({
      organizationConsent: true,
      organizationIds: [orgA.id],
    });

    expect(response.status).toBe(200);
    expect(response.body).toEqual({ redirectTo: 'https://client.example.com/resume' });
    expect(spies.upsertConsentedScopes).toHaveBeenCalledWith({
      applicationId: thirdPartyApp.id,
      userId: mockUser.id,
      organizationId: orgA.id,
      organizationScopes: [orgReadScope.name, orgWriteScope.name],
      resourceScopes: {
        [apiResource.indicator]: [orgApiReadScope.name, orgApiWriteScope.name],
      },
    });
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

  it('uses incremental consent for registered third-party apps even when organizationConsent is omitted, while preserving CIMD grant-scoped consent', async () => {
    const registered = setupConsentRouteTest({
      promptDetails: {
        missingOIDCScope: [UserScope.Organizations],
        missingResourceScopes: {
          [apiResource.indicator]: [orgApiReadScope.name, orgApiWriteScope.name],
        },
      },
    });

    const multiOrgResponse = await registered.requester.post('/interaction/consent').send({
      organizationIds: [orgA.id, orgB.id],
    });
    expect(multiOrgResponse.status).toBe(400);
    expect(registered.spies.upsertConsentedScopes).not.toHaveBeenCalled();
    expect(registered.spies.insertConsentOrganizations).not.toHaveBeenCalled();

    const singleOrgResponse = await registered.requester.post('/interaction/consent').send({
      organizationIds: [orgA.id],
    });
    expect(singleOrgResponse.status).toBe(200);
    expect(registered.spies.upsertConsentedScopes).toHaveBeenCalledWith({
      applicationId: thirdPartyApp.id,
      userId: mockUser.id,
      organizationId: orgA.id,
      organizationScopes: [orgReadScope.name, orgWriteScope.name],
      resourceScopes: {
        [apiResource.indicator]: [orgApiReadScope.name, orgApiWriteScope.name],
      },
    });
    expect(registered.spies.insertConsentOrganizations).not.toHaveBeenCalled();
    expect(consentMock).toHaveBeenCalledWith(
      expect.objectContaining({
        resourceScopesToReject: {},
        clearLegacyRejectedScopes: true,
      })
    );

    consentMock.mockClear();

    const cimd = setupConsentRouteTest({
      cimdClientId: 'https://client.example.com/metadata.json',
      promptDetails: {
        missingOIDCScope: [UserScope.Organizations],
        missingResourceScopes: {
          [apiResource.indicator]: [orgApiReadScope.name, orgApiWriteScope.name],
        },
      },
    });
    const cimdResponse = await cimd.requester.post('/interaction/consent').send({
      organizationIds: [orgA.id],
    });

    expect(cimdResponse.status).toBe(200);
    expect(cimd.spies.upsertConsentedScopes).not.toHaveBeenCalled();
    expect(cimd.spies.insertConsentOrganizations).not.toHaveBeenCalled();
    expect(consentMock).toHaveBeenCalledWith(
      expect.objectContaining({
        cimdOrganizationId: orgA.id,
      })
    );
  });

  it('includes healable personal legacy Grant.rejected scopes in resourceScopesToGrant and enables clearLegacyRejectedScopes', async () => {
    const { requester, spies } = setupConsentRouteTest({
      grantId: 'legacy-grant-id',
      grantRejectedResources: {
        [apiResource.indicator]: `${personalScope.name} ${orgApiWriteScope.name} disabled:scope`,
      },
      interactionParams: {
        scope: `${ReservedScope.OpenId} ${UserScope.Organizations} ${personalScope.name} ${orgReadScope.name} ${orgApiReadScope.name} ${orgApiWriteScope.name} disabled:scope`,
      },
      promptDetails: {
        missingOIDCScope: [],
        missingResourceScopes: {},
      },
    });

    const response = await requester.post('/interaction/consent').send({
      organizationConsent: true,
      organizationIds: [orgA.id],
    });

    expect(response.status).toBe(200);
    expect(spies.grantFind).toHaveBeenCalledWith('legacy-grant-id');
    expect(consentMock).toHaveBeenCalledWith(
      expect.objectContaining({
        resourceScopesToGrant: {
          [apiResource.indicator]: [
            personalScope.name,
            orgApiReadScope.name,
            orgApiWriteScope.name,
          ],
          [ReservedResource.Organization]: [orgReadScope.name],
        },
        resourceScopesToReject: {},
        clearLegacyRejectedScopes: true,
      })
    );
  });
});

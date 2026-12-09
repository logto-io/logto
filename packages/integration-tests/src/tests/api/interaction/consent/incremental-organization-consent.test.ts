import { ReservedResource, UserScope } from '@logto/core-kit';
import { assert } from '@silverhand/essentials';
import ky from 'ky';

import { getConsentInfo, getOrganizationConsentScopes } from '#src/api/interaction.js';
import { logtoUrl } from '#src/constants.js';
import { enableAllPasswordSignInMethods } from '#src/helpers/sign-in-experience.js';
import { devFeatureDisabledTest, devFeatureTest, randomString } from '#src/utils.js';

import {
  createIncrementalOrgConsentFixture,
  extractScopeNames,
} from './incremental-org-consent.helpers.js';

beforeAll(async () => {
  await enableAllPasswordSignInMethods();
});

devFeatureTest.describe('incremental organization consent read APIs', () => {
  it('supports Picker Mode GET /consent and on-demand org scope lookup', async () => {
    const fixture = await createIncrementalOrgConsentFixture('incremental-org-read-picker');
    const { user, resource1, scope1Read, orgScopeRead, organizationApi } = fixture;

    try {
      const [orgA, orgB, nonMemberOrg] = await Promise.all([
        organizationApi.create({ name: `org-a:${randomString()}` }),
        organizationApi.create({ name: `org-b:${randomString()}` }),
        organizationApi.create({ name: `org-other:${randomString()}` }),
      ]);
      await Promise.all([
        organizationApi.addUsers(orgA.id, [user.id]),
        organizationApi.addUsers(orgB.id, [user.id]),
      ]);

      const pickerClient = await fixture.signInToConsent({
        resources: [resource1.indicator],
        scopes: [UserScope.Organizations, orgScopeRead.name, scope1Read.name],
      });

      const initialInfo = await pickerClient.send(getConsentInfo);
      expect(initialInfo.organizationId).toBeUndefined();
      const [firstOrg, secondOrg] = initialInfo.organizations ?? [];
      assert(firstOrg && secondOrg, new Error('Expected two organizations in Picker Mode'));
      expect(firstOrg.isConnected).toBe(false);
      expect(firstOrg.consentedResourceScopes).toEqual([]);
      expect(
        extractScopeNames(firstOrg.missingResourceScopes, ReservedResource.Organization)
      ).toEqual([orgScopeRead.name]);
      expect(extractScopeNames(firstOrg.missingResourceScopes, resource1.indicator)).toEqual([
        scope1Read.name,
      ]);
      expect(secondOrg.missingResourceScopes).toBeUndefined();

      const onDemandSecond = await getOrganizationConsentScopes(
        pickerClient.interactionCookie,
        secondOrg.id
      );
      expect(onDemandSecond.isConnected).toBe(false);
      expect(extractScopeNames(onDemandSecond.missingResourceScopes, resource1.indicator)).toEqual([
        scope1Read.name,
      ]);

      const nonMemberResponse = await ky.get(
        `${logtoUrl}/api/interaction/consent/organizations/${nonMemberOrg.id}`,
        {
          headers: { cookie: pickerClient.interactionCookie },
          throwHttpErrors: false,
        }
      );
      expect(nonMemberResponse.status).toBe(403);
      await expect(nonMemberResponse.json()).resolves.toMatchObject({
        code: 'organization.require_membership',
      });
    } finally {
      await fixture.cleanUp();
    }
  });

  it('enforces Bound Mode GET /consent target org lock and blocks non-members with 403', async () => {
    const fixture = await createIncrementalOrgConsentFixture('incremental-org-read-bound');
    const { user, resource1, scope1Read, orgScopeRead, organizationApi } = fixture;

    try {
      const [orgA, orgB, nonMemberOrg] = await Promise.all([
        organizationApi.create({ name: `bound-a:${randomString()}` }),
        organizationApi.create({ name: `bound-b:${randomString()}` }),
        organizationApi.create({ name: `bound-non:${randomString()}` }),
      ]);
      await Promise.all([
        organizationApi.addUsers(orgA.id, [user.id]),
        organizationApi.addUsers(orgB.id, [user.id]),
      ]);

      const memberClient = await fixture.signInToConsent({
        resources: [resource1.indicator],
        scopes: [UserScope.Organizations, orgScopeRead.name, scope1Read.name],
        organizationId: orgA.id,
      });

      const boundInfo = await memberClient.send(getConsentInfo);
      expect(boundInfo.organizationId).toBe(orgA.id);
      expect(boundInfo.organizations).toHaveLength(1);
      expect(boundInfo.organizations?.[0]).toMatchObject({ id: orgA.id, isConnected: false });

      const boundMismatch = await ky.get(
        `${logtoUrl}/api/interaction/consent/organizations/${orgB.id}`,
        {
          headers: { cookie: memberClient.interactionCookie },
          throwHttpErrors: false,
        }
      );
      expect(boundMismatch.status).toBe(400);

      const nonMemberClient = await fixture.signInToConsent({
        resources: [resource1.indicator],
        scopes: [UserScope.Organizations, orgScopeRead.name, scope1Read.name],
        organizationId: nonMemberOrg.id,
      });
      const nonMemberResponse = await ky.get(`${logtoUrl}/api/interaction/consent`, {
        headers: { cookie: nonMemberClient.interactionCookie },
        throwHttpErrors: false,
      });
      expect(nonMemberResponse.status).toBe(403);
      await expect(nonMemberResponse.json()).resolves.toMatchObject({
        code: 'organization.require_membership',
      });
    } finally {
      await fixture.cleanUp();
    }
  });
});

devFeatureDisabledTest.describe('incremental organization consent APIs disabled', () => {
  it('returns 404 for GET /interaction/consent/organizations/:organizationId when dev features are disabled', async () => {
    const response = await ky.get(`${logtoUrl}/api/interaction/consent/organizations/org-1`, {
      throwHttpErrors: false,
    });
    expect(response.status).toBe(404);
  });
});

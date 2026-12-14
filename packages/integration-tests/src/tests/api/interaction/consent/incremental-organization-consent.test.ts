import { ReservedResource, UserScope } from '@logto/core-kit';
import ky from 'ky';

import { getConsentInfo } from '#src/api/interaction.js';
import { logtoUrl } from '#src/constants.js';
import { enableAllPasswordSignInMethods } from '#src/helpers/sign-in-experience.js';
import { devFeatureTest, randomString } from '#src/utils.js';

import {
  createIncrementalOrgConsentFixture,
  extractScopeNames,
} from './incremental-org-consent.helpers.js';

beforeAll(async () => {
  await enableAllPasswordSignInMethods();
});

devFeatureTest.describe('incremental organization consent read APIs', () => {
  it('returns full consent state for every member organization in Picker Mode', async () => {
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
      expect(
        initialInfo.organizations
          ?.map(({ id }) => id)
          .slice()
          .sort()
      ).toEqual([orgA.id, orgB.id].slice().sort());

      for (const organization of initialInfo.organizations ?? []) {
        expect(organization.isOrganizationConsented).toBe(false);
        expect(organization.consentedResourceScopes).toEqual([]);
        expect(
          extractScopeNames(organization.missingResourceScopes, ReservedResource.Organization)
        ).toEqual([orgScopeRead.name]);
        expect(extractScopeNames(organization.missingResourceScopes, resource1.indicator)).toEqual([
          scope1Read.name,
        ]);
      }

      expect(initialInfo.organizations?.some(({ id }) => id === nonMemberOrg.id)).toBe(false);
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
      expect(boundInfo.organizations?.[0]).toMatchObject({
        id: orgA.id,
        isOrganizationConsented: false,
      });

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

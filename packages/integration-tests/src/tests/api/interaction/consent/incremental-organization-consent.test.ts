import { ReservedResource, UserScope } from '@logto/core-kit';
import ky from 'ky';

import { getOrganizationConsentScopes } from '#src/api/interaction.js';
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

devFeatureTest.describe('incremental organization consent on-demand scopes API', () => {
  it('returns per-org consent scopes for members, blocks non-members with 403, and enforces Bound Mode', async () => {
    const fixture = await createIncrementalOrgConsentFixture('incremental-org-on-demand');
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

      const orgAScopes = await getOrganizationConsentScopes(
        pickerClient.interactionCookie,
        orgA.id
      );
      expect(orgAScopes.isConnected).toBe(false);
      expect(orgAScopes.consentedResourceScopes).toEqual([]);
      expect(
        extractScopeNames(orgAScopes.missingResourceScopes, ReservedResource.Organization)
      ).toEqual([orgScopeRead.name]);
      expect(extractScopeNames(orgAScopes.missingResourceScopes, resource1.indicator)).toEqual([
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

      const boundClient = await fixture.signInToConsent({
        resources: [resource1.indicator],
        scopes: [UserScope.Organizations, orgScopeRead.name, scope1Read.name],
        organizationId: orgA.id,
      });

      const boundMatch = await getOrganizationConsentScopes(boundClient.interactionCookie, orgA.id);
      expect(boundMatch.isConnected).toBe(false);

      const boundMismatch = await ky.get(
        `${logtoUrl}/api/interaction/consent/organizations/${orgB.id}`,
        {
          headers: { cookie: boundClient.interactionCookie },
          throwHttpErrors: false,
        }
      );
      expect(boundMismatch.status).toBe(400);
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

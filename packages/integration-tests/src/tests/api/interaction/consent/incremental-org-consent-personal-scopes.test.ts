import { UserScope } from '@logto/core-kit';

import { assignUserConsentScopes } from '#src/api/application-user-consent-scope.js';
import { consent, getConsentInfo } from '#src/api/interaction.js';
import { assignUsersToRole, createRole, deleteRole } from '#src/api/role.js';
import { createScope } from '#src/api/scope.js';
import { enableAllPasswordSignInMethods } from '#src/helpers/sign-in-experience.js';
import { devFeatureTest, getAccessTokenPayload, randomString } from '#src/utils.js';

import {
  createIncrementalOrgConsentFixture,
  extractScopeNames,
} from './incremental-org-consent.helpers.js';

beforeAll(async () => {
  await enableAllPasswordSignInMethods();
});

devFeatureTest.describe('incremental organization consent personal scopes', () => {
  it('shows app-enabled personal scopes without a global role so an organization approval never stands in for a personal one', async () => {
    const fixture = await createIncrementalOrgConsentFixture('incremental-org-personal');
    const { user, resource1, app, organizationApi } = fixture;
    const sharedScope = await createScope(resource1.id, `api1:shared:${randomString()}`);
    const globalRole = await createRole({
      name: `global:${randomString()}`,
      scopeIds: [sharedScope.id],
    });

    try {
      // The app enables the scope at both levels; the user holds it only through an org role.
      await assignUserConsentScopes(app.id, {
        resourceScopes: [sharedScope.id],
        organizationResourceScopes: [sharedScope.id],
      });
      const orgA = await organizationApi.create({ name: `personal-a:${randomString()}` });
      const orgRole = await organizationApi.roleApi.create({
        name: `shared:${randomString()}`,
        resourceScopeIds: [sharedScope.id],
      });
      await organizationApi.addUsers(orgA.id, [user.id]);
      await organizationApi.addUserRoles(orgA.id, user.id, [orgRole.id]);

      const client = await fixture.signInToConsent({
        resources: [resource1.indicator],
        scopes: [UserScope.Organizations, sharedScope.name],
      });
      const consentInfo = await client.send(getConsentInfo);
      expect(extractScopeNames(consentInfo.missingResourceScopes, resource1.indicator)).toEqual([
        sharedScope.name,
      ]);
      expect(
        extractScopeNames(
          consentInfo.organizations?.find(({ id }) => id === orgA.id)?.missingResourceScopes,
          resource1.indicator
        )
      ).toEqual([sharedScope.name]);

      const { redirectTo } = await client.send(consent, {
        organizationConsent: true,
        organizationIds: [orgA.id],
      });
      await client.resumeAuthorization(redirectTo);

      // Token issuance still trims personal tokens by global roles.
      const personalToken = await client.getAccessToken(resource1.indicator);
      expect(getAccessTokenPayload(personalToken).scope ?? '').toBe('');

      // The personal approval shown on the consent page covers a global role granted later.
      await assignUsersToRole([user.id], globalRole.id);
      await client.clearAccessToken();
      const refreshedToken = await client.getAccessToken(resource1.indicator);
      expect(getAccessTokenPayload(refreshedToken).scope).toBe(sharedScope.name);
    } finally {
      await Promise.all([deleteRole(globalRole.id), fixture.cleanUp()]);
    }
  });
});

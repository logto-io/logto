import { UserScope } from '@logto/core-kit';
import { assert, assertEnv } from '@silverhand/essentials';
import { createInterceptorsPreset, createPool } from '@silverhand/slonik';

import { getUserApplicationGrants } from '#src/api/admin-user.js';
import { assignUserConsentScopes } from '#src/api/application-user-consent-scope.js';
import { consent, getConsentInfo } from '#src/api/interaction.js';
import { assignUsersToRole, createRole, deleteRole } from '#src/api/role.js';
import { createScope } from '#src/api/scope.js';
import { findUserConsent } from '#src/helpers/session.js';
import { enableAllPasswordSignInMethods } from '#src/helpers/sign-in-experience.js';
import { devFeatureTest, getAccessTokenPayload, randomString } from '#src/utils.js';

import {
  authorize,
  createIncrementalOrgConsentFixture,
  expectCode,
  expectConsentPage,
  extractScopeNames,
  followRedirect,
} from './incremental-org-consent.helpers.js';

beforeAll(async () => {
  await enableAllPasswordSignInMethods();
});

devFeatureTest.describe('incremental organization consent personal scopes', () => {
  it('keeps organization approval separate and merges legacy and incremental user approvals across sessions', async () => {
    const fixture = await createIncrementalOrgConsentFixture('TaskBoard');
    const { user, resource1, scope1Read, scope1Write, app, organizationApi } = fixture;
    const resources = [resource1.indicator];
    const pool = await createPool(assertEnv('DB_URL'), {
      interceptors: createInterceptorsPreset(),
    });
    const readConsent = async () => findUserConsent(pool, app.id, user.id);

    try {
      const engineering = await organizationApi.create({ name: `Engineering:${randomString()}` });
      await organizationApi.addUsers(engineering.id, [user.id]);
      const laptop = await fixture.signInToConsent({
        resources,
        scopes: [UserScope.Organizations, scope1Read.name],
      });
      await expect(readConsent()).resolves.toBeNull();
      const initial = await laptop.send(consent, {
        organizationConsent: true,
        organizationIds: [engineering.id],
        approvedScopes: { user: {}, organization: { [resource1.indicator]: [scope1Read.name] } },
      });
      await laptop.resumeAuthorization(initial.redirectTo);

      const first = await readConsent();
      const { grants } = await getUserApplicationGrants(user.id, 'thirdParty');
      const grant = grants.find(({ payload }) => payload.clientId === app.id);
      assert(first && grant, new Error('Expected both the user consent and the session Grant'));
      expect(first.resourceScopes).toEqual({});
      expect(first.createdAt).toBeLessThanOrEqual(grant.payload.iat * 1000);

      // A custom page sends no section lists. The shared Grant already covers read via Engineering.
      await assignUserConsentScopes(app.id, { resourceScopes: [scope1Read.id, scope1Write.id] });
      expectConsentPage(
        await authorize(laptop, app.id, {
          resources,
          scopes: [scope1Read.name],
          prompt: 'consent',
        }),
        app.id
      );
      const userRequest = await laptop.send(getConsentInfo);
      expect(userRequest.consentedResourceScopes).toEqual([]);
      expect(extractScopeNames(userRequest.missingResourceScopes, resource1.indicator)).toEqual([
        scope1Read.name,
      ]);
      const legacy = await laptop.send(consent, {});
      expectCode(await followRedirect(laptop, legacy.redirectTo));
      await expect(readConsent()).resolves.toEqual({
        createdAt: first.createdAt,
        resourceScopes: { [resource1.indicator]: [scope1Read.name] },
      });

      // The page also shows prior approvals outside this request.
      const phone = await fixture.signInToConsent({ resources, scopes: [scope1Write.name] });
      const info = await phone.send(getConsentInfo);
      expect(info.missingOIDCScope).toEqual([UserScope.Profile]);
      const missing = extractScopeNames(info.missingResourceScopes, resource1.indicator);
      const consented = extractScopeNames(info.consentedResourceScopes, resource1.indicator);
      expect(missing).toEqual([scope1Write.name]);
      expect(consented).toEqual([scope1Read.name]);
      const incremental = await phone.send(consent, {
        organizationConsent: true,
        approvedScopes: {
          user: { [resource1.indicator]: [...missing, ...consented] },
          organization: {},
        },
      });
      expectCode(await followRedirect(phone, incremental.redirectTo));
      await expect(readConsent()).resolves.toEqual({
        createdAt: first.createdAt,
        resourceScopes: { [resource1.indicator]: [scope1Read.name, scope1Write.name] },
      });
    } finally {
      await Promise.all([pool.end(), fixture.cleanUp()]);
    }
  });

  it('lets a new session confirm a user scope shown only as previously approved', async () => {
    const fixture = await createIncrementalOrgConsentFixture('TaskBoard');
    const { app, resource1, scope1Read } = fixture;
    const request = { resources: [resource1.indicator], scopes: [scope1Read.name] };

    try {
      await assignUserConsentScopes(app.id, { resourceScopes: [scope1Read.id] });
      const laptop = await fixture.signInToConsent(request);
      const first = await laptop.send(consent, { organizationConsent: true });
      expectCode(await followRedirect(laptop, first.redirectTo));

      // Approve the SDK's default profile scope first so only the API permission is visible.
      const phone = await fixture.signInToConsent({ resources: [], scopes: [] });
      const profile = await phone.send(consent, { organizationConsent: true });
      await phone.resumeAuthorization(profile.redirectTo);
      expectConsentPage(await authorize(phone, app.id, request), app.id);
      const info = await phone.send(getConsentInfo);
      expect(info.missingOIDCScope ?? []).toEqual([]);
      expect(info.organizations).toEqual([]);
      expect(info.missingResourceScopes).toEqual([]);
      const shown = extractScopeNames(info.consentedResourceScopes, resource1.indicator);
      expect(shown).toEqual([scope1Read.name]);

      const second = await phone.send(consent, {
        organizationConsent: true,
        approvedScopes: { user: { [resource1.indicator]: shown }, organization: {} },
      });
      expectCode(await followRedirect(phone, second.redirectTo));
    } finally {
      await fixture.cleanUp();
    }
  });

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

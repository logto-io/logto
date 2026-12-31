import { UserScope, buildOrganizationUrn } from '@logto/core-kit';

import { getUserApplicationGrants } from '#src/api/admin-user.js';
import { getApplicationUserConsentOrganization } from '#src/api/application-user-consent-organization.js';
import { assignUserConsentScopes } from '#src/api/application-user-consent-scope.js';
import { consent, getConsentInfo } from '#src/api/interaction.js';
import { createScope } from '#src/api/scope.js';
import { enableAllPasswordSignInMethods } from '#src/helpers/sign-in-experience.js';
import { devFeatureTest, getAccessTokenPayload, randomString } from '#src/utils.js';

import {
  authorize,
  createIncrementalOrgConsentFixture,
  expectCode,
  expectConsentPage,
  expectError,
  expectSameScopeSet,
  extractScopeNames,
  followRedirect,
} from './incremental-org-consent.helpers.js';

devFeatureTest.describe('custom consent pages that omit organizationConsent', () => {
  beforeAll(async () => {
    await enableAllPasswordSignInMethods();
  });

  it('finishes in one submission when the user has no organizations', async () => {
    const fixture = await createIncrementalOrgConsentFixture('TaskBoard');
    const { app, user, resource1, scope1Read } = fixture;
    const request = {
      resources: [resource1.indicator],
      scopes: [UserScope.Organizations, scope1Read.name],
    };

    try {
      const session = await fixture.signInToConsent(request);
      const { redirectTo } = await session.send(consent, {});
      // Check the first redirect directly: resumeAuthorization can submit a second consent page.
      expectCode(await followRedirect(session, redirectTo));
      expectCode(await authorize(session, app.id, { ...request, prompt: 'none' }));

      const { grants } = await getUserApplicationGrants(user.id, 'thirdParty');
      const grant = grants.find(({ payload }) => payload.clientId === app.id);
      expect(grant?.payload.resources).toEqual({ [resource1.indicator]: scope1Read.name });
      expect(grant?.payload.rejected).toBeUndefined();
    } finally {
      await fixture.cleanUp();
    }
  });

  it('merges newly enabled scopes for every selected organization', async () => {
    const fixture = await createIncrementalOrgConsentFixture('TaskBoard');
    const { user, resource1, scope1Read, app, organizationApi } = fixture;

    try {
      const [engineering, design, write] = await Promise.all([
        organizationApi.create({ name: `Engineering:${randomString()}` }),
        organizationApi.create({ name: `Design:${randomString()}` }),
        createScope(resource1.id, `write:${randomString()}`),
      ]);
      const organizationIds = [engineering.id, design.id];
      await Promise.all(organizationIds.map(async (id) => organizationApi.addUsers(id, [user.id])));
      // Even the old page could add both scopes to the Grant with this role. A stale
      // Engineering record alone would reopen consent when the app starts requesting write.
      const editor = await organizationApi.roleApi.create({
        name: `Editor:${randomString()}`,
        resourceScopeIds: [scope1Read.id, write.id],
      });
      await organizationApi.addUserRoles(engineering.id, user.id, [editor.id]);
      const resources = [resource1.indicator];
      const session = await fixture.signInToConsent({
        resources,
        scopes: [UserScope.Organizations, scope1Read.name],
      });
      const initial = await session.send(consent, { organizationIds });
      expectCode(await followRedirect(session, initial.redirectTo));

      await assignUserConsentScopes(app.id, { organizationResourceScopes: [write.id] });
      const scopes = [UserScope.Organizations, write.name];
      const request = { resources, scopes, organizationId: engineering.id };

      // Omitting Engineering leaves its read approval intact. Only a new request asks for write.
      expectConsentPage(await authorize(session, app.id, request), app.id);
      const omitted = await session.send(consent, {});
      expectCode(await followRedirect(session, omitted.redirectTo));
      expectError(
        await authorize(session, app.id, { ...request, prompt: 'none' }),
        'consent_required'
      );

      expectConsentPage(await authorize(session, app.id, request), app.id);
      const addition = await session.send(consent, { organizationIds });
      expectCode(await followRedirect(session, addition.redirectTo));
      expectCode(await authorize(session, app.id, { ...request, prompt: 'none' }));

      expectConsentPage(
        await authorize(session, app.id, {
          resources,
          scopes: [...scopes, scope1Read.name],
          prompt: 'consent',
        }),
        app.id
      );
      const { organizations } = await session.send(getConsentInfo);
      expectSameScopeSet(
        organizations?.map(({ id }) => id),
        organizationIds
      );
      for (const organization of organizations ?? []) {
        expectSameScopeSet(
          extractScopeNames(organization.consentedResourceScopes, resource1.indicator),
          [scope1Read.name, write.name]
        );
      }
    } finally {
      await fixture.cleanUp();
    }
  });

  it('finishes sign-in without approving an omitted organization and asks again next time', async () => {
    const fixture = await createIncrementalOrgConsentFixture('TaskBoard');
    const { user, resource1, scope1Read, app, organizationApi } = fixture;

    try {
      const engineering = await organizationApi.create({ name: `Engineering:${randomString()}` });
      await organizationApi.addUsers(engineering.id, [user.id]);
      const request = {
        resources: [resource1.indicator],
        scopes: [UserScope.Organizations, scope1Read.name],
      };
      const session = await fixture.signInToConsent(request);
      const initial = await session.send(consent, {});
      await session.resumeAuthorization(initial.redirectTo);
      expectCode(await authorize(session, app.id, { ...request, prompt: 'none' }));

      const bound = { ...request, organizationId: engineering.id };
      expectConsentPage(await authorize(session, app.id, bound), app.id);
      const omitted = await session.send(consent, {});
      expectCode(await followRedirect(session, omitted.redirectTo));
      await expect(getApplicationUserConsentOrganization(app.id, user.id)).resolves.toMatchObject({
        organizations: [],
      });
      await expect(session.getOrganizationTokenClaims(engineering.id)).rejects.toMatchObject({
        code: 'oidc.access_denied',
        cause: { status: 403 },
      });
      expectError(
        await authorize(session, app.id, { ...bound, prompt: 'none' }),
        'consent_required'
      );

      expectConsentPage(await authorize(session, app.id, bound), app.id);
      const selected = await session.send(consent, { organizationIds: [engineering.id] });
      expectCode(await followRedirect(session, selected.redirectTo));
      expectCode(await authorize(session, app.id, { ...bound, prompt: 'none' }));
      await expect(session.getOrganizationTokenClaims(engineering.id)).resolves.toMatchObject({
        aud: buildOrganizationUrn(engineering.id),
      });
      const token = await session.getAccessToken(resource1.indicator, engineering.id);
      expect(getAccessTokenPayload(token).scope ?? '').toBe('');

      const reader = await organizationApi.roleApi.create({
        name: `Reader:${randomString()}`,
        resourceScopeIds: [scope1Read.id],
      });
      await organizationApi.addUserRoles(engineering.id, user.id, [reader.id]);
      await session.clearAccessToken();
      const refreshed = await session.getAccessToken(resource1.indicator, engineering.id);
      expect(getAccessTokenPayload(refreshed).scope).toBe(scope1Read.name);
    } finally {
      await fixture.cleanUp();
    }
  });
});

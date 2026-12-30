import { UserScope } from '@logto/core-kit';
import { InteractionEvent, defaultTenantId } from '@logto/schemas';
import { assert, assertEnv } from '@silverhand/essentials';
import { createInterceptorsPreset, createPool, sql, type DatabasePool } from '@silverhand/slonik';

import { getUserApplicationGrants } from '#src/api/admin-user.js';
import { getApplicationUserConsentOrganization } from '#src/api/application-user-consent-organization.js';
import { assignUserConsentScopes } from '#src/api/application-user-consent-scope.js';
import { consent, getConsentInfo } from '#src/api/interaction.js';
import { assignUsersToRole, createRole, deleteRole } from '#src/api/role.js';
import { createScope } from '#src/api/scope.js';
import { ExperienceClient } from '#src/client/experience/index.js';
import { identifyUserWithUsernamePassword } from '#src/helpers/experience/index.js';
import { findUserConsent } from '#src/helpers/session.js';
import { enableAllPasswordSignInMethods } from '#src/helpers/sign-in-experience.js';
import { devFeatureTest, getAccessTokenPayload, randomString } from '#src/utils.js';

import {
  authorize,
  createIncrementalOrgConsentFixture,
  exchangeCodeForResource,
  expectCode,
  expectConsentPage,
  expectError,
  extractScopeNames,
  followRedirect,
} from './incremental-org-consent.helpers.js';

beforeAll(async () => {
  await enableAllPasswordSignInMethods();
});

const refreshUserScope = async (client: ExperienceClient, indicator: string) => {
  await client.clearAccessToken();
  const token = await client.getAccessToken(indicator);
  return getAccessTokenPayload(token).scope ?? '';
};

devFeatureTest.describe('incremental organization consent personal scopes', () => {
  // eslint-disable-next-line @silverhand/fp/no-let -- The suite shares a pool initialized in beforeAll.
  let pool: DatabasePool;

  beforeAll(async () => {
    // eslint-disable-next-line @silverhand/fp/no-mutation -- The suite shares a pool initialized in beforeAll.
    pool = await createPool(assertEnv('DB_URL'), { interceptors: createInterceptorsPreset() });
  });

  afterAll(async () => {
    await pool.end();
  });

  // Grants from before user consent was recorded have no corresponding approval.
  const removeUserConsent = async (applicationId: string, userId: string) =>
    pool.one(sql`
      delete from application_user_consent_users
      where tenant_id = ${defaultTenantId} and application_id = ${applicationId} and user_id = ${userId}
      returning user_id
    `);

  const approveReadForEngineering = async (
    fixture: Awaited<ReturnType<typeof createIncrementalOrgConsentFixture>>
  ) => {
    const { user, resource1, scope1Read, app, organizationApi } = fixture;
    const engineering = await organizationApi.create({ name: `Engineering:${randomString()}` });
    await organizationApi.addUsers(engineering.id, [user.id]);
    const laptop = await fixture.signInToConsent({
      resources: [resource1.indicator],
      scopes: [UserScope.Organizations, scope1Read.name],
    });
    await expect(findUserConsent(pool, app.id, user.id)).resolves.toBeNull();
    const initial = await laptop.send(consent, {
      organizationConsent: true,
      organizationIds: [engineering.id],
      approvedScopes: { user: {}, organization: { [resource1.indicator]: [scope1Read.name] } },
    });
    await laptop.resumeAuthorization(initial.redirectTo);

    // Without read in the Grant, the provider's native check alone would open consent.
    const first = await findUserConsent(pool, app.id, user.id);
    const { grants } = await getUserApplicationGrants(user.id, 'thirdParty');
    const grant = grants.find(({ payload }) => payload.clientId === app.id);
    assert(first && grant, new Error('Expected both the user consent and the session Grant'));
    expect(grant.payload.resources).toEqual({ [resource1.indicator]: scope1Read.name });
    expect(first.resourceScopes).toEqual({});
    return { laptop, first, grant };
  };

  it('withholds Engineering’s read scope on refresh until the user approves it separately', async () => {
    const fixture = await createIncrementalOrgConsentFixture('TaskBoard');
    const { user, resource1, scope1Read, app } = fixture;
    const request = { resources: [resource1.indicator], scopes: [scope1Read.name] };
    const role = await createRole({ scopeIds: [scope1Read.id] });

    try {
      await assignUsersToRole([user.id], role.id);
      const { laptop } = await approveReadForEngineering(fixture);
      await assignUserConsentScopes(app.id, { resourceScopes: [scope1Read.id] });
      await expect(refreshUserScope(laptop, resource1.indicator)).resolves.toBe('');
      expectError(
        await authorize(laptop, app.id, { ...request, prompt: 'none' }),
        'consent_required'
      );
      expectConsentPage(await authorize(laptop, app.id, request), app.id);
      const info = await laptop.send(getConsentInfo);
      const missing = extractScopeNames(info.missingResourceScopes, resource1.indicator);
      expect(missing).toEqual([scope1Read.name]);
      expect(info.consentedResourceScopes).toEqual([]);

      const { redirectTo } = await laptop.send(consent, {
        organizationConsent: true,
        approvedScopes: { user: { [resource1.indicator]: missing }, organization: {} },
      });
      expectCode(await followRedirect(laptop, redirectTo));
      await expect(findUserConsent(pool, app.id, user.id)).resolves.toMatchObject({
        resourceScopes: { [resource1.indicator]: [scope1Read.name] },
      });
      await expect(refreshUserScope(laptop, resource1.indicator)).resolves.toBe(scope1Read.name);
      expectCode(await authorize(laptop, app.id, request));
    } finally {
      await Promise.all([deleteRole(role.id), fixture.cleanUp()]);
    }
  });

  it('keeps organization approval separate and merges legacy and incremental user approvals across sessions', async () => {
    const fixture = await createIncrementalOrgConsentFixture('TaskBoard');
    const { user, resource1, scope1Read, scope1Write, app } = fixture;
    const resources = [resource1.indicator];
    const readConsent = async () => findUserConsent(pool, app.id, user.id);

    try {
      const { laptop, first, grant } = await approveReadForEngineering(fixture);

      // A custom page sends no section lists. The shared Grant already covers read via Engineering.
      await assignUserConsentScopes(app.id, { resourceScopes: [scope1Read.id, scope1Write.id] });
      const request = { resources, scopes: [scope1Read.name] };
      expectConsentPage(await authorize(laptop, app.id, request), app.id);
      const userRequest = await laptop.send(getConsentInfo);
      expect(userRequest.consentedResourceScopes).toEqual([]);
      expect(extractScopeNames(userRequest.missingResourceScopes, resource1.indicator)).toEqual([
        scope1Read.name,
      ]);
      const legacy = await laptop.send(consent, {});
      expectCode(await followRedirect(laptop, legacy.redirectTo));
      expectCode(await authorize(laptop, app.id, request));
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
      const { grants: updatedGrants } = await getUserApplicationGrants(user.id, 'thirdParty');
      const phoneGrant = updatedGrants.find(
        ({ id, payload }) => id !== grant.id && payload.clientId === app.id
      );
      expect(phoneGrant?.payload.resources).toEqual({ [resource1.indicator]: scope1Write.name });
      await expect(readConsent()).resolves.toEqual({
        createdAt: first.createdAt,
        resourceScopes: { [resource1.indicator]: [scope1Read.name, scope1Write.name] },
      });
    } finally {
      await fixture.cleanUp();
    }
  });

  it('requires user consent for a pre-launch Grant and honors later approval on another device', async () => {
    const fixture = await createIncrementalOrgConsentFixture('TaskBoard');
    const { user, resource1, scope1Read, app } = fixture;
    const request = { resources: [resource1.indicator], scopes: [scope1Read.name] };
    const role = await createRole({ scopeIds: [scope1Read.id] });

    try {
      await assignUsersToRole([user.id], role.id);
      const { laptop, grant } = await approveReadForEngineering(fixture);
      await removeUserConsent(app.id, user.id);
      // Make the Grant older than the phone's approval even if both happen in the same second.
      await pool.one(sql`
        update oidc_model_instances set payload = payload || ${sql.jsonb({ iat: grant.payload.iat - 1 })}
        where tenant_id = ${defaultTenantId} and model_name = 'Grant' and id = ${grant.id}
        returning id
      `);
      await assignUserConsentScopes(app.id, { resourceScopes: [scope1Read.id] });
      const silent = async () => authorize(laptop, app.id, { ...request, prompt: 'none' });
      await expect(refreshUserScope(laptop, resource1.indicator)).resolves.toBe('');
      expectError(await silent(), 'consent_required');
      expectConsentPage(await authorize(laptop, app.id, request), app.id);
      const info = await laptop.send(getConsentInfo);
      expect(extractScopeNames(info.missingResourceScopes, resource1.indicator)).toEqual([
        scope1Read.name,
      ]);

      // A newer approval for profile alone still does not cover the laptop's API request.
      const phone = await fixture.signInToConsent({ resources: [], scopes: [] });
      const profile = await phone.send(consent, { organizationConsent: true });
      await phone.resumeAuthorization(profile.redirectTo);
      expectError(await silent(), 'consent_required');
      await expect(refreshUserScope(laptop, resource1.indicator)).resolves.toBe('');

      expectConsentPage(await authorize(phone, app.id, request), app.id);
      const { redirectTo } = await phone.send(consent, {
        organizationConsent: true,
        approvedScopes: { user: { [resource1.indicator]: [scope1Read.name] }, organization: {} },
      });
      expectCode(await followRedirect(phone, redirectTo));
      expectCode(await silent());
      await expect(refreshUserScope(laptop, resource1.indicator)).resolves.toBe(scope1Read.name);
    } finally {
      await Promise.all([deleteRole(role.id), fixture.cleanUp()]);
    }
  });

  it('clears a previous user scope rejection after one empty-body submission', async () => {
    const fixture = await createIncrementalOrgConsentFixture('TaskBoard');
    const { user, app, resource1, scope1Read, scope1Write } = fixture;
    const request = { resources: [resource1.indicator], scopes: [scope1Read.name] };

    try {
      const client = await fixture.signInToConsent({ resources: [], scopes: [] });
      const initial = await client.send(consent, {});
      expectCode(await followRedirect(client, initial.redirectTo));
      const { grants } = await getUserApplicationGrants(user.id, 'thirdParty');
      const grant = grants.find(({ payload }) => payload.clientId === app.id);
      assert(grant, new Error('Expected a session Grant'));

      // A pre-launch Grant rejected both permissions. Only read is requested again.
      await removeUserConsent(app.id, user.id);
      await pool.one(sql`
        update oidc_model_instances set payload = payload || ${sql.jsonb({
          rejected: {
            resources: { [resource1.indicator]: `${scope1Read.name} ${scope1Write.name}` },
          },
        })}
        where tenant_id = ${defaultTenantId} and model_name = 'Grant' and id = ${grant.id}
        returning id
      `);
      await assignUserConsentScopes(app.id, { resourceScopes: [scope1Read.id, scope1Write.id] });
      expectConsentPage(await authorize(client, app.id, request), app.id);
      const { redirectTo } = await client.send(consent, {});
      expectCode(await followRedirect(client, redirectTo));

      const { grants: updated } = await getUserApplicationGrants(user.id, 'thirdParty');
      const saved = updated.find(({ id }) => id === grant.id);
      expect(saved?.payload.resources).toEqual({ [resource1.indicator]: scope1Read.name });
      expect(saved?.payload.rejected).toEqual({
        resources: { [resource1.indicator]: scope1Write.name },
      });
      await expect(findUserConsent(pool, app.id, user.id)).resolves.toMatchObject({
        resourceScopes: { [resource1.indicator]: [scope1Read.name] },
      });
      expectCode(await authorize(client, app.id, { ...request, prompt: 'none' }));
    } finally {
      await fixture.cleanUp();
    }
  });

  it('finishes once without organizations and omits a scope enabled after GET from the code exchange', async () => {
    const fixture = await createIncrementalOrgConsentFixture('TaskBoard');
    const { app, user, resource1 } = fixture;
    const write = await createScope(resource1.id, `write:${randomString()}`);
    const role = await createRole({ scopeIds: [write.id] });

    try {
      await assignUsersToRole([user.id], role.id);
      const request = {
        resources: [resource1.indicator],
        scopes: [UserScope.Organizations, write.name],
      };
      // Use our own PKCE challenge so we can exchange the code for an API token directly.
      const client = new ExperienceClient({ appId: app.id });
      await authorize(client, app.id, request);
      await client.initInteraction({ interactionEvent: InteractionEvent.SignIn });
      await identifyUserWithUsernamePassword(client, fixture.username, fixture.password);
      const login = await client.submitInteraction();
      await client.processSession(login.redirectTo, false);
      const info = await client.send(getConsentInfo);
      expect(info.organizations).toEqual([]);
      expect(info.missingResourceScopes).toEqual([]);
      await assignUserConsentScopes(app.id, {
        resourceScopes: [write.id],
        organizationResourceScopes: [write.id],
      });
      const { redirectTo } = await client.send(consent, {
        organizationConsent: true,
        approvedScopes: { user: {}, organization: {} },
      });
      const code = expectCode(await followRedirect(client, redirectTo));
      const record = await findUserConsent(pool, app.id, user.id);
      expect(record?.resourceScopes).toEqual({});
      await expect(getApplicationUserConsentOrganization(app.id, user.id)).resolves.toMatchObject({
        organizations: [],
      });
      const token = await exchangeCodeForResource(app, code, resource1.indicator);
      expect(token.aud).toBe(resource1.indicator);
      expect(token.scope ?? '').toBe('');

      expectConsentPage(await authorize(client, app.id, request), app.id);
      const next = await client.send(getConsentInfo);
      const shown = extractScopeNames(next.missingResourceScopes, resource1.indicator);
      expect(shown).toEqual([write.name]);
      const approved = await client.send(consent, {
        organizationConsent: true,
        approvedScopes: { user: { [resource1.indicator]: shown }, organization: {} },
      });
      const nextCode = expectCode(await followRedirect(client, approved.redirectTo));
      await expect(
        exchangeCodeForResource(app, nextCode, resource1.indicator)
      ).resolves.toMatchObject({
        scope: write.name,
      });
    } finally {
      await Promise.all([deleteRole(role.id), fixture.cleanUp()]);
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

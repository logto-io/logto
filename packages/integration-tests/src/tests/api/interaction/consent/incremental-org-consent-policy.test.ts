import { ReservedResource, UserScope } from '@logto/core-kit';
import {
  type ApplicationUserConsentOrganization,
  ApplicationUserConsentScopeType,
  defaultTenantId,
} from '@logto/schemas';
import { splitScope } from '@logto/shared';
import { assert, assertEnv } from '@silverhand/essentials';
import { createInterceptorsPreset, createPool, sql, type DatabasePool } from '@silverhand/slonik';
import ky from 'ky';

import { getUserApplicationGrants } from '#src/api/admin-user.js';
import {
  assignUserConsentScopes,
  deleteUserConsentScopes,
} from '#src/api/application-user-consent-scope.js';
import { consent, getConsentInfo } from '#src/api/interaction.js';
import { createScope } from '#src/api/scope.js';
import { type ExperienceClient } from '#src/client/experience/index.js';
import { logtoUrl } from '#src/constants.js';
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

/** Submit single-organization consent and resume once; the resumed pass must issue the code. */
const consentAndResume = async (session: ExperienceClient, organizationId: string) => {
  const { redirectTo } = await session.send(consent, {
    organizationConsent: true,
    organizationIds: [organizationId],
  });

  expectCode(await followRedirect(session, redirectTo));
};

const findGrants = async (applicationId: string, userId: string) => {
  const { grants } = await getUserApplicationGrants(userId, 'thirdParty');
  return grants.filter(({ payload }) => payload.clientId === applicationId);
};

const toScopeList = (scope: unknown) => (typeof scope === 'string' ? splitScope(scope) : []);

beforeAll(async () => {
  await enableAllPasswordSignInMethods();
});

devFeatureTest.describe('incremental organization consent policy', () => {
  // eslint-disable-next-line @silverhand/fp/no-let -- pool handle assigned in beforeAll
  let pool: DatabasePool;

  const findConsentRow = async (applicationId: string, userId: string, organizationId: string) =>
    pool.maybeOne<
      Pick<ApplicationUserConsentOrganization, 'resourceScopes' | 'organizationScopes'>
    >(sql`
      select resource_scopes, organization_scopes
      from application_user_consent_organizations
      where tenant_id = ${defaultTenantId}
        and application_id = ${applicationId}
        and user_id = ${userId}
        and organization_id = ${organizationId}
    `);

  beforeAll(async () => {
    // eslint-disable-next-line @silverhand/fp/no-mutation -- pool handle assigned in beforeAll
    pool = await createPool(assertEnv('DB_URL'), { interceptors: createInterceptorsPreset() });
  });

  afterAll(async () => {
    await pool.end();
  });

  it('keeps a scope enabled after GET out of the selected organization and its token', async () => {
    const fixture = await createIncrementalOrgConsentFixture('TaskBoard');
    const { user, resource1, scope1Read, scope1Write, app, organizationApi } = fixture;

    try {
      const [design, engineering, editor] = await Promise.all([
        organizationApi.create({ name: `Design:${randomString()}` }),
        organizationApi.create({ name: `Engineering:${randomString()}` }),
        organizationApi.roleApi.create({
          name: `Editor:${randomString()}`,
          resourceScopeIds: [scope1Read.id, scope1Write.id],
        }),
      ]);
      await Promise.all(
        [design, engineering].map(async ({ id }) => organizationApi.addUsers(id, [user.id]))
      );
      await organizationApi.addUserRoles(engineering.id, user.id, [editor.id]);

      // Design puts both scopes into the shared Grant. Only Engineering's own approval can
      // keep the write scope out of its token, since the user's role also includes it.
      const resources = [resource1.indicator];
      const scopes = [UserScope.Organizations, scope1Read.name, scope1Write.name];
      const session = await fixture.signInToConsent({ resources, scopes });
      const initial = await session.send(consent, {
        organizationConsent: true,
        organizationIds: [design.id],
      });
      await session.resumeAuthorization(initial.redirectTo);

      await deleteUserConsentScopes(
        app.id,
        ApplicationUserConsentScopeType.OrganizationResourceScopes,
        scope1Write.id
      );
      expectConsentPage(
        await authorize(session, app.id, { scopes, resources, prompt: 'consent' }),
        app.id
      );
      const info = await session.send(getConsentInfo);
      const selected = info.organizations?.find(({ id }) => id === engineering.id);
      const shown = extractScopeNames(selected?.missingResourceScopes, resource1.indicator);
      expect(shown).toEqual([scope1Read.name]);
      expect(info.missingResourceScopes).toEqual([]);

      await assignUserConsentScopes(app.id, { organizationResourceScopes: [scope1Write.id] });
      const { redirectTo } = await session.send(consent, {
        organizationConsent: true,
        organizationIds: [engineering.id],
        approvedScopes: { user: {}, organization: { [resource1.indicator]: shown } },
      });
      expectCode(await followRedirect(session, redirectTo));
      await expect(findConsentRow(app.id, user.id, engineering.id)).resolves.toEqual({
        organizationScopes: [],
        resourceScopes: { [resource1.indicator]: [scope1Read.name] },
      });
      const token = await session.getAccessToken(resource1.indicator, engineering.id);
      expect(getAccessTokenPayload(token).scope).toBe(scope1Read.name);

      expectConsentPage(
        await authorize(session, app.id, { scopes, resources, organizationId: engineering.id }),
        app.id
      );
      const nextInfo = await session.send(getConsentInfo);
      expect(
        extractScopeNames(nextInfo.organizations?.[0]?.missingResourceScopes, resource1.indicator)
      ).toEqual([scope1Write.name]);
    } finally {
      await fixture.cleanUp();
    }
  });

  it('stores requested scopes without a role and issues them on refresh once the role is assigned', async () => {
    const fixture = await createIncrementalOrgConsentFixture('incremental-org-policy-roles');
    const {
      user,
      resource1,
      scope1Read,
      scope1Write,
      orgScopeRead,
      orgScopeWrite,
      app,
      organizationApi,
    } = fixture;

    try {
      const orgA = await organizationApi.create({ name: `roles-a:${randomString()}` });
      const [readRole, writeRole] = await Promise.all([
        organizationApi.roleApi.create({
          name: `read:${randomString()}`,
          resourceScopeIds: [scope1Read.id],
          organizationScopeIds: [orgScopeRead.id],
        }),
        organizationApi.roleApi.create({
          name: `write:${randomString()}`,
          resourceScopeIds: [scope1Write.id],
          organizationScopeIds: [orgScopeWrite.id],
        }),
      ]);
      await organizationApi.addUsers(orgA.id, [user.id]);
      await organizationApi.addUserRoles(orgA.id, user.id, [readRole.id]);

      const client = await fixture.signInToConsent({
        resources: [resource1.indicator],
        scopes: [
          UserScope.Organizations,
          orgScopeRead.name,
          orgScopeWrite.name,
          scope1Read.name,
          scope1Write.name,
        ],
      });
      const { redirectTo } = await client.send(consent, {
        organizationConsent: true,
        organizationIds: [orgA.id],
      });
      await client.resumeAuthorization(redirectTo);

      const row = await findConsentRow(app.id, user.id, orgA.id);
      expectSameScopeSet(row?.organizationScopes ?? undefined, [
        orgScopeRead.name,
        orgScopeWrite.name,
      ]);
      expectSameScopeSet(row?.resourceScopes?.[resource1.indicator], [
        scope1Read.name,
        scope1Write.name,
      ]);

      const [grant] = await findGrants(app.id, user.id);
      assert(grant, new Error('Expected persisted third-party Grant'));
      expect(grant.payload.rejected).toBeUndefined();

      const expectTokenScopes = async (api: string[], organization: string[]) => {
        await client.clearAccessToken();
        const [apiToken, organizationClaims] = await Promise.all([
          client.getAccessToken(resource1.indicator, orgA.id),
          client.getOrganizationTokenClaims(orgA.id),
        ]);

        expectSameScopeSet(toScopeList(getAccessTokenPayload(apiToken).scope), api);
        expectSameScopeSet(toScopeList(organizationClaims.scope), organization);
      };

      await expectTokenScopes([scope1Read.name], [orgScopeRead.name]);

      // The refresh token picks up the new role with no further consent.
      await organizationApi.addUserRoles(orgA.id, user.id, [writeRole.id]);
      await expectTokenScopes(
        [scope1Read.name, scope1Write.name],
        [orgScopeRead.name, orgScopeWrite.name]
      );
    } finally {
      await fixture.cleanUp();
    }
  });

  it('asks for consent per organization, keeps existing consent on cancel, and answers prompt=none consistently', async () => {
    const fixture = await createIncrementalOrgConsentFixture('incremental-org-policy-bound');
    const {
      user,
      resource1,
      scope1Read,
      scope1Write,
      orgScopeRead,
      orgScopeWrite,
      app,
      organizationApi,
    } = fixture;

    try {
      const [orgA, orgB, unconnectedOrg, nonMemberOrg] = await Promise.all([
        organizationApi.create({ name: `policy-a:${randomString()}` }),
        organizationApi.create({ name: `policy-b:${randomString()}` }),
        organizationApi.create({ name: `policy-unconnected:${randomString()}` }),
        organizationApi.create({ name: `policy-non-member:${randomString()}` }),
      ]);
      await Promise.all(
        [orgA, orgB, unconnectedOrg].map(async ({ id }) => organizationApi.addUsers(id, [user.id]))
      );

      const resources = [resource1.indicator, ReservedResource.Organization];
      const readScopes = [UserScope.Organizations, orgScopeRead.name, scope1Read.name];
      const readWriteScopes = [...readScopes, orgScopeWrite.name, scope1Write.name];

      const session = await fixture.signInToConsent({
        resources: [resource1.indicator],
        scopes: readScopes,
        organizationId: orgA.id,
      });
      const { redirectTo } = await session.send(consent, {
        organizationConsent: true,
        organizationIds: [orgA.id],
      });
      await session.resumeAuthorization(redirectTo);
      const orgARow = await findConsentRow(app.id, user.id, orgA.id);

      // The session Grant already holds every requested scope, so only the per-organization
      // check can ask for Org B.
      expectConsentPage(
        await authorize(session, app.id, {
          scopes: readScopes,
          resources,
          organizationId: orgB.id,
        }),
        app.id
      );

      const { redirectTo: abortRedirectTo } = await ky
        .post(`${logtoUrl}/api/experience/abort`, {
          headers: { cookie: session.getCookieHeader() },
          json: { reason: 'User cancelled the consent' },
        })
        .json<{ redirectTo: string }>();
      expectError(await followRedirect(session, abortRedirectTo), 'access_denied');
      await expect(findConsentRow(app.id, user.id, orgA.id)).resolves.toEqual(orgARow);
      await expect(findConsentRow(app.id, user.id, orgB.id)).resolves.toBeNull();

      // Connecting Org B with read and write puts the write scopes into the session Grant.
      expectConsentPage(
        await authorize(session, app.id, {
          scopes: readWriteScopes,
          resources,
          organizationId: orgB.id,
        }),
        app.id
      );
      await consentAndResume(session, orgB.id);

      // Org A is connected but has not approved the write scopes the Grant already holds.
      expectConsentPage(
        await authorize(session, app.id, {
          scopes: readWriteScopes,
          resources,
          organizationId: orgA.id,
        }),
        app.id
      );
      const orgAInfo = await session.send(getConsentInfo);
      expect(orgAInfo.organizationId).toBe(orgA.id);
      expect(
        extractScopeNames(
          orgAInfo.organizations?.[0]?.missingResourceScopes,
          ReservedResource.Organization
        )
      ).toEqual([orgScopeWrite.name]);
      expect(
        extractScopeNames(orgAInfo.organizations?.[0]?.missingResourceScopes, resource1.indicator)
      ).toEqual([scope1Write.name]);
      await consentAndResume(session, orgA.id);

      const silent = async (organizationId: string, scopes = readWriteScopes) =>
        authorize(session, app.id, { scopes, resources, organizationId, prompt: 'none' });

      expectCode(await silent(orgA.id));
      expectCode(await silent(orgB.id));
      // An unconnected member and a non-member get the same answer.
      expectError(await silent(unconnectedOrg.id), 'consent_required');
      expectError(await silent(nonMemberOrg.id), 'consent_required');
      // Without the organizations scope, `organization_id` only brands the sign-in.
      expectCode(await silent(nonMemberOrg.id, []));
    } finally {
      await fixture.cleanUp();
    }
  });

  it('re-confirms on a new session with prior consent shown, and heals legacy Grant.rejected without looping on disabled scopes', async () => {
    const fixture = await createIncrementalOrgConsentFixture('incremental-org-policy-heal');
    const { user, resource1, scope1Read, orgScopeRead, app, organizationApi } = fixture;

    try {
      const [orgA, disabledScope] = await Promise.all([
        organizationApi.create({ name: `heal-a:${randomString()}` }),
        createScope(resource1.id, `api1:disabled:${randomString()}`),
      ]);
      await organizationApi.addUsers(orgA.id, [user.id]);

      const resources = [resource1.indicator, ReservedResource.Organization];
      const scopes = [UserScope.Organizations, orgScopeRead.name, scope1Read.name];

      const firstDevice = await fixture.signInToConsent({
        resources: [resource1.indicator],
        scopes,
        organizationId: orgA.id,
      });
      const { redirectTo } = await firstDevice.send(consent, {
        organizationConsent: true,
        organizationIds: [orgA.id],
      });
      await firstDevice.resumeAuthorization(redirectTo);
      const firstDeviceGrants = await findGrants(app.id, user.id);
      const firstDeviceGrantIds = new Set(firstDeviceGrants.map(({ id }) => id));

      // A new session has no Grant, so it lands on consent once, showing what Org A approved.
      const secondDevice = await fixture.signInToConsent({
        resources: [resource1.indicator],
        scopes,
        organizationId: orgA.id,
      });
      const crossDeviceInfo = await secondDevice.send(getConsentInfo);
      expect(crossDeviceInfo.organizations?.[0]).toMatchObject({
        id: orgA.id,
        isOrganizationConsented: true,
        missingResourceScopes: [],
      });
      expect(
        extractScopeNames(
          crossDeviceInfo.organizations?.[0]?.consentedResourceScopes,
          resource1.indicator
        )
      ).toEqual([scope1Read.name]);
      await consentAndResume(secondDevice, orgA.id);
      const grantsAfterSecondDevice = await findGrants(app.id, user.id);
      const secondDeviceGrant = grantsAfterSecondDevice.find(
        ({ id }) => !firstDeviceGrantIds.has(id)
      );
      assert(secondDeviceGrant, new Error('Expected the new session to hold its own Grant'));

      // Simulate a Grant written by the pre-incremental consent, which rejected scopes the user
      // had no role for; one of them is no longer enabled by the application.
      await pool.query(sql`
        update oidc_model_instances
        set payload = payload || ${sql.jsonb({
          rejected: {
            resources: { [resource1.indicator]: `${scope1Read.name} ${disabledScope.name}` },
          },
        })}
        where tenant_id = ${defaultTenantId}
          and model_name = 'Grant'
          and id = ${secondDeviceGrant.id}
      `);

      const requestedScopes = [...scopes, disabledScope.name];
      expectConsentPage(
        await authorize(secondDevice, app.id, {
          scopes: requestedScopes,
          resources,
          organizationId: orgA.id,
        }),
        app.id
      );
      const healInfo = await secondDevice.send(getConsentInfo);
      expect(healInfo.missingResourceScopes).toEqual([]);
      expect(healInfo.organizations?.[0]?.isOrganizationConsented).toBe(true);
      expect(
        extractScopeNames(healInfo.organizations?.[0]?.missingResourceScopes, resource1.indicator)
      ).toEqual([scope1Read.name]);
      await consentAndResume(secondDevice, orgA.id);

      const healedGrants = await findGrants(app.id, user.id);
      const healedGrant = healedGrants.find(({ id }) => id === secondDeviceGrant.id);
      // Only the disabled scope stays rejected; it is no longer a candidate, so it never loops.
      expect(healedGrant?.payload.rejected).toEqual({
        resources: { [resource1.indicator]: disabledScope.name },
      });

      expectCode(
        await authorize(secondDevice, app.id, {
          scopes: requestedScopes,
          resources,
          organizationId: orgA.id,
          prompt: 'none',
        })
      );
    } finally {
      await fixture.cleanUp();
    }
  });
});

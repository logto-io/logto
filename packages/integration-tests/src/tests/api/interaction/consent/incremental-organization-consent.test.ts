import { ReservedResource, UserScope } from '@logto/core-kit';
import { type ApplicationUserConsentOrganization, defaultTenantId } from '@logto/schemas';
import { assert, assertEnv } from '@silverhand/essentials';
import { createInterceptorsPreset, createPool, sql, type DatabasePool } from '@silverhand/slonik';
import ky from 'ky';

import { getUserApplicationGrants } from '#src/api/admin-user.js';
import { consent, getConsentInfo } from '#src/api/interaction.js';
import { logtoUrl } from '#src/constants.js';
import { enableAllPasswordSignInMethods } from '#src/helpers/sign-in-experience.js';
import { devFeatureTest, getAccessTokenPayload, randomString } from '#src/utils.js';

import {
  authorize,
  createIncrementalOrgConsentFixture,
  expectCode,
  expectConsentPage,
  expectSameScopeSet,
  extractScopeNames,
  followRedirect,
  startPromptConsent,
} from './incremental-org-consent.helpers.js';

beforeAll(async () => {
  await enableAllPasswordSignInMethods();
});

devFeatureTest.describe('incremental organization consent APIs', () => {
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

  it('shows requested scopes in organization name order and merges approvals per organization in Picker Mode', async () => {
    const fixture = await createIncrementalOrgConsentFixture('incremental-org-picker');
    const {
      user,
      resource1,
      resource2,
      scope1Read,
      scope1Write,
      scope2Read,
      orgScopeRead,
      orgScopeWrite,
      app,
      organizationApi,
    } = fixture;

    try {
      const [createdOrgA, createdOrgB, nonMemberOrg] = await Promise.all([
        organizationApi.create({ name: `org-a:${randomString()}` }),
        organizationApi.create({ name: `org-b:${randomString()}` }),
        organizationApi.create({ name: `org-other:${randomString()}` }),
      ]);
      await Promise.all([
        organizationApi.addUsers(createdOrgA.id, [user.id]),
        organizationApi.addUsers(createdOrgB.id, [user.id]),
      ]);

      const firstClient = await fixture.signInToConsent({
        resources: [resource1.indicator],
        scopes: [UserScope.Organizations, orgScopeRead.name, scope1Read.name],
      });

      const initialInfo = await firstClient.send(getConsentInfo);
      expect(initialInfo.organizationId).toBeUndefined();
      // Picker Mode lists organizations by name, and `org-a:` sorts before `org-b:`.
      expect(initialInfo.organizations?.map(({ id }) => id)).toEqual([
        createdOrgA.id,
        createdOrgB.id,
      ]);

      // Consent the org listed second so the later re-entry proves the covered org keeps its place.
      const [orgB, orgA] = initialInfo.organizations ?? [];
      assert(orgA && orgB, new Error('Expected two organizations in Picker Mode'));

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

      const multiOrgResponse = await ky.post(`${logtoUrl}/api/interaction/consent`, {
        headers: { cookie: firstClient.interactionCookie },
        json: { organizationConsent: true, organizationIds: [orgA.id, orgB.id] },
        throwHttpErrors: false,
      });
      expect(multiOrgResponse.status).toBe(400);

      const { redirectTo: orgARedirectTo } = await firstClient.send(consent, {
        organizationConsent: true,
        organizationIds: [orgA.id],
      });
      await firstClient.resumeAuthorization(orgARedirectTo);
      await expect(findConsentRow(app.id, user.id, orgA.id)).resolves.toEqual({
        organizationScopes: [orgScopeRead.name],
        resourceScopes: { [resource1.indicator]: [scope1Read.name] },
      });

      const { grants } = await getUserApplicationGrants(user.id, 'thirdParty');
      const activeGrant = grants.find((grant) => grant.payload.clientId === app.id);
      expect(activeGrant?.payload.rejected).toBeUndefined();

      // Re-consent on same session adding orgScopeWrite + scope1Write + resource2/scope2Read.
      const secondClient = await startPromptConsent(firstClient, {
        appId: app.id,
        appSecret: app.secret,
        resources: [resource1.indicator, resource2.indicator],
        scopes: [
          UserScope.Organizations,
          orgScopeRead.name,
          orgScopeWrite.name,
          scope1Read.name,
          scope1Write.name,
          scope2Read.name,
        ],
      });
      const secondInfo = await secondClient.send(getConsentInfo);
      expect(
        secondInfo.organizations
          ?.map(({ id }) => id)
          .slice()
          .sort()
      ).toEqual([orgA.id, orgB.id].slice().sort());

      const secondOrgA = secondInfo.organizations?.find(({ id }) => id === orgA.id);
      const secondOrgB = secondInfo.organizations?.find(({ id }) => id === orgB.id);
      assert(secondOrgA && secondOrgB, new Error('Expected both organizations in Picker Mode'));

      expect(secondOrgA.isOrganizationConsented).toBe(true);
      expect(
        extractScopeNames(secondOrgA.consentedResourceScopes, ReservedResource.Organization)
      ).toEqual([orgScopeRead.name]);
      expect(extractScopeNames(secondOrgA.consentedResourceScopes, resource1.indicator)).toEqual([
        scope1Read.name,
      ]);
      expect(
        extractScopeNames(secondOrgA.missingResourceScopes, ReservedResource.Organization)
      ).toEqual([orgScopeWrite.name]);
      expect(extractScopeNames(secondOrgA.missingResourceScopes, resource1.indicator)).toEqual([
        scope1Write.name,
      ]);
      expect(extractScopeNames(secondOrgA.missingResourceScopes, resource2.indicator)).toEqual([
        scope2Read.name,
      ]);

      expect(secondOrgB.isOrganizationConsented).toBe(false);
      expect(secondOrgB.consentedResourceScopes).toEqual([]);
      expectSameScopeSet(
        extractScopeNames(secondOrgB.missingResourceScopes, ReservedResource.Organization),
        [orgScopeRead.name, orgScopeWrite.name]
      );
      expectSameScopeSet(extractScopeNames(secondOrgB.missingResourceScopes, resource1.indicator), [
        scope1Read.name,
        scope1Write.name,
      ]);
      expect(extractScopeNames(secondOrgB.missingResourceScopes, resource2.indicator)).toEqual([
        scope2Read.name,
      ]);

      const { redirectTo: mergeOrgARedirectTo } = await secondClient.send(consent, {
        organizationConsent: true,
        organizationIds: [orgA.id],
      });
      await secondClient.resumeAuthorization(mergeOrgARedirectTo);

      const mergedOrgARow = await findConsentRow(app.id, user.id, orgA.id);
      expectSameScopeSet(mergedOrgARow?.organizationScopes ?? undefined, [
        orgScopeRead.name,
        orgScopeWrite.name,
      ]);
      expectSameScopeSet(mergedOrgARow?.resourceScopes[resource1.indicator], [
        scope1Read.name,
        scope1Write.name,
      ]);
      expect(mergedOrgARow?.resourceScopes[resource2.indicator]).toEqual([scope2Read.name]);

      // Re-enter on the same device. Org A keeps its place and shows only the requested reads.
      const thirdClient = await startPromptConsent(secondClient, {
        appId: app.id,
        appSecret: app.secret,
        resources: [resource1.indicator],
        scopes: [UserScope.Organizations, orgScopeRead.name, scope1Read.name],
      });
      const thirdInfo = await thirdClient.send(getConsentInfo);
      expect(
        thirdInfo.organizations?.map(({ id, isOrganizationConsented }) => ({
          id,
          isOrganizationConsented,
        }))
      ).toEqual([
        { id: orgB.id, isOrganizationConsented: false },
        { id: orgA.id, isOrganizationConsented: true },
      ]);

      const [thirdOrgB, thirdOrgA] = thirdInfo.organizations ?? [];
      assert(thirdOrgB && thirdOrgA, new Error('Expected both organizations in Picker Mode'));
      expect(thirdOrgB.consentedResourceScopes).toEqual([]);
      expect(
        extractScopeNames(thirdOrgB.missingResourceScopes, ReservedResource.Organization)
      ).toEqual([orgScopeRead.name]);
      expect(extractScopeNames(thirdOrgB.missingResourceScopes, resource1.indicator)).toEqual([
        scope1Read.name,
      ]);
      expect(thirdOrgA.missingResourceScopes).toEqual([]);
      expect(
        extractScopeNames(thirdOrgA.consentedResourceScopes, ReservedResource.Organization)
      ).toEqual([orgScopeRead.name]);
      expect(extractScopeNames(thirdOrgA.consentedResourceScopes, resource1.indicator)).toEqual([
        scope1Read.name,
      ]);
      expect(thirdOrgA.consentedResourceScopes).toHaveLength(2);

      // Connect Org B on the same session without modifying Org A.
      const { redirectTo: orgBRedirectTo } = await thirdClient.send(consent, {
        organizationConsent: true,
        organizationIds: [orgB.id],
      });
      await thirdClient.resumeAuthorization(orgBRedirectTo);
      await expect(findConsentRow(app.id, user.id, orgB.id)).resolves.toEqual({
        organizationScopes: [orgScopeRead.name],
        resourceScopes: { [resource1.indicator]: [scope1Read.name] },
      });
      await expect(findConsentRow(app.id, user.id, orgA.id)).resolves.toEqual(mergedOrgARow);

      // Org B keeps read access to resource 1 without inheriting Org A's write access.
      const fourthClient = await startPromptConsent(thirdClient, {
        appId: app.id,
        appSecret: app.secret,
        resources: [resource2.indicator],
        scopes: [UserScope.Organizations, orgScopeWrite.name, scope2Read.name],
      });
      const { redirectTo: mergeOrgBRedirectTo } = await fourthClient.send(consent, {
        organizationConsent: true,
        organizationIds: [orgB.id],
      });
      await fourthClient.resumeAuthorization(mergeOrgBRedirectTo);

      const mergedOrgBRow = await findConsentRow(app.id, user.id, orgB.id);
      expectSameScopeSet(mergedOrgBRow?.organizationScopes ?? undefined, [
        orgScopeRead.name,
        orgScopeWrite.name,
      ]);
      expect(mergedOrgBRow?.resourceScopes).toEqual({
        [resource1.indicator]: [scope1Read.name],
        [resource2.indicator]: [scope2Read.name],
      });
      await expect(findConsentRow(app.id, user.id, orgA.id)).resolves.toEqual(mergedOrgARow);
    } finally {
      await fixture.cleanUp();
    }
  });

  it('shows and issues only read on a new device without losing the organization’s write approval', async () => {
    const fixture = await createIncrementalOrgConsentFixture('TaskBoard');
    const { user, resource1, scope1Read, scope1Write, app, organizationApi } = fixture;

    try {
      const [engineering, writer] = await Promise.all([
        organizationApi.create({ name: `Engineering:${randomString()}` }),
        organizationApi.roleApi.create({
          name: `Writer:${randomString()}`,
          resourceScopeIds: [scope1Read.id, scope1Write.id],
        }),
      ]);
      await organizationApi.addUsers(engineering.id, [user.id]);
      await organizationApi.addUserRoles(engineering.id, user.id, [writer.id]);
      const target = { resources: [resource1.indicator], organizationId: engineering.id };
      const selection = { organizationConsent: true, organizationIds: [engineering.id] };
      const laptop = await fixture.signInToConsent({
        ...target,
        scopes: [UserScope.Organizations, scope1Read.name, scope1Write.name],
      });
      const initial = await laptop.send(consent, selection);
      await laptop.resumeAuthorization(initial.redirectTo);

      const phone = await fixture.signInToConsent({
        ...target,
        scopes: [UserScope.Organizations, scope1Read.name],
      });
      const info = await phone.send(getConsentInfo);
      const [organization] = info.organizations ?? [];
      expect(organization?.missingResourceScopes).toEqual([]);
      const shown = extractScopeNames(organization?.consentedResourceScopes, resource1.indicator);
      expect(shown).toEqual([scope1Read.name]);
      const approval = await phone.send(consent, {
        ...selection,
        approvedScopes: { user: {}, organization: { [resource1.indicator]: shown } },
      });
      await phone.resumeAuthorization(approval.redirectTo);
      const token = await phone.getAccessToken(resource1.indicator, engineering.id);
      expect(getAccessTokenPayload(token)).toMatchObject({
        aud: resource1.indicator,
        organization_id: engineering.id,
        scope: scope1Read.name,
      });

      // Write is new to this session, but the user already approved it on the laptop.
      const saved = await findConsentRow(app.id, user.id, engineering.id);
      expectSameScopeSet(saved?.resourceScopes[resource1.indicator], [
        scope1Read.name,
        scope1Write.name,
      ]);
      expectConsentPage(
        await authorize(phone, app.id, {
          ...target,
          scopes: [UserScope.Organizations, scope1Write.name],
        }),
        app.id
      );
      const next = await phone.send(getConsentInfo);
      expect(next.organizations?.[0]?.missingResourceScopes).toEqual([]);
      expect(
        extractScopeNames(next.organizations?.[0]?.consentedResourceScopes, resource1.indicator)
      ).toEqual([scope1Write.name]);
    } finally {
      await fixture.cleanUp();
    }
  });

  it('enforces Bound Mode target org lock and blocks non-members with 403', async () => {
    const fixture = await createIncrementalOrgConsentFixture('incremental-org-bound');
    const { user, resource1, scope1Read, orgScopeRead, app, organizationApi } = fixture;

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

      const mismatchedPost = await ky.post(`${logtoUrl}/api/interaction/consent`, {
        headers: { cookie: memberClient.interactionCookie },
        json: { organizationConsent: true, organizationIds: [orgB.id] },
        throwHttpErrors: false,
      });
      expect(mismatchedPost.status).toBe(400);

      const { redirectTo: boundRedirectTo } = await memberClient.send(consent, {
        organizationConsent: true,
        organizationIds: [orgA.id],
      });
      await memberClient.resumeAuthorization(boundRedirectTo);

      const nonMemberClient = await startPromptConsent(memberClient, {
        appId: app.id,
        appSecret: app.secret,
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

  it('allows 0-org user submission in Picker Mode and keeps legacy callers omitting organizationConsent compatible', async () => {
    const fixture = await createIncrementalOrgConsentFixture('incremental-org-zero-and-legacy');
    const { user, resource1, scope1Read, orgScopeRead, app, organizationApi } = fixture;

    try {
      const zeroOrgClient = await fixture.signInToConsent({
        resources: [resource1.indicator],
        scopes: [UserScope.Organizations, orgScopeRead.name, scope1Read.name],
      });
      const zeroOrgInfo = await zeroOrgClient.send(getConsentInfo);
      expect(zeroOrgInfo.organizations).toEqual([]);

      const { redirectTo: zeroOrgRedirectTo } = await zeroOrgClient.send(consent, {
        organizationConsent: true,
        approvedScopes: { user: {}, organization: {} },
      });
      // Check the first resume directly: resumeAuthorization can submit a second consent page.
      expectCode(await followRedirect(zeroOrgClient, zeroOrgRedirectTo));

      const [orgA, orgB] = await Promise.all([
        organizationApi.create({ name: `legacy-a:${randomString()}` }),
        organizationApi.create({ name: `legacy-b:${randomString()}` }),
      ]);
      await Promise.all([
        organizationApi.addUsers(orgA.id, [user.id]),
        organizationApi.addUsers(orgB.id, [user.id]),
      ]);

      const legacyClient = await startPromptConsent(zeroOrgClient, {
        appId: app.id,
        appSecret: app.secret,
        resources: [resource1.indicator],
        scopes: [UserScope.Organizations, orgScopeRead.name, scope1Read.name],
      });
      const { redirectTo: legacyRedirectTo } = await legacyClient.send(consent, {
        organizationIds: [orgA.id, orgB.id],
      });
      await legacyClient.resumeAuthorization(legacyRedirectTo);
      await expect(findConsentRow(app.id, user.id, orgA.id)).resolves.not.toBeNull();
      await expect(findConsentRow(app.id, user.id, orgB.id)).resolves.not.toBeNull();
    } finally {
      await fixture.cleanUp();
    }
  });
});

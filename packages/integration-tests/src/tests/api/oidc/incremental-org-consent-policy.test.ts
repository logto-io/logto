import { ReservedResource, UserScope, buildOrganizationUrn } from '@logto/core-kit';
import { Prompt } from '@logto/node';
import { defaultTenantId } from '@logto/schemas';
import { assert, assertEnv } from '@silverhand/essentials';
import { createInterceptorsPreset, createPool, sql, type DatabasePool } from '@silverhand/slonik';
import ky from 'ky';

import { getUserApplicationGrants } from '#src/api/admin-user.js';
import { consent, getConsentInfo } from '#src/api/interaction.js';
import { logtoUrl } from '#src/constants.js';
import { enableAllPasswordSignInMethods } from '#src/helpers/sign-in-experience.js';
import { devFeatureTest, randomString } from '#src/utils.js';

import {
  createPolicyFixture,
  createTokenExchanger,
  extractScopeNames,
  findConsentRow,
  getResourceScopeString,
  parseScopeSet,
  startSessionAuthorization,
} from './incremental-org-consent-policy.helpers.js';

beforeAll(async () => {
  await enableAllPasswordSignInMethods();
});

devFeatureTest.describe(
  'incremental organization consent policy, candidates, and legacy healing',
  () => {
    // eslint-disable-next-line @silverhand/fp/no-let -- pool handle assigned in beforeAll
    let pool: DatabasePool;

    beforeAll(async () => {
      // eslint-disable-next-line @silverhand/fp/no-mutation -- pool handle assigned in beforeAll
      pool = await createPool(assertEnv('DB_URL'), { interceptors: createInterceptorsPreset() });
    });

    afterAll(async () => {
      await pool.end();
    });

    it('saves untrimmed [read, write] without write role and activates write automatically on refresh after role assignment', async () => {
      const fixture = await createPolicyFixture('policy-role-upgrade');
      const { user, resource, apiRead, apiWrite, orgRead, orgWrite, app, organizationApi } =
        fixture;

      try {
        const orgA = await organizationApi.create({ name: `org-a:${randomString()}` });
        await organizationApi.addUsers(orgA.id, [user.id]);
        const [readRole, writeRole] = await Promise.all([
          organizationApi.roleApi.create({
            name: `read-role:${randomString()}`,
            organizationScopeIds: [orgRead.id],
            resourceScopeIds: [apiRead.id],
          }),
          organizationApi.roleApi.create({
            name: `write-role:${randomString()}`,
            organizationScopeIds: [orgWrite.id],
            resourceScopeIds: [apiWrite.id],
          }),
        ]);
        // User initially holds only readRole (no writeRole).
        await organizationApi.addUserRoles(orgA.id, user.id, [readRole.id]);

        const client = await fixture.signInToConsent({
          resources: [resource.indicator],
          scopes: [
            UserScope.Organizations,
            orgRead.name,
            orgWrite.name,
            apiRead.name,
            apiWrite.name,
          ],
          organizationId: orgA.id,
        });
        const info = await client.send(getConsentInfo);
        expect(
          extractScopeNames(info.organizations?.[0]?.missingResourceScopes, resource.indicator)
        ).toEqual(expect.arrayContaining([apiRead.name, apiWrite.name]));

        const { redirectTo } = await client.send(consent, {
          organizationConsent: true,
          organizationIds: [orgA.id],
        });
        await client.manualConsent(redirectTo);

        const orgRow = await findConsentRow(pool, app.id, user.id, orgA.id);
        expect(orgRow?.organizationScopes).toEqual(
          expect.arrayContaining([orgRead.name, orgWrite.name])
        );
        expect(orgRow?.resourceScopes?.[resource.indicator]).toEqual(
          expect.arrayContaining([apiRead.name, apiWrite.name])
        );
        const { grants } = await getUserApplicationGrants(user.id, 'thirdParty');
        expect(
          grants.find((grant) => grant.payload.clientId === app.id)?.payload.rejected
        ).toBeUndefined();

        const refreshToken = await client.getRefreshToken();
        assert(refreshToken, new Error('Expected refresh token after consent'));
        const exchange = createTokenExchanger(app.id, app.secret, refreshToken);

        // Initial tokens stay live-role-trimmed ([read] only).
        expect(
          parseScopeSet(await exchange({ resource: resource.indicator, organizationId: orgA.id }))
        ).toEqual(new Set([apiRead.name]));
        const initialOrg = await exchange({ organizationId: orgA.id });
        expect(initialOrg.aud).toBe(buildOrganizationUrn(orgA.id));
        expect(parseScopeSet(initialOrg)).toEqual(new Set([orgRead.name]));

        // Assigning writeRole later automatically emits [read, write] on refresh with zero consent prompt.
        await organizationApi.addUserRoles(orgA.id, user.id, [writeRole.id]);
        expect(
          parseScopeSet(await exchange({ resource: resource.indicator, organizationId: orgA.id }))
        ).toEqual(new Set([apiRead.name, apiWrite.name]));
        expect(parseScopeSet(await exchange({ organizationId: orgA.id }))).toEqual(
          new Set([orgRead.name, orgWrite.name])
        );
      } finally {
        await fixture.cleanUp();
      }
    });

    it('triggers per-org consent without prompt=consent, handles prompt=none without membership probing, preserves scopes on Cancel, and resumes without loops', async () => {
      const fixture = await createPolicyFixture('policy-per-org-check');
      const { user, resource, apiRead, apiWrite, orgRead, orgWrite, app, organizationApi } =
        fixture;

      try {
        const [orgA, orgB, nonMemberOrg] = await Promise.all([
          organizationApi.create({ name: `org-a:${randomString()}` }),
          organizationApi.create({ name: `org-b:${randomString()}` }),
          organizationApi.create({ name: `org-non:${randomString()}` }),
        ]);
        await Promise.all([
          organizationApi.addUsers(orgA.id, [user.id]),
          organizationApi.addUsers(orgB.id, [user.id]),
        ]);
        const baseScopes = [UserScope.Profile, UserScope.Organizations, orgRead.name, apiRead.name];

        const sessionClient = await fixture.signInToConsent({
          resources: [resource.indicator],
          scopes: baseScopes,
          organizationId: orgA.id,
        });
        const { redirectTo: initialRedirect } = await sessionClient.send(consent, {
          organizationConsent: true,
          organizationIds: [orgA.id],
        });
        await sessionClient.resumeAuthorization(initialRedirect);

        // Connected Org A with prompt=none succeeds silently.
        const { response: silentOrgA } = await startSessionAuthorization(sessionClient, {
          appId: app.id,
          appSecret: app.secret,
          resources: [resource.indicator],
          scopes: baseScopes,
          organizationId: orgA.id,
          prompt: Prompt.None,
        });
        expect(new URL(silentOrgA.headers.get('location') ?? '').searchParams.get('code')).toEqual(
          expect.any(String)
        );

        // Unconnected member Org B and non-member Org C identically return consent_required under prompt=none.
        for (const targetOrgId of [orgB.id, nonMemberOrg.id]) {
          // eslint-disable-next-line no-await-in-loop -- sequential session cookie assertions
          const { response } = await startSessionAuthorization(sessionClient, {
            appId: app.id,
            appSecret: app.secret,
            resources: [resource.indicator],
            scopes: baseScopes,
            organizationId: targetOrgId,
            prompt: Prompt.None,
          });
          expect(new URL(response.headers.get('location') ?? '').searchParams.get('error')).toBe(
            'consent_required'
          );
        }

        // Branding-only personal prompt=none without UserScope.Organizations succeeds silently.
        const { response: brandingOnly } = await startSessionAuthorization(sessionClient, {
          appId: app.id,
          appSecret: app.secret,
          scopes: [UserScope.Profile],
          organizationId: nonMemberOrg.id,
          prompt: Prompt.None,
        });
        expect(
          new URL(brandingOnly.headers.get('location') ?? '').searchParams.get('code')
        ).toEqual(expect.any(String));

        // Requesting unconnected Org B without prompt=consent triggers consent; Cancel leaves existing scopes untouched.
        const { client: cancelClient, response: orgBAuth } = await startSessionAuthorization(
          sessionClient,
          {
            appId: app.id,
            appSecret: app.secret,
            resources: [resource.indicator],
            scopes: baseScopes,
            organizationId: orgB.id,
          }
        );
        expect(orgBAuth.headers.get('location')).toBe(`/consent?app_id=${app.id}`);

        const { redirectTo: abortRedirectTo } = await ky
          .post(`${logtoUrl}/api/experience/abort`, {
            headers: { cookie: cancelClient.getCookieHeader() },
            json: { reason: 'cancelled' },
          })
          .json<{ redirectTo: string }>();
        const abortResume = await ky.get(abortRedirectTo, {
          headers: { cookie: cancelClient.getCookieHeader(new URL(abortRedirectTo).pathname) },
          redirect: 'manual',
          throwHttpErrors: false,
        });
        expect(new URL(abortResume.headers.get('location') ?? '').searchParams.get('error')).toBe(
          'access_denied'
        );
        await expect(findConsentRow(pool, app.id, user.id, orgB.id)).resolves.toBeNull();
        await expect(findConsentRow(pool, app.id, user.id, orgA.id)).resolves.toEqual({
          organizationScopes: [orgRead.name],
          resourceScopes: { [resource.indicator]: [apiRead.name] },
        });

        // Approving Org B without prompt=consent completes /resume with zero loops.
        const { client: orgBClient, response: orgBPrompt } = await startSessionAuthorization(
          sessionClient,
          {
            appId: app.id,
            appSecret: app.secret,
            resources: [resource.indicator],
            scopes: baseScopes,
            organizationId: orgB.id,
          }
        );
        expect(orgBPrompt.headers.get('location')).toBe(`/consent?app_id=${app.id}`);
        const { redirectTo: orgBRedirect } = await orgBClient.send(consent, {
          organizationConsent: true,
          organizationIds: [orgB.id],
        });
        await orgBClient.resumeAuthorization(orgBRedirect);
        await expect(findConsentRow(pool, app.id, user.id, orgB.id)).resolves.toEqual({
          organizationScopes: [orgRead.name],
          resourceScopes: { [resource.indicator]: [apiRead.name] },
        });

        // Adding new scopes to connected Org A without prompt=consent triggers consent and merges without loops.
        const { client: upgradeClient, response: upgradePrompt } = await startSessionAuthorization(
          orgBClient,
          {
            appId: app.id,
            appSecret: app.secret,
            resources: [resource.indicator],
            scopes: [...baseScopes, orgWrite.name, apiWrite.name],
            organizationId: orgA.id,
          }
        );
        expect(upgradePrompt.headers.get('location')).toBe(`/consent?app_id=${app.id}`);
        const { redirectTo: upgradeRedirect } = await upgradeClient.send(consent, {
          organizationConsent: true,
          organizationIds: [orgA.id],
        });
        await upgradeClient.resumeAuthorization(upgradeRedirect);
        const upgradedRow = await findConsentRow(pool, app.id, user.id, orgA.id);
        expect(upgradedRow?.organizationScopes).toEqual(
          expect.arrayContaining([orgRead.name, orgWrite.name])
        );
        expect(upgradedRow?.resourceScopes?.[resource.indicator]).toEqual(
          expect.arrayContaining([apiRead.name, apiWrite.name])
        );
      } finally {
        await fixture.cleanUp();
      }
    });

    it('re-confirms once on a new device session showing consented scopes and heals legacy Grant.rejected', async () => {
      const fixture = await createPolicyFixture('policy-cross-device-and-heal');
      const { user, resource, apiRead, apiWrite, orgRead, app, organizationApi } = fixture;

      try {
        const orgA = await organizationApi.create({ name: `org-a:${randomString()}` });
        await organizationApi.addUsers(orgA.id, [user.id]);
        const fullScopes = [
          UserScope.Profile,
          UserScope.Organizations,
          orgRead.name,
          apiRead.name,
          apiWrite.name,
        ];

        const session1 = await fixture.signInToConsent({
          resources: [resource.indicator],
          scopes: fullScopes,
          organizationId: orgA.id,
        });
        const { redirectTo: s1Redirect } = await session1.send(consent, {
          organizationConsent: true,
          organizationIds: [orgA.id],
        });
        await session1.resumeAuthorization(s1Redirect);

        const { grants: session1Grants } = await getUserApplicationGrants(user.id, 'thirdParty');
        const session1Grant = session1Grants.find((grant) => grant.payload.clientId === app.id);
        assert(session1Grant, new Error('Expected persisted Grant for Session 1'));

        // Session 2 (new device) re-confirms once while seeing previously consented scopes.
        const session2 = await fixture.signInToConsent({
          resources: [resource.indicator],
          scopes: [UserScope.Profile, UserScope.Organizations, orgRead.name, apiRead.name],
          organizationId: orgA.id,
        });
        const session2Info = await session2.send(getConsentInfo);
        expect(session2Info.organizations?.[0]).toMatchObject({
          id: orgA.id,
          isConnected: true,
          missingResourceScopes: [],
        });
        expect(
          extractScopeNames(
            session2Info.organizations?.[0]?.consentedResourceScopes,
            resource.indicator
          )
        ).toEqual(expect.arrayContaining([apiRead.name, apiWrite.name]));
        const { redirectTo: s2Redirect } = await session2.send(consent, {
          organizationConsent: true,
          organizationIds: [orgA.id],
        });
        await session2.resumeAuthorization(s2Redirect);

        // Inject legacy Grant.rejected onto Session 1's Grant and verify automatic self-healing.
        await pool.query(sql`
        update oidc_model_instances
        set payload = ${sql.jsonb({
          ...session1Grant.payload,
          resources: {
            [ReservedResource.Organization]: orgRead.name,
            [resource.indicator]: apiRead.name,
          },
          rejected: { resources: { [resource.indicator]: apiWrite.name } },
        })}
        where tenant_id = ${defaultTenantId}
          and model_name = 'Grant'
          and id = ${session1Grant.id}
      `);

        const { client: healClient, response: healPrompt } = await startSessionAuthorization(
          session1,
          {
            appId: app.id,
            appSecret: app.secret,
            resources: [resource.indicator],
            scopes: fullScopes,
            organizationId: orgA.id,
          }
        );
        expect(healPrompt.headers.get('location')).toBe(`/consent?app_id=${app.id}`);

        const healInfo = await healClient.send(getConsentInfo);
        expect(
          extractScopeNames(healInfo.organizations?.[0]?.missingResourceScopes, resource.indicator)
        ).toEqual([apiWrite.name]);
        const { redirectTo: healRedirect } = await healClient.send(consent, {
          organizationConsent: true,
          organizationIds: [orgA.id],
        });
        await healClient.resumeAuthorization(healRedirect);

        const { grants: healedGrants } = await getUserApplicationGrants(user.id, 'thirdParty');
        const healedGrant = healedGrants.find((grant) => grant.id === session1Grant.id);
        expect(healedGrant?.payload.rejected).toBeUndefined();
        expect(
          getResourceScopeString(healedGrant?.payload.resources, resource.indicator)?.split(' ')
        ).toEqual(expect.arrayContaining([apiRead.name, apiWrite.name]));

        const { response: postHealSilent } = await startSessionAuthorization(healClient, {
          appId: app.id,
          appSecret: app.secret,
          resources: [resource.indicator],
          scopes: fullScopes,
          organizationId: orgA.id,
          prompt: Prompt.None,
        });
        expect(
          new URL(postHealSilent.headers.get('location') ?? '').searchParams.get('code')
        ).toEqual(expect.any(String));
      } finally {
        await fixture.cleanUp();
      }
    });
  }
);

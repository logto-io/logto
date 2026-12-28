import { UserScope } from '@logto/core-kit';
import { AccountCenterControlValue, defaultTenantId } from '@logto/schemas';
import { generateStandardId } from '@logto/shared';
import { assert, assertEnv } from '@silverhand/essentials';
import { createPool, sql } from '@silverhand/slonik';

import { enableAllAccountCenterFields, updateAccountCenter } from '#src/api/account-center.js';
import { getUserApplicationGrants, revokeUserGrant } from '#src/api/admin-user.js';
import { authedAdminApi } from '#src/api/api.js';
import {
  deleteApplicationUserConsent,
  deleteApplicationUserConsentOrganization,
  postApplicationUserConsentOrganization,
} from '#src/api/application-user-consent-organization.js';
import { deleteApplication } from '#src/api/application.js';
import { getMyAccountGrants, getSessions, revokeMyAccountGrant } from '#src/api/my-account.js';
import { OrganizationApi } from '#src/api/organization.js';
import { createVerificationRecordByPassword } from '#src/api/verification-record.js';
import { expectRejects } from '#src/helpers/index.js';
import {
  createDefaultTenantUserWithPassword,
  deleteDefaultTenantUser,
  signInAndGetUserApi,
  signInWithSocialAndGetUserApi,
} from '#src/helpers/profile.js';
import {
  assertRefreshTokenInvalidGrant,
  createAppAndSignInWithPassword,
  findSessionByAppId,
} from '#src/helpers/session.js';
import { enableAllPasswordSignInMethods } from '#src/helpers/sign-in-experience.js';
import { devFeatureTest } from '#src/utils.js';

describe('account center grant management', () => {
  beforeAll(async () => {
    await enableAllPasswordSignInMethods();
    await enableAllAccountCenterFields(authedAdminApi);
  });

  describe('GET /my-account/grants', () => {
    it('should fail if scope is missing', async () => {
      const { user, username, password } = await createDefaultTenantUserWithPassword();
      const api = await signInAndGetUserApi(username, password);

      const verificationRecordId = await createVerificationRecordByPassword(api, password);

      await expectRejects(getMyAccountGrants(api, verificationRecordId), {
        code: 'auth.unauthorized',
        status: 401,
      });

      await deleteDefaultTenantUser(user.id);
    });

    it('should fail if identity is not verified', async () => {
      const { user } = await createDefaultTenantUserWithPassword();
      // A social sign-in carries no `acr`, so the token alone does not verify the identity.
      const api = await signInWithSocialAndGetUserApi(user.id, {
        scopes: [UserScope.Sessions],
      });

      await expectRejects(getMyAccountGrants(api, ''), {
        code: 'verification_record.permission_denied',
        status: 401,
      });

      await deleteDefaultTenantUser(user.id);
    });

    it('should get grants successfully and support appType filters', async () => {
      const { user, username, password } = await createDefaultTenantUserWithPassword();

      const firstPartySignIn = await createAppAndSignInWithPassword({
        username,
        password,
        isThirdParty: false,
        scopes: [UserScope.Profile],
      });

      const thirdPartySignIn = await createAppAndSignInWithPassword({
        username,
        password,
        isThirdParty: true,
        scopes: [UserScope.Profile],
      });

      const api = await signInAndGetUserApi(username, password, {
        scopes: [UserScope.Sessions],
      });

      const verificationRecordId = await createVerificationRecordByPassword(api, password);

      const { grants: allGrants } = await getMyAccountGrants(api, verificationRecordId);
      expect(allGrants.length).toBeGreaterThanOrEqual(2);
      expect(allGrants.some((grant) => grant.payload.clientId === firstPartySignIn.app.id)).toBe(
        true
      );
      expect(allGrants.some((grant) => grant.payload.clientId === thirdPartySignIn.app.id)).toBe(
        true
      );

      const { grants: firstPartyGrants } = await getMyAccountGrants(
        api,
        verificationRecordId,
        'firstParty'
      );
      expect(firstPartyGrants.length).toBeGreaterThanOrEqual(1);
      expect(
        firstPartyGrants.some((grant) => grant.payload.clientId === firstPartySignIn.app.id)
      ).toBe(true);
      expect(
        firstPartyGrants.some((grant) => grant.payload.clientId === thirdPartySignIn.app.id)
      ).toBe(false);

      const { grants: thirdPartyGrants } = await getMyAccountGrants(
        api,
        verificationRecordId,
        'thirdParty'
      );
      expect(thirdPartyGrants.length).toBeGreaterThanOrEqual(1);
      expect(
        thirdPartyGrants.some((grant) => grant.payload.clientId === thirdPartySignIn.app.id)
      ).toBe(true);
      expect(
        thirdPartyGrants.some((grant) => grant.payload.clientId === firstPartySignIn.app.id)
      ).toBe(false);

      await Promise.all([
        deleteApplication(firstPartySignIn.app.id),
        deleteApplication(thirdPartySignIn.app.id),
      ]);
      await deleteDefaultTenantUser(user.id);
    });
  });

  devFeatureTest.describe('application consents in Account and Management grants APIs', () => {
    const organizations = new OrganizationApi();

    it('lists each application once across devices and retains consent after the last grant is revoked', async () => {
      const { user: alice, username, password } = await createDefaultTenantUserWithPassword();
      const { user: bob } = await createDefaultTenantUserWithPassword();
      const credentials = { username, password, isThirdParty: true, scopes: [UserScope.Profile] };
      const { app: taskBoard, signIn } = await createAppAndSignInWithPassword({
        ...credentials,
        appName: 'TaskBoard',
      });
      const { app: wiki } = await createAppAndSignInWithPassword({
        ...credentials,
        appName: 'Wiki',
      });
      const [engineering, regionalEngineering, marketing] = await Promise.all([
        organizations.create({ name: 'Engineering' }),
        organizations.create({ name: 'Engineering' }),
        organizations.create({ name: 'Marketing' }),
      ]);
      const wikiApplication = { id: wiki.id, name: wiki.name };
      const wikiUserConsent = { application: wikiApplication, organizations: [] };
      const pool = await createPool(assertEnv('DB_URL'));

      try {
        await signIn();
        const before = await getUserApplicationGrants(alice.id, 'thirdParty');
        expect(before.applicationConsents).toEqual([
          { application: { id: taskBoard.id, name: taskBoard.name }, organizations: [] },
          wikiUserConsent,
        ]);
        const wikiGrant = before.grants.find(({ application }) => application.id === wiki.id);
        assert(wikiGrant, new Error('Missing Wiki grant'));

        await Promise.all([
          organizations.addUsers(engineering.id, [alice.id, bob.id]),
          organizations.addUsers(regionalEngineering.id, [alice.id]),
          organizations.addUsers(marketing.id, [alice.id]),
        ]);
        // TaskBoard has no configured organization scopes. Wiki predates scope tracking.
        await postApplicationUserConsentOrganization(taskBoard.id, alice.id, {
          organizationIds: [marketing.id, engineering.id, regionalEngineering.id],
        });
        await postApplicationUserConsentOrganization(wiki.id, bob.id, {
          organizationIds: [engineering.id],
        });
        await pool.query(sql`
          insert into application_user_consent_organizations (tenant_id, application_id, user_id, organization_id)
          values (${defaultTenantId}, ${wiki.id}, ${alice.id}, ${marketing.id})
        `);
        await revokeUserGrant(alice.id, wikiGrant.id);

        const api = await signInAndGetUserApi(username, password, { scopes: [UserScope.Sessions] });
        const verificationId = await createVerificationRecordByPassword(api, password);
        const listThirdPartyGrants = async () =>
          Promise.all([
            getMyAccountGrants(api, verificationId, 'thirdParty'),
            getUserApplicationGrants(alice.id, 'thirdParty'),
          ]);
        for (const { grants, applicationConsents } of await listThirdPartyGrants()) {
          const grantAppIds = grants.map(({ application }) => application.id);
          expect(grantAppIds).toEqual([taskBoard.id, taskBoard.id]);
          expect(applicationConsents).toHaveLength(2);
          const [taskBoardConsent, wikiConsent] = applicationConsents ?? [];
          expect(taskBoardConsent?.application.id).toBe(taskBoard.id);
          expect(taskBoardConsent?.organizations.map(({ name }) => name)).toEqual([
            'Engineering',
            'Engineering',
            'Marketing',
          ]);
          expect(taskBoardConsent?.organizations.map(({ id }) => id)).toEqual(
            expect.arrayContaining([engineering.id, regionalEngineering.id, marketing.id])
          );
          expect(wikiConsent).toEqual({
            application: wikiApplication,
            organizations: [{ id: marketing.id, name: marketing.name }],
          });
        }
        await expect(
          getMyAccountGrants(api, verificationId, 'firstParty')
        ).resolves.not.toHaveProperty('applicationConsents');
        await expect(getUserApplicationGrants(alice.id, 'firstParty')).resolves.not.toHaveProperty(
          'applicationConsents'
        );

        await deleteApplicationUserConsent(taskBoard.id, alice.id);
        await deleteApplicationUserConsentOrganization(wiki.id, alice.id, marketing.id);
        for (const response of await listThirdPartyGrants()) {
          expect(response).toEqual({ grants: [], applicationConsents: [wikiUserConsent] });
        }

        await deleteApplicationUserConsent(wiki.id, alice.id);
        for (const response of await listThirdPartyGrants()) {
          expect(response).toEqual({ grants: [], applicationConsents: [] });
        }
        await expect(deleteApplicationUserConsent(wiki.id, alice.id)).resolves.toHaveProperty(
          'status',
          204
        );

        // Bob's organization consent has no corresponding user consent record.
        const bobGrants = await getUserApplicationGrants(bob.id, 'thirdParty');
        expect(bobGrants.applicationConsents).toEqual([
          {
            application: wikiApplication,
            organizations: [{ id: engineering.id, name: engineering.name }],
          },
        ]);
      } finally {
        await Promise.all([
          pool.end(),
          deleteApplication(taskBoard.id),
          deleteApplication(wiki.id),
          organizations.delete(engineering.id),
          organizations.delete(regionalEngineering.id),
          organizations.delete(marketing.id),
          deleteDefaultTenantUser(alice.id),
          deleteDefaultTenantUser(bob.id),
        ]);
      }
    });

    it('keeps CIMD organizations grant-scoped and excludes first-party applications', async () => {
      const { user: alice, username, password } = await createDefaultTenantUserWithPassword();
      const { app: intranet } = await createAppAndSignInWithPassword({
        username,
        password,
        appName: 'Intranet',
      });
      const engineering = await organizations.create({ name: 'Engineering' });
      const pool = await createPool(assertEnv('DB_URL'));
      const grantId = generateStandardId();
      const clientId = 'https://calendar.example.com/client.json';
      const iat = Math.floor(Date.now() / 1000);
      const payload = {
        kind: 'Grant',
        accountId: alice.id,
        clientId,
        iat,
        exp: iat + 3600,
        jti: grantId,
      };

      try {
        await organizations.addUsers(engineering.id, [alice.id]);
        await pool.query(sql`
          insert into oidc_model_instances (tenant_id, model_name, id, payload, expires_at)
          values (${defaultTenantId}, 'Grant', ${grantId}, ${sql.jsonb(payload)}, now() + interval '1 hour')
        `);
        await pool.query(sql`
          insert into cimd_grant_client_snapshots (tenant_id, grant_id, client_id, name)
          values (${defaultTenantId}, ${grantId}, ${clientId}, 'Calendar')
        `);
        await pool.query(sql`
          insert into cimd_grant_organizations (tenant_id, grant_id, user_id, organization_id)
          values (${defaultTenantId}, ${grantId}, ${alice.id}, ${engineering.id})
        `);
        await pool.query(sql`
          insert into application_user_consent_organizations (tenant_id, application_id, user_id, organization_id)
          values (${defaultTenantId}, ${intranet.id}, ${alice.id}, ${engineering.id})
        `);

        await expectRejects(deleteApplicationUserConsent(intranet.id, alice.id), {
          code: 'application.third_party_application_only',
          status: 422,
        });
        const api = await signInAndGetUserApi(username, password, { scopes: [UserScope.Sessions] });
        const verificationId = await createVerificationRecordByPassword(api, password);
        const responses = await Promise.all([
          getMyAccountGrants(api, verificationId),
          getUserApplicationGrants(alice.id),
        ]);
        for (const { grants, applicationConsents } of responses) {
          expect(grants.map(({ application }) => application)).toEqual(
            expect.arrayContaining([
              { id: clientId, name: 'Calendar' },
              { id: intranet.id, name: intranet.name },
            ])
          );
          expect(applicationConsents).toEqual([]);
        }
      } finally {
        await pool.query(sql`
          delete from oidc_model_instances
          where tenant_id = ${defaultTenantId} and model_name = 'Grant' and id = ${grantId}
        `);
        await Promise.all([
          pool.end(),
          deleteApplication(intranet.id),
          organizations.delete(engineering.id),
          deleteDefaultTenantUser(alice.id),
        ]);
      }
    });
  });

  describe('DELETE /my-account/grants/:grantId', () => {
    it('should fail if scope is missing', async () => {
      const { user, username, password } = await createDefaultTenantUserWithPassword();

      const { app } = await createAppAndSignInWithPassword({
        username,
        password,
        scopes: [UserScope.Profile],
      });

      const api = await signInAndGetUserApi(username, password);
      const verificationRecordId = await createVerificationRecordByPassword(api, password);
      const { grants } = await getUserApplicationGrants(user.id);
      const grant = grants.find((item) => item.payload.clientId === app.id);
      assert(grant, new Error('Grant not found for application'));

      await expectRejects(revokeMyAccountGrant(api, grant.id, verificationRecordId), {
        code: 'auth.unauthorized',
        status: 401,
      });

      await deleteApplication(app.id);
      await deleteDefaultTenantUser(user.id);
    });

    it('should fail if session field is not editable', async () => {
      await updateAccountCenter({
        enabled: true,
        fields: {
          session: AccountCenterControlValue.ReadOnly,
        },
      });

      const { user, username, password } = await createDefaultTenantUserWithPassword();
      const { app } = await createAppAndSignInWithPassword({
        username,
        password,
        scopes: [UserScope.Profile],
      });

      const api = await signInAndGetUserApi(username, password, {
        scopes: [UserScope.Sessions],
      });
      const verificationRecordId = await createVerificationRecordByPassword(api, password);
      const { grants } = await getUserApplicationGrants(user.id);
      const grant = grants.find((item) => item.payload.clientId === app.id);
      assert(grant, new Error('Grant not found for application'));

      await expectRejects(revokeMyAccountGrant(api, grant.id, verificationRecordId), {
        code: 'account_center.field_not_editable',
        status: 400,
      });

      await deleteApplication(app.id);
      await deleteDefaultTenantUser(user.id);
      await enableAllAccountCenterFields(authedAdminApi);
    });

    it('should fail if identity is not verified', async () => {
      const { user, username, password } = await createDefaultTenantUserWithPassword();

      const { app } = await createAppAndSignInWithPassword({
        username,
        password,
        scopes: [UserScope.Profile],
      });

      const api = await signInAndGetUserApi(username, password, {
        scopes: [UserScope.Sessions],
      });
      const verifiedRecordId = await createVerificationRecordByPassword(api, password);
      const { grants } = await getMyAccountGrants(api, verifiedRecordId);
      const grant = grants.find((item) => item.payload.clientId === app.id);
      assert(grant, new Error('Grant not found for application'));

      // A social sign-in carries no `acr`: the empty verification record is the only proof, and it
      // is not acceptable.
      const noAuthenticationContextApi = await signInWithSocialAndGetUserApi(user.id, {
        scopes: [UserScope.Sessions],
      });

      await expectRejects(revokeMyAccountGrant(noAuthenticationContextApi, grant.id, ''), {
        code: 'verification_record.permission_denied',
        status: 401,
      });

      await deleteApplication(app.id);
      await deleteDefaultTenantUser(user.id);
    });

    it('should revoke grant by grant id', async () => {
      const { user, username, password } = await createDefaultTenantUserWithPassword();

      const { app, refreshToken } = await createAppAndSignInWithPassword({
        username,
        password,
        scopes: [UserScope.Profile],
      });

      assert(refreshToken, new Error('No refresh token found'));

      const api = await signInAndGetUserApi(username, password, {
        scopes: [UserScope.Sessions],
      });
      const verificationRecordId = await createVerificationRecordByPassword(api, password);

      const { grants } = await getMyAccountGrants(api, verificationRecordId);
      const grant = grants.find((item) => item.payload.clientId === app.id);
      assert(grant, new Error('Grant not found for application'));

      await revokeMyAccountGrant(api, grant.id, verificationRecordId);

      await assertRefreshTokenInvalidGrant({
        clientId: app.id,
        refreshToken,
      });

      const { sessions } = await getSessions(api, verificationRecordId);
      const appSession = findSessionByAppId(sessions, app.id);
      expect(appSession).toBeUndefined();

      await deleteApplication(app.id);
      await deleteDefaultTenantUser(user.id);
    });
  });
});

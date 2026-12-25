import { UserScope, buildOrganizationUrn } from '@logto/core-kit';
import { SessionGrantRevokeTarget } from '@logto/schemas';
import { assert, assertEnv } from '@silverhand/essentials';
import { createInterceptorsPreset, createPool } from '@silverhand/slonik';

import { enableAllAccountCenterFields } from '#src/api/account-center.js';
import { authedAdminApi } from '#src/api/api.js';
import {
  getApplicationUserConsentOrganization,
  postApplicationUserConsentOrganization,
} from '#src/api/application-user-consent-organization.js';
import { deleteApplication } from '#src/api/application.js';
import { deleteSession, getMyAccountGrants, getSessions } from '#src/api/my-account.js';
import { OrganizationApi } from '#src/api/organization.js';
import { createVerificationRecordByPassword } from '#src/api/verification-record.js';
import { expectRejects } from '#src/helpers/index.js';
import {
  createDefaultTenantUserWithPassword,
  deleteDefaultTenantUser,
  signInAndGetUserApi,
} from '#src/helpers/profile.js';
import {
  assertRefreshTokenInvalidGrant,
  createAppAndSignInWithPassword,
  findSessionByAppId,
  findUserConsent,
} from '#src/helpers/session.js';
import { enableAllPasswordSignInMethods } from '#src/helpers/sign-in-experience.js';
import { devFeatureTest } from '#src/utils.js';

const organizations = new OrganizationApi();

const authorizeApplication = async (appName: string) => {
  const { user: alice, username, password } = await createDefaultTenantUserWithPassword();
  const { app, client, signIn } = await createAppAndSignInWithPassword({
    username,
    password,
    appName,
    isThirdParty: true,
    scopes: [UserScope.Profile, UserScope.Organizations],
  });
  const [engineering, marketing] = await Promise.all([
    organizations.create({ name: 'Engineering' }),
    organizations.create({ name: 'Marketing' }),
  ]);
  await Promise.all([
    organizations.addUsers(engineering.id, [alice.id]),
    organizations.addUsers(marketing.id, [alice.id]),
  ]);
  await postApplicationUserConsentOrganization(app.id, alice.id, {
    organizationIds: [engineering.id, marketing.id],
  });
  const api = await signInAndGetUserApi(username, password, { scopes: [UserScope.Sessions] });
  const verificationId = await createVerificationRecordByPassword(api, password);
  const headers = { 'logto-verification-id': verificationId };
  const path = `api/my-account/applications/${app.id}`;

  return {
    app,
    userId: alice.id,
    client,
    signIn,
    engineering,
    marketing,
    sessions: async () => getSessions(api, verificationId),
    authorizations: async () => getMyAccountGrants(api, verificationId, 'thirdParty'),
    consents: async () => getApplicationUserConsentOrganization(app.id, alice.id),
    disconnectEngineering: async () =>
      api.delete(`${path}/consent-organizations/${engineering.id}`, { headers }),
    removeApplication: async () => api.delete(path, { headers }),
    revokeDevice: async (uid: string) =>
      deleteSession(api, uid, verificationId, { revokeGrantsTarget: SessionGrantRevokeTarget.All }),
    cleanUp: async () =>
      Promise.all([
        deleteApplication(app.id),
        organizations.delete(engineering.id),
        organizations.delete(marketing.id),
        deleteDefaultTenantUser(alice.id),
      ]),
  };
};

devFeatureTest.describe('Account Center application consent revocation', () => {
  beforeAll(async () => {
    await enableAllPasswordSignInMethods();
    await enableAllAccountCenterFields(authedAdminApi);
  });

  it('disconnects Engineering on both devices and removes TaskBoard without signing Alice out', async () => {
    const taskBoard = await authorizeApplication('TaskBoard');
    const { app, engineering, marketing, client: laptop } = taskBoard;
    const pool = await createPool(assertEnv('DB_URL'), {
      interceptors: createInterceptorsPreset(),
    });
    try {
      const { client: phone } = await taskBoard.signIn();
      const devices = [laptop, phone];
      const { sessions: before } = await taskBoard.sessions();
      const taskBoardSessions = before.filter(({ payload }) => payload.authorizations?.[app.id]);
      expect(taskBoardSessions).toHaveLength(2);
      await Promise.all(
        devices.map(async (client) => {
          await expect(client.getOrganizationTokenClaims(engineering.id)).resolves.toMatchObject({
            aud: buildOrganizationUrn(engineering.id),
          });
          await client.clearAccessToken();
        })
      );

      const userConsent = await findUserConsent(pool, app.id, taskBoard.userId);
      expect(userConsent?.resourceScopes).toEqual({});
      await expect(taskBoard.disconnectEngineering()).resolves.toHaveProperty('status', 204);
      await expect(findUserConsent(pool, app.id, taskBoard.userId)).resolves.toEqual(userConsent);
      await expectRejects(taskBoard.disconnectEngineering(), {
        status: 404,
        code: 'entity.not_found',
      });
      const refreshTokens = await Promise.all(
        devices.map(async (client) => {
          const beforeDenial = await client.getRefreshToken();
          await expect(client.getOrganizationTokenClaims(engineering.id)).rejects.toMatchObject({
            code: 'oidc.access_denied',
            cause: { status: 403 },
          });
          expect((await client.getRefreshToken()) === beforeDenial).toBe(true);
          await expect(client.getOrganizationTokenClaims(marketing.id)).resolves.toMatchObject({
            aud: buildOrganizationUrn(marketing.id),
          });
          await expect(client.getAccessToken()).resolves.toEqual(expect.any(String));
          const refreshToken = await client.getRefreshToken();
          assert(refreshToken, new Error('Missing TaskBoard refresh token'));
          return refreshToken;
        })
      );
      const { grants } = await taskBoard.authorizations();
      expect(grants).toHaveLength(2);

      await expect(taskBoard.removeApplication()).resolves.toHaveProperty('status', 204);
      await expect(findUserConsent(pool, app.id, taskBoard.userId)).resolves.toBeNull();
      await Promise.all(
        refreshTokens.map(async (refreshToken) =>
          assertRefreshTokenInvalidGrant({ clientId: app.id, refreshToken })
        )
      );
      const { sessions: after } = await taskBoard.sessions();
      for (const { payload } of taskBoardSessions) {
        const session = after.find(({ payload: current }) => current.uid === payload.uid);
        assert(session, new Error('Removing TaskBoard signed Alice out'));
        expect(session.payload.jti).toBe(payload.jti);
        expect(session.payload.authorizations?.[app.id]).toBeUndefined();
      }
      await expect(taskBoard.consents()).resolves.toEqual({ organizations: [] });
      await expect(taskBoard.authorizations()).resolves.toEqual({
        grants: [],
        applicationConsents: [],
      });
      await expect(taskBoard.removeApplication()).resolves.toHaveProperty('status', 204);
    } finally {
      await Promise.all([pool.end(), taskBoard.cleanUp()]);
    }
  });

  it('clears all of Alice’s organizations without disconnecting Bob from TaskBoard', async () => {
    const taskBoard = await authorizeApplication('TaskBoard');
    const { user: bob } = await createDefaultTenantUserWithPassword();
    try {
      await organizations.addUsers(taskBoard.marketing.id, [bob.id]);
      await postApplicationUserConsentOrganization(taskBoard.app.id, bob.id, {
        organizationIds: [taskBoard.marketing.id],
      });

      await expect(taskBoard.removeApplication()).resolves.toHaveProperty('status', 204);
      await expect(taskBoard.consents()).resolves.toEqual({ organizations: [] });
      await expect(
        getApplicationUserConsentOrganization(taskBoard.app.id, bob.id)
      ).resolves.toMatchObject({
        organizations: [{ id: taskBoard.marketing.id }],
      });
    } finally {
      await Promise.all([taskBoard.cleanUp(), deleteDefaultTenantUser(bob.id)]);
    }
  });

  it('disconnects one organization and removes Wiki after Alice revokes her only device grant', async () => {
    const wiki = await authorizeApplication('Wiki');
    try {
      const { sessions } = await wiki.sessions();
      const session = findSessionByAppId(sessions, wiki.app.id);
      assert(session, new Error('Missing Wiki session'));
      await wiki.revokeDevice(session.payload.uid);
      const { grants, applicationConsents } = await wiki.authorizations();
      expect(grants).toEqual([]);
      expect(applicationConsents?.[0]?.organizations).toHaveLength(2);

      await expect(wiki.disconnectEngineering()).resolves.toHaveProperty('status', 204);
      await expect(wiki.consents()).resolves.toMatchObject({
        organizations: [{ id: wiki.marketing.id }],
      });
      await expect(wiki.removeApplication()).resolves.toHaveProperty('status', 204);
      await expect(wiki.consents()).resolves.toEqual({ organizations: [] });
      await expect(wiki.authorizations()).resolves.toEqual({
        grants: [],
        applicationConsents: [],
      });
    } finally {
      await wiki.cleanUp();
    }
  });
});

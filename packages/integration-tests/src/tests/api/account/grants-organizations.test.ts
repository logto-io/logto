import { UserScope } from '@logto/core-kit';
import { GrantType } from '@logto/schemas';
import { assert } from '@silverhand/essentials';
import { type KyInstance } from 'ky';

import { enableAllAccountCenterFields } from '#src/api/account-center.js';
import { getUserApplicationGrants } from '#src/api/admin-user.js';
import { authedAdminApi } from '#src/api/api.js';
import {
  getApplicationUserConsentOrganization,
  postApplicationUserConsentOrganization,
} from '#src/api/application-user-consent-organization.js';
import { deleteApplication } from '#src/api/application.js';
import { getMyAccountGrants, getSessions } from '#src/api/my-account.js';
import { createVerificationRecordByPassword } from '#src/api/verification-record.js';
import { defaultConfig } from '#src/client/index.js';
import { expectRejects } from '#src/helpers/index.js';
import { OrganizationApiTest } from '#src/helpers/organization.js';
import {
  createDefaultTenantUserWithPassword,
  deleteDefaultTenantUser,
  signInAndGetUserApi,
} from '#src/helpers/profile.js';
import {
  assertRefreshTokenInvalidGrant,
  createAppAndSignInWithPassword,
  findSessionByAppId,
} from '#src/helpers/session.js';
import { enableAllPasswordSignInMethods } from '#src/helpers/sign-in-experience.js';
import { devFeatureTest, generateTestName } from '#src/utils.js';

const tokenEndpoint = `${defaultConfig.endpoint}/oidc/token`;
const verificationRecordIdHeader = 'logto-verification-id';

const revokeMyAccountApplicationConsentOrganization = async (
  api: KyInstance,
  applicationId: string,
  organizationId: string,
  verificationRecordId: string
) =>
  api.delete(
    `api/my-account/applications/${encodeURIComponent(
      applicationId
    )}/consent-organizations/${encodeURIComponent(organizationId)}`,
    {
      headers: { [verificationRecordIdHeader]: verificationRecordId },
    }
  );

const revokeMyAccountApplication = async (
  api: KyInstance,
  applicationId: string,
  verificationRecordId: string
) =>
  api.delete(`api/my-account/applications/${encodeURIComponent(applicationId)}`, {
    headers: { [verificationRecordIdHeader]: verificationRecordId },
  });

const exchangeRefreshTokenForOrganization = async ({
  clientId,
  refreshToken,
  organizationId,
}: {
  clientId: string;
  refreshToken: string;
  organizationId: string;
}) =>
  fetch(tokenEndpoint, {
    method: 'POST',
    headers: { 'content-type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      grant_type: GrantType.RefreshToken,
      client_id: clientId,
      refresh_token: refreshToken,
      organization_id: organizationId,
    }),
  });

devFeatureTest.describe('account center grant organizations and revocation', () => {
  beforeAll(async () => {
    await enableAllPasswordSignInMethods();
    await enableAllAccountCenterFields(authedAdminApi);
  });

  it('exposes consented organizations for registered third-party apps on Account and Management APIs and omits them for first-party apps', async () => {
    const organizationApi = new OrganizationApiTest();
    const { user, username, password } = await createDefaultTenantUserWithPassword();
    const [orgA, orgB] = await Promise.all([
      organizationApi.create({ name: generateTestName() }),
      organizationApi.create({ name: generateTestName() }),
    ]);
    await Promise.all([
      organizationApi.addUsers(orgA.id, [user.id]),
      organizationApi.addUsers(orgB.id, [user.id]),
    ]);

    const firstPartySignIn = await createAppAndSignInWithPassword({
      username,
      password,
      isThirdParty: false,
      scopes: [UserScope.Profile, UserScope.Organizations],
    });
    const thirdPartyWithOrgs = await createAppAndSignInWithPassword({
      username,
      password,
      isThirdParty: true,
      scopes: [UserScope.Profile, UserScope.Organizations],
    });
    const thirdPartyWithoutOrgs = await createAppAndSignInWithPassword({
      username,
      password,
      isThirdParty: true,
      scopes: [UserScope.Profile],
    });

    try {
      await postApplicationUserConsentOrganization(thirdPartyWithOrgs.app.id, user.id, {
        organizationIds: [orgA.id, orgB.id],
      });

      const api = await signInAndGetUserApi(username, password, {
        scopes: [UserScope.Sessions],
      });
      const verificationRecordId = await createVerificationRecordByPassword(api, password);

      const [{ grants: accountGrants }, { grants: adminGrants }] = await Promise.all([
        getMyAccountGrants(api, verificationRecordId),
        getUserApplicationGrants(user.id),
      ]);

      for (const grants of [accountGrants, adminGrants]) {
        const firstPartyGrant = grants.find(
          (grant) => grant.payload.clientId === firstPartySignIn.app.id
        );
        const thirdPartyGrantWithOrgs = grants.find(
          (grant) => grant.payload.clientId === thirdPartyWithOrgs.app.id
        );
        const thirdPartyGrantWithoutOrgs = grants.find(
          (grant) => grant.payload.clientId === thirdPartyWithoutOrgs.app.id
        );

        assert(firstPartyGrant, new Error('First-party grant not found'));
        assert(thirdPartyGrantWithOrgs, new Error('Third-party grant with orgs not found'));
        assert(thirdPartyGrantWithoutOrgs, new Error('Third-party grant without orgs not found'));

        expect(firstPartyGrant.organizations).toBeUndefined();
        expect(Object.keys(firstPartyGrant)).not.toContain('organizations');
        expect(thirdPartyGrantWithOrgs.organizations).toHaveLength(2);
        expect(thirdPartyGrantWithOrgs.organizations).toEqual(
          expect.arrayContaining([
            { id: orgA.id, name: orgA.name },
            { id: orgB.id, name: orgB.name },
          ])
        );
        expect(thirdPartyGrantWithoutOrgs.organizations).toEqual([]);
      }
    } finally {
      await Promise.all([
        deleteApplication(firstPartySignIn.app.id),
        deleteApplication(thirdPartyWithOrgs.app.id),
        deleteApplication(thirdPartyWithoutOrgs.app.id),
        organizationApi.cleanUp(),
      ]);
      await deleteDefaultTenantUser(user.id);
    }
  });

  it('revokes a single consented organization immediately while keeping other organizations active', async () => {
    const organizationApi = new OrganizationApiTest();
    const { user, username, password } = await createDefaultTenantUserWithPassword();
    const [orgA, orgB] = await Promise.all([
      organizationApi.create({ name: generateTestName() }),
      organizationApi.create({ name: generateTestName() }),
    ]);
    await Promise.all([
      organizationApi.addUsers(orgA.id, [user.id]),
      organizationApi.addUsers(orgB.id, [user.id]),
    ]);

    const { app, refreshToken } = await createAppAndSignInWithPassword({
      username,
      password,
      isThirdParty: true,
      scopes: [UserScope.Profile, UserScope.Organizations],
    });
    assert(refreshToken, new Error('No refresh token found'));

    try {
      await postApplicationUserConsentOrganization(app.id, user.id, {
        organizationIds: [orgA.id, orgB.id],
      });

      const api = await signInAndGetUserApi(username, password, {
        scopes: [UserScope.Sessions],
      });
      const verificationRecordId = await createVerificationRecordByPassword(api, password);

      await revokeMyAccountApplicationConsentOrganization(
        api,
        app.id,
        orgA.id,
        verificationRecordId
      );

      // Revoked organization is immediately blocked on token exchange.
      const revokedOrgResponse = await exchangeRefreshTokenForOrganization({
        clientId: app.id,
        refreshToken,
        organizationId: orgA.id,
      });
      expect(revokedOrgResponse.status).toBe(403);
      expect(await revokedOrgResponse.json()).toMatchObject({
        error: 'access_denied',
      });

      // Remaining consented organization continues to work on the same refresh token.
      const activeOrgResponse = await exchangeRefreshTokenForOrganization({
        clientId: app.id,
        refreshToken,
        organizationId: orgB.id,
      });
      expect(activeOrgResponse.status).toBe(200);
      const activeOrgBody = (await activeOrgResponse.json()) as { access_token?: unknown };
      expect(typeof activeOrgBody.access_token).toBe('string');

      // Grants endpoints reflect only Org B.
      const { grants } = await getMyAccountGrants(api, verificationRecordId, 'thirdParty');
      const appGrant = grants.find((grant) => grant.payload.clientId === app.id);
      expect(appGrant?.organizations).toEqual([{ id: orgB.id, name: orgB.name }]);

      // Deleting an already-absent organization consent record returns 404.
      await expectRejects(
        revokeMyAccountApplicationConsentOrganization(api, app.id, orgA.id, verificationRecordId),
        {
          code: 'entity.not_found',
          status: 404,
        }
      );
    } finally {
      await Promise.all([deleteApplication(app.id), organizationApi.cleanUp()]);
      await deleteDefaultTenantUser(user.id);
    }
  });

  it('revokes all active grants, session authorizations, and consented organizations for an application in one call', async () => {
    const organizationApi = new OrganizationApiTest();
    const { user, username, password } = await createDefaultTenantUserWithPassword();
    const [orgA, orgB] = await Promise.all([
      organizationApi.create({ name: generateTestName() }),
      organizationApi.create({ name: generateTestName() }),
    ]);
    await Promise.all([
      organizationApi.addUsers(orgA.id, [user.id]),
      organizationApi.addUsers(orgB.id, [user.id]),
    ]);

    const {
      app,
      signIn,
      refreshToken: firstRefreshToken,
    } = await createAppAndSignInWithPassword({
      username,
      password,
      isThirdParty: true,
      scopes: [UserScope.Profile, UserScope.Organizations],
    });
    const { refreshToken: secondRefreshToken } = await signIn();
    assert(firstRefreshToken, new Error('No first refresh token found'));
    assert(secondRefreshToken, new Error('No second refresh token found'));

    try {
      await postApplicationUserConsentOrganization(app.id, user.id, {
        organizationIds: [orgA.id, orgB.id],
      });

      const api = await signInAndGetUserApi(username, password, {
        scopes: [UserScope.Sessions],
      });
      const verificationRecordId = await createVerificationRecordByPassword(api, password);

      const { grants: grantsBefore } = await getMyAccountGrants(
        api,
        verificationRecordId,
        'thirdParty'
      );
      expect(grantsBefore.filter((grant) => grant.payload.clientId === app.id).length).toBe(2);

      await revokeMyAccountApplication(api, app.id, verificationRecordId);

      await Promise.all([
        assertRefreshTokenInvalidGrant({ clientId: app.id, refreshToken: firstRefreshToken }),
        assertRefreshTokenInvalidGrant({ clientId: app.id, refreshToken: secondRefreshToken }),
      ]);

      const [{ sessions }, { grants: grantsAfter }, { organizations: consentOrgsAfter }] =
        await Promise.all([
          getSessions(api, verificationRecordId),
          getMyAccountGrants(api, verificationRecordId, 'thirdParty'),
          getApplicationUserConsentOrganization(app.id, user.id),
        ]);

      expect(findSessionByAppId(sessions, app.id)).toBeUndefined();
      expect(grantsAfter.some((grant) => grant.payload.clientId === app.id)).toBe(false);
      expect(consentOrgsAfter).toEqual([]);
    } finally {
      await Promise.all([deleteApplication(app.id), organizationApi.cleanUp()]);
      await deleteDefaultTenantUser(user.id);
    }
  });
});

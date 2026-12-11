import assert from 'node:assert';

import { UserScope } from '@logto/core-kit';
import {
  ApplicationType,
  ConnectorType,
  LogResult,
  ManagementApiScope,
  PredefinedScope,
  RoleType,
  SessionGrantRevokeTarget,
  type GetThirdPartyAccessTokenResponse,
} from '@logto/schemas';
import { generateStandardId } from '@logto/shared';

import {
  mockEmailConnectorId,
  mockSocialConnectorId,
  mockSocialConnectorTarget,
} from '#src/__mocks__/connectors-mock.js';
import { enableAllAccountCenterFields } from '#src/api/account-center.js';
import { getUserIdentity, getUserSessions, revokeUserSession } from '#src/api/admin-user.js';
import managementApi, { authedAdminApi } from '#src/api/api.js';
import {
  assignRolesToApplication,
  createApplicationWithSecret,
  deleteApplication,
  updateApplication,
} from '#src/api/application.js';
import { updateConnectorConfig } from '#src/api/connector.js';
import { getAuditLogs } from '#src/api/logs.js';
import {
  getSocialAccessToken,
  getUserInfo,
  updateIdentities,
  updateSocialAccessToken,
} from '#src/api/my-account.js';
import { createRole, deleteRole } from '#src/api/role.js';
import {
  createSocialVerificationRecord,
  createVerificationRecordByPassword,
  verifySocialAuthorization,
} from '#src/api/verification-record.js';
import { isDevFeaturesEnabled } from '#src/constants.js';
import {
  clearConnectorsByTypes,
  setEmailConnector,
  setSocialConnector,
} from '#src/helpers/connector.js';
import { expectRejects } from '#src/helpers/index.js';
import { findManagementApiScope, requestManagementApiToken } from '#src/helpers/management-api.js';
import {
  createDefaultTenantUserWithPassword,
  deleteDefaultTenantUser,
  signInAndGetUserApi,
  signInWithSocialAndGetUserApi,
} from '#src/helpers/profile.js';
import { enableAllPasswordSignInMethods } from '#src/helpers/sign-in-experience.js';
import { devFeatureTest } from '#src/utils.js';

import {
  expectAccountTokenAuditLogs,
  expectManagementTokenAuditLogs,
  socialVerificationAuthorizationCode,
  socialVerificationRedirectUri,
  socialVerificationState,
} from './social-test-utils.js';

describe('my-account (social)', () => {
  const connectorIdMap = new Map<string, string>();

  beforeAll(async () => {
    await enableAllPasswordSignInMethods();
    await enableAllAccountCenterFields();

    await clearConnectorsByTypes([ConnectorType.Social]);

    const [{ id: socialConnectorId }, { id: emailConnectorId }] = await Promise.all([
      setSocialConnector(),
      setEmailConnector(),
    ]);

    connectorIdMap.set(mockSocialConnectorId, socialConnectorId);
    connectorIdMap.set(mockEmailConnectorId, emailConnectorId);

    await updateConnectorConfig(socialConnectorId, {
      enableTokenStorage: true,
    });
  });

  afterAll(async () => {
    await clearConnectorsByTypes([ConnectorType.Social, ConnectorType.Email]);
  });

  describe('POST /my-account/identities', () => {
    it('should fail if scope is missing', async () => {
      const { user, username, password } = await createDefaultTenantUserWithPassword();
      const api = await signInAndGetUserApi(username, password);
      const verificationRecordId = await createVerificationRecordByPassword(api, password);

      await expectRejects(
        updateIdentities(api, verificationRecordId, 'new-verification-record-id'),
        {
          code: 'auth.unauthorized',
          status: 401,
        }
      );

      await deleteDefaultTenantUser(user.id);
    });

    it('should fail if verification record is invalid', async () => {
      const { user } = await createDefaultTenantUserWithPassword();
      // A social sign-in carries no `acr`, so the token alone does not verify the identity.
      const api = await signInWithSocialAndGetUserApi(user.id, {
        scopes: [UserScope.Profile, UserScope.Identities],
      });

      await expectRejects(
        updateIdentities(api, 'invalid-verification-record-id', 'new-verification-record-id'),
        {
          code: 'verification_record.permission_denied',
          status: 401,
        }
      );

      await deleteDefaultTenantUser(user.id);
    });

    it('should fail if new identifier verification record is invalid', async () => {
      const { user, username, password } = await createDefaultTenantUserWithPassword();
      const api = await signInAndGetUserApi(username, password, {
        scopes: [UserScope.Profile, UserScope.Identities],
      });
      const verificationRecordId = await createVerificationRecordByPassword(api, password);

      await expectRejects(
        updateIdentities(api, verificationRecordId, 'new-verification-record-id'),
        {
          code: 'verification_record.not_found',
          status: 400,
        }
      );

      await deleteDefaultTenantUser(user.id);
    });

    describe('create social verification record', () => {
      it('should throw if the connector is not found', async () => {
        const { user, username, password } = await createDefaultTenantUserWithPassword();
        const api = await signInAndGetUserApi(username, password, {
          scopes: [UserScope.Profile, UserScope.Identities],
        });

        await expectRejects(
          createSocialVerificationRecord(
            api,
            'invalid-connector-id',
            socialVerificationState,
            socialVerificationRedirectUri
          ),
          {
            code: 'session.invalid_connector_id',
            status: 422,
          }
        );

        await deleteDefaultTenantUser(user.id);
      });

      it('should throw if the connector is not a social connector', async () => {
        const { user, username, password } = await createDefaultTenantUserWithPassword();
        const api = await signInAndGetUserApi(username, password, {
          scopes: [UserScope.Profile, UserScope.Identities],
        });

        await expectRejects(
          createSocialVerificationRecord(
            api,
            connectorIdMap.get(mockEmailConnectorId)!,
            socialVerificationState,
            socialVerificationRedirectUri
          ),
          {
            code: 'connector.unexpected_type',
            status: 400,
          }
        );

        await deleteDefaultTenantUser(user.id);
      });

      it('should be able to verify social authorization and update user identities', async () => {
        const { user, username, password } = await createDefaultTenantUserWithPassword();
        const api = await signInAndGetUserApi(username, password, {
          scopes: [UserScope.Profile, UserScope.Identities],
        });

        const mockTokenResponse = {
          access_token: 'access_token',
          expires_in: 3600,
          scope: 'profile',
        };

        const mockSocialScope = 'profile custom_scope';

        const { verificationRecordId: newVerificationRecordId, authorizationUri } =
          await createSocialVerificationRecord(
            api,
            connectorIdMap.get(mockSocialConnectorId)!,
            socialVerificationState,
            socialVerificationRedirectUri,
            mockSocialScope
          );

        const authorizationUriParams = new URLSearchParams(authorizationUri.split('?')[1]);
        expect(authorizationUriParams.get('state')).toBe(socialVerificationState);
        expect(authorizationUriParams.get('redirect_uri')).toBe(socialVerificationRedirectUri);
        expect(authorizationUriParams.get('scope')).toBe(mockSocialScope);

        await verifySocialAuthorization(api, newVerificationRecordId, {
          code: socialVerificationAuthorizationCode,
          tokenResponse: mockTokenResponse,
        });

        const verificationRecordId = await createVerificationRecordByPassword(api, password);
        await updateIdentities(api, verificationRecordId, newVerificationRecordId);
        const userInfo = await getUserInfo(api);
        expect(userInfo.identities).toHaveProperty(mockSocialConnectorTarget);

        const { tokenSecret } = await getUserIdentity(user.id, mockSocialConnectorTarget);
        expect(tokenSecret?.metadata.scope).toBe(mockTokenResponse.scope);

        await deleteDefaultTenantUser(user.id);
      });
    });
  });

  devFeatureTest.it(
    'retrieves a stored provider token with an M2M token carrying all after sign-out',
    async () => {
      const connectorId = connectorIdMap.get(mockSocialConnectorId);
      assert(connectorId);
      const [readUsers, all] = await Promise.all([
        findManagementApiScope(ManagementApiScope.ReadUsers),
        findManagementApiScope(PredefinedScope.All),
      ]);

      const { user, username, password } = await createDefaultTenantUserWithPassword();
      const worker = await createApplicationWithSecret(
        'provider-token-worker',
        ApplicationType.MachineToMachine
      );
      const role = await createRole({
        type: RoleType.MachineToMachine,
        scopeIds: [readUsers.id, all.id],
      });
      try {
        const collection = 'applications/' + worker.id + '/provider-token-grants';
        const grant = collection + '/' + connectorId;
        await expect(authedAdminApi.get(collection).json()).resolves.toEqual([]);
        await assignRolesToApplication(worker.id, [role.id]);
        const account = await signInAndGetUserApi(username, password, {
          scopes: [UserScope.Profile, UserScope.Identities],
        });
        const providerUserId = generateStandardId();
        const { verificationRecordId } = await createSocialVerificationRecord(
          account,
          connectorId,
          socialVerificationState,
          socialVerificationRedirectUri
        );
        await verifySocialAuthorization(account, verificationRecordId, {
          code: socialVerificationAuthorizationCode,
          userId: providerUserId,
          tokenResponse: {
            access_token: 'stored-provider-token',
            expires_in: 3600,
            refresh_token: 'vault-only',
            scope: 'profile',
          },
        });
        await updateIdentities(
          account,
          await createVerificationRecordByPassword(account, password),
          verificationRecordId
        );

        const accountToken = await getSocialAccessToken(account, mockSocialConnectorTarget);
        expect(accountToken.identity_id).toBe(providerUserId);

        const { sessions } = await getUserSessions(user.id);
        expect(sessions).toHaveLength(1);
        await revokeUserSession(user.id, sessions[0]!.payload.uid, SessionGrantRevokeTarget.All);
        await expect(getUserSessions(user.id)).resolves.toMatchObject({ sessions: [] });

        const token = await requestManagementApiToken(worker, all.name);
        const retrieve = async (id: string, accessToken = token) =>
          managementApi.get(`users/${user.id}/social-connectors/${id}/access-token`, {
            headers: { authorization: `Bearer ${accessToken}` },
          });
        await expectRejects(retrieve(connectorId), { code: 'auth.forbidden', status: 403 });

        await managementApi.put(grant, { headers: { authorization: `Bearer ${token}` } });
        await authedAdminApi.put(grant);
        await expect(authedAdminApi.get(collection).json()).resolves.toEqual([{ connectorId }]);
        await expectRejects(
          managementApi.get(
            `users/${'x'.repeat(129)}/social-connectors/${connectorId}/access-token`,
            {
              headers: { authorization: `Bearer ${token}` },
            }
          ),
          { code: 'entity.not_found', status: 404 }
        );
        const deniedRetrievals = await getAuditLogs(
          new URLSearchParams({ applicationId: worker.id, logKey: 'ProviderToken.Retrieve' })
        );
        expect(deniedRetrievals).toHaveLength(2);
        for (const { payload } of deniedRetrievals) {
          expect(payload).toMatchObject({ result: LogResult.Error, connectorId });
          expect(payload).not.toHaveProperty('userId');
        }

        await expectRejects(retrieve('not-allowed'), { code: 'auth.forbidden', status: 403 });
        const readToken = await requestManagementApiToken(worker, readUsers.name);
        await expectRejects(retrieve(connectorId, readToken), {
          code: 'auth.forbidden',
          status: 403,
        });
        const response = await retrieve(connectorId);
        expect(response.headers.get('cache-control')).toBe('no-store');
        const result = await response.json<GetThirdPartyAccessTokenResponse>();
        expect(result.identity_id).toBe(accountToken.identity_id);
        expect(result.access_token).toBe('stored-provider-token');
        expect(result).not.toHaveProperty('refresh_token');

        await updateConnectorConfig(connectorId, { enableTokenStorage: false });
        try {
          await expect(authedAdminApi.get(collection).json()).resolves.toEqual([{ connectorId }]);
          await expectRejects(retrieve(connectorId), {
            code: 'connector.token_storage_not_supported',
            status: 422,
          });
          await authedAdminApi.delete(grant);
          await authedAdminApi.delete(grant);
          // An unrelated settings save must never restore a revoked grant.
          await updateApplication(worker.id, { customClientMetadata: worker.customClientMetadata });
          await expect(authedAdminApi.get(collection).json()).resolves.toEqual([]);
        } finally {
          await updateConnectorConfig(connectorId, { enableTokenStorage: true });
        }
        await expectRejects(retrieve(connectorId), { code: 'auth.forbidden', status: 403 });

        await expectManagementTokenAuditLogs(worker.id);
      } finally {
        await Promise.all([
          deleteDefaultTenantUser(user.id),
          deleteApplication(worker.id),
          deleteRole(role.id),
        ]);
      }
    }
  );

  describe('/my-account/identities/:target/access-token', () => {
    it('should update user identities and get access token', async () => {
      const socialIdentityId = generateStandardId();
      const { user, username, password } = await createDefaultTenantUserWithPassword();
      const api = await signInAndGetUserApi(username, password, {
        scopes: [UserScope.Profile, UserScope.Identities],
      });

      const mockTokenResponse = {
        access_token: 'access_token',
        expires_in: 3600,
        scope: 'profile',
      };

      const mockSocialScope = 'profile';

      const { verificationRecordId: newVerificationRecordId, authorizationUri } =
        await createSocialVerificationRecord(
          api,
          connectorIdMap.get(mockSocialConnectorId)!,
          socialVerificationState,
          socialVerificationRedirectUri,
          mockSocialScope
        );

      const authorizationUriParams = new URLSearchParams(authorizationUri.split('?')[1]);
      expect(authorizationUriParams.get('state')).toBe(socialVerificationState);
      expect(authorizationUriParams.get('redirect_uri')).toBe(socialVerificationRedirectUri);
      expect(authorizationUriParams.get('scope')).toBe(mockSocialScope);

      await verifySocialAuthorization(api, newVerificationRecordId, {
        code: socialVerificationAuthorizationCode,
        userId: socialIdentityId,
        tokenResponse: mockTokenResponse,
      });

      const verificationRecordId = await createVerificationRecordByPassword(api, password);
      await updateIdentities(api, verificationRecordId, newVerificationRecordId);
      const userInfo = await getUserInfo(api);
      expect(userInfo.identities?.[mockSocialConnectorTarget]?.userId).toBe(socialIdentityId);

      const { access_token, scope } = await getSocialAccessToken(api, mockSocialConnectorTarget);
      expect(access_token).toBe(mockTokenResponse.access_token);
      expect(scope).toBe(mockTokenResponse.scope);

      // Update social access token
      const updateSocialScope = 'profile custom_scope';
      const {
        verificationRecordId: updateSocialVerificationRecordId,
        authorizationUri: updateAuthorizationUri,
      } = await createSocialVerificationRecord(
        api,
        connectorIdMap.get(mockSocialConnectorId)!,
        socialVerificationState,
        socialVerificationRedirectUri,
        updateSocialScope
      );
      const updateAuthorizationUriParams = new URLSearchParams(
        updateAuthorizationUri.split('?')[1]
      );
      expect(updateAuthorizationUriParams.get('scope')).toBe(updateSocialScope);

      const updateMockTokenResponse = {
        ...mockTokenResponse,
        access_token: 'updated_access_token',
        scope: updateSocialScope,
      };

      await verifySocialAuthorization(api, updateSocialVerificationRecordId, {
        code: socialVerificationAuthorizationCode,
        userId: socialIdentityId,
        tokenResponse: updateMockTokenResponse,
      });

      const updated = await updateSocialAccessToken(
        api,
        mockSocialConnectorTarget,
        updateSocialVerificationRecordId
      );

      expect(updated.identity_id).toBe(isDevFeaturesEnabled ? socialIdentityId : undefined);

      const stored = await getSocialAccessToken(api, mockSocialConnectorTarget);
      expect(stored.access_token).toBe(updateMockTokenResponse.access_token);
      expect(stored.scope).toBe(updateMockTokenResponse.scope);
      await expectAccountTokenAuditLogs(user.id, mockSocialConnectorTarget);

      await deleteDefaultTenantUser(user.id);
    });
  });
});

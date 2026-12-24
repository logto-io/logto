/* eslint-disable max-lines */
import {
  adminConsoleApplicationId,
  adminTenantId,
  MfaFactor,
  type MfaVerification,
  OrganizationInvitationStatus,
  type CreateUser,
  type User,
  UsersPasswordEncryptionMethod,
  userMfaDataKey,
  userOnboardingDataKey,
} from '@logto/schemas';
import { createMockUtils } from '@logto/shared/esm';
import { type Nullable } from '@silverhand/essentials';

import { mockUser } from '#src/__mocks__/user.js';
import { EnvSet } from '#src/env-set/index.js';
import RequestError from '#src/errors/RequestError/index.js';
import { type InsertUserResult } from '#src/libraries/user.js';
import { createMockLogContext } from '#src/test-utils/koa-audit-log.js';
import { createMockProvider } from '#src/test-utils/oidc-provider.js';
import { MockTenant } from '#src/test-utils/tenant.js';
import { createContextWithRouteParameters } from '#src/utils/test-utils.js';

import { type WithHooksAndLogsContext } from '../../types.js';

const { jest } = import.meta;
const { mockEsm } = createMockUtils(jest);

mockEsm('#src/utils/tenant.js', () => ({
  getTenantId: () => [adminTenantId],
}));

const { ProvisionLibrary } = await import('./provision-library.js');

const encryptedTokenSet = {
  encryptedTokenSetBase64: 'encrypted-token-set',
  metadata: {
    hasRefreshToken: true,
  },
};

const mfaVerifications = {
  totp: {
    id: 'totp-id',
    createdAt: '2024-01-01T00:00:00.000Z',
    type: MfaFactor.TOTP,
    key: 'JBSWY3DPEHPK3PXP',
  },
  backupCode: {
    id: 'backup-code-id',
    createdAt: '2024-01-01T00:00:00.000Z',
    type: MfaFactor.BackupCode,
    codes: [
      'd94c2f29ae',
      '74fa801bb7',
      '2cbcc9323c',
      '87299f89aa',
      '0d95df8598',
      '78eedbf35d',
      '0fa4c1fd19',
      '7384b69eb5',
      '7bf2481db7',
      'f00febc9ae',
    ].map((code) => ({ code })),
  },
  webAuthn: {
    id: 'webauthn-id',
    createdAt: '2024-01-01T00:00:00.000Z',
    type: MfaFactor.WebAuthn,
    credentialId: 'AQIDBA',
    publicKey: 'AQIDBAUGBwgJ',
    counter: 0,
    agent: 'agent',
  },
} satisfies Record<string, MfaVerification>;

const createProvisionLibrary = ({
  invitations = [],
  user = mockUser,
}: {
  invitations?: Array<{ status: OrganizationInvitationStatus }>;
  user?: User;
} = {}) => {
  const hasActiveUsers = jest.fn().mockResolvedValue(true);
  const findUserById = jest.fn(async (): Promise<User> => user);
  const findUserByWebAuthnCredential = jest.fn().mockResolvedValue(null);
  const updateUserById = jest.fn(
    async (userId: string, payload: Partial<CreateUser>): Promise<User> => ({
      ...user,
      ...payload,
      id: userId,
    })
  );
  const updateUserByIdIfNoPassword = jest.fn(
    async (userId: string, payload: Partial<CreateUser>): Promise<Nullable<User>> => ({
      ...user,
      ...payload,
      id: userId,
    })
  );
  const checkIdentifierCollision = jest.fn();
  const generateUserId = jest.fn().mockResolvedValue('uid');
  const insertUser = jest.fn(async (user: CreateUser): Promise<InsertUserResult> => [user as User]);
  const provisionOrganizations = jest.fn().mockResolvedValue([]);
  const provisionOrganizationsByEmailDomain = jest.fn().mockResolvedValue([]);
  const upsertSocialTokenSetSecret = jest.fn();
  const upsertEnterpriseSsoTokenSetSecret = jest.fn();
  const findEntities = jest.fn().mockResolvedValue(invitations);
  const findUserSsoIdentityBySsoIdentityId = jest.fn().mockResolvedValue(null);
  const insertUserSsoIdentity = jest.fn();
  const updateDefaultSignInExperience = jest.fn();

  const tenant = new MockTenant(
    createMockProvider(
      jest.fn().mockResolvedValue({ params: { client_id: adminConsoleApplicationId } })
    ),
    {
      users: {
        findUserById,
        findUserByWebAuthnCredential,
        hasActiveUsers,
        updateUserById,
        updateUserByIdIfNoPassword,
      },
      signInExperiences: {
        updateDefaultSignInExperience,
      },
      organizations: {
        // @ts-expect-error -- only `findEntities` is needed by these tests.
        invitations: { findEntities },
      },
      userSsoIdentities: {
        findUserSsoIdentityBySsoIdentityId,
        insert: insertUserSsoIdentity,
      },
    },
    undefined,
    {
      users: {
        checkIdentifierCollision,
        generateUserId,
        insertUser,
        provisionOrganizations,
        provisionOrganizationsByEmailDomain,
      },
      socials: {
        upsertSocialTokenSetSecret,
      },
      ssoConnectors: {
        upsertEnterpriseSsoTokenSetSecret,
      },
    }
  );

  // @ts-expect-error -- mock test context
  const ctx: WithHooksAndLogsContext = {
    assignReleaseOnSuccessInteractionHookResult: jest.fn(),
    assignReleaseAnywayInteractionHookResult: jest.fn(),
    appendDataHookContext: jest.fn(),
    appendExceptionHookContext: jest.fn(),
    ...createContextWithRouteParameters(),
    ...createMockLogContext(),
  };

  return {
    provisionLibrary: new ProvisionLibrary(tenant, ctx),
    ctx,
    findUserById,
    findUserByWebAuthnCredential,
    hasActiveUsers,
    updateUserById,
    updateUserByIdIfNoPassword,
    checkIdentifierCollision,
    insertUser,
    provisionOrganizations,
    provisionOrganizationsByEmailDomain,
    upsertSocialTokenSetSecret,
    upsertEnterpriseSsoTokenSetSecret,
    findEntities,
    findUserSsoIdentityBySsoIdentityId,
    updateDefaultSignInExperience,
  };
};

describe('ProvisionLibrary', () => {
  const originalIsCloud = EnvSet.values.isCloud;
  const originalIsIntegrationTest = EnvSet.values.isIntegrationTest;

  afterEach(() => {
    // eslint-disable-next-line @silverhand/fp/no-mutation
    (EnvSet.values as { isCloud: boolean; isIntegrationTest: boolean }).isCloud = originalIsCloud;
    // eslint-disable-next-line @silverhand/fp/no-mutation
    (EnvSet.values as { isCloud: boolean; isIntegrationTest: boolean }).isIntegrationTest =
      originalIsIntegrationTest;
  });

  describe('createUser', () => {
    it('checks identifiers and preserves create side effects', async () => {
      // eslint-disable-next-line @silverhand/fp/no-mutation
      (EnvSet.values as { isCloud: boolean; isIntegrationTest: boolean }).isCloud = false;
      // eslint-disable-next-line @silverhand/fp/no-mutation
      (EnvSet.values as { isCloud: boolean; isIntegrationTest: boolean }).isIntegrationTest = false;

      const {
        provisionLibrary,
        ctx,
        hasActiveUsers,
        checkIdentifierCollision,
        insertUser,
        provisionOrganizations,
        provisionOrganizationsByEmailDomain,
        upsertSocialTokenSetSecret,
        upsertEnterpriseSsoTokenSetSecret,
        updateDefaultSignInExperience,
      } = createProvisionLibrary();

      await provisionLibrary.createUser(
        {
          name: 'Jane Doe',
          username: 'jane',
          primaryEmail: 'jane@example.com',
          primaryPhone: '+1234567890',
          customData: {
            plan: 'pro',
            upstreamId: 'user-1',
          },
          passwordEncrypted: 'hashed-password',
          passwordEncryptionMethod: UsersPasswordEncryptionMethod.Argon2i,
          socialIdentity: {
            target: 'google',
            userInfo: {
              id: 'google-user-id',
              email: 'jane@example.com',
            },
          },
          jitOrganizationIds: ['jit-organization-id'],
          jitOrganizationRoles: [
            {
              organizationId: 'jit-organization-id',
              organizationRoleIds: ['jit-organization-role-id'],
            },
          ],
          socialConnectorTokenSetSecret: {
            encryptedTokenSet,
            socialConnectorRelationPayload: {
              connectorId: 'google',
              target: 'google',
              identityId: 'google-user-id',
            },
          },
          enterpriseSsoConnectorTokenSetSecret: {
            encryptedTokenSet,
            enterpriseSsoConnectorRelationPayload: {
              ssoConnectorId: 'sso-connector-id',
              issuer: 'https://sso.example.com',
              identityId: 'sso-user-id',
            },
          },
        },
        {
          checkIdentifierCollision: true,
          mergeCustomData: true,
        }
      );

      expect(checkIdentifierCollision).toHaveBeenCalledWith({
        username: 'jane',
        primaryEmail: 'jane@example.com',
        primaryPhone: '+1234567890',
        identity: {
          target: 'google',
          id: 'google-user-id',
        },
      });
      expect(Number(checkIdentifierCollision.mock.invocationCallOrder[0])).toBeLessThan(
        Number(insertUser.mock.invocationCallOrder[0])
      );

      expect(insertUser).toHaveBeenCalledWith(
        expect.objectContaining({
          id: 'uid',
          name: 'Jane Doe',
          username: 'jane',
          primaryEmail: 'jane@example.com',
          primaryPhone: '+1234567890',
          customData: {
            plan: 'pro',
            upstreamId: 'user-1',
          },
          identities: {
            google: {
              userId: 'google-user-id',
              details: {
                id: 'google-user-id',
                email: 'jane@example.com',
              },
            },
          },
          logtoConfig: {
            [userMfaDataKey]: {
              enabled: false,
            },
          },
          passwordEncrypted: 'hashed-password',
          passwordEncryptionMethod: UsersPasswordEncryptionMethod.Argon2i,
          isPasswordExpired: false,
        }),
        {
          roleNames: ['user'],
          isInteractive: true,
        }
      );

      expect(hasActiveUsers).toHaveBeenCalled();
      expect(updateDefaultSignInExperience).not.toHaveBeenCalled();
      expect(provisionOrganizations).toHaveBeenCalledWith({
        userId: 'uid',
        organizationIds: ['jit-organization-id'],
        organizationRoles: [
          {
            organizationId: 'jit-organization-id',
            organizationRoleIds: ['jit-organization-role-id'],
          },
        ],
      });
      expect(provisionOrganizationsByEmailDomain).toHaveBeenCalledWith('uid', 'jane@example.com', [
        'jit-organization-id',
      ]);
      expect(upsertSocialTokenSetSecret).toHaveBeenCalledWith('uid', {
        encryptedTokenSet,
        socialConnectorRelationPayload: {
          connectorId: 'google',
          target: 'google',
          identityId: 'google-user-id',
        },
      });
      expect(upsertEnterpriseSsoTokenSetSecret).toHaveBeenCalledWith(
        'uid',
        {
          encryptedTokenSet,
          enterpriseSsoConnectorRelationPayload: {
            ssoConnectorId: 'sso-connector-id',
            issuer: 'https://sso.example.com',
            identityId: 'sso-user-id',
          },
        },
        ctx
      );
      expect(ctx.appendDataHookContext).toHaveBeenCalledWith('User.Created', {
        user: expect.objectContaining({
          id: 'uid',
        }) as User,
      });
    });

    it('merges hook customData with internally generated onboarding customData', async () => {
      // eslint-disable-next-line @silverhand/fp/no-mutation
      (EnvSet.values as { isCloud: boolean }).isCloud = true;

      const { provisionLibrary, insertUser, findEntities } = createProvisionLibrary({
        invitations: [{ status: OrganizationInvitationStatus.Pending }],
      });

      await provisionLibrary.createUser(
        {
          primaryEmail: 'jane@example.com',
          customData: {
            plan: 'pro',
            upstreamId: 'user-1',
          },
        },
        {
          checkIdentifierCollision: true,
          mergeCustomData: true,
        }
      );

      expect(findEntities).toHaveBeenCalledWith({
        invitee: 'jane@example.com',
      });
      expect(insertUser).toHaveBeenCalledWith(
        expect.objectContaining({
          customData: {
            plan: 'pro',
            upstreamId: 'user-1',
            [userOnboardingDataKey]: {
              isOnboardingDone: true,
            },
          },
          logtoConfig: {
            [userMfaDataKey]: {
              enabled: false,
            },
          },
        }),
        expect.anything()
      );
    });

    it('preserves internally generated onboarding customData when hook customData conflicts', async () => {
      // eslint-disable-next-line @silverhand/fp/no-mutation
      (EnvSet.values as { isCloud: boolean }).isCloud = true;

      const { provisionLibrary, insertUser } = createProvisionLibrary({
        invitations: [{ status: OrganizationInvitationStatus.Pending }],
      });

      await provisionLibrary.createUser(
        {
          primaryEmail: 'jane@example.com',
          customData: {
            [userOnboardingDataKey]: {
              isOnboardingDone: false,
            },
          },
        },
        {
          mergeCustomData: true,
        }
      );

      expect(insertUser).toHaveBeenCalledWith(
        expect.objectContaining({
          customData: {
            [userOnboardingDataKey]: {
              isOnboardingDone: true,
            },
          },
        }),
        expect.anything()
      );
    });

    it('checks enterprise SSO identity collision before inserting the user', async () => {
      const {
        provisionLibrary,
        checkIdentifierCollision,
        findUserSsoIdentityBySsoIdentityId,
        insertUser,
      } = createProvisionLibrary();

      await provisionLibrary.createUser(
        {
          enterpriseSsoIdentity: {
            ssoConnectorId: 'sso-connector-id',
            issuer: 'https://sso.example.com',
            identityId: 'sso-user-id',
            detail: {},
          },
        },
        {
          checkIdentifierCollision: true,
        }
      );

      expect(checkIdentifierCollision).toHaveBeenCalled();
      expect(findUserSsoIdentityBySsoIdentityId).toHaveBeenCalledWith(
        'https://sso.example.com',
        'sso-user-id'
      );
      expect(Number(findUserSsoIdentityBySsoIdentityId.mock.invocationCallOrder[0])).toBeLessThan(
        Number(insertUser.mock.invocationCallOrder[0])
      );
    });

    it('propagates enterprise SSO identity collision errors without inserting the user', async () => {
      const { provisionLibrary, findUserSsoIdentityBySsoIdentityId, insertUser } =
        createProvisionLibrary();

      findUserSsoIdentityBySsoIdentityId.mockResolvedValueOnce({
        id: 'existing-sso-identity-id',
      });

      await expect(
        provisionLibrary.createUser(
          {
            enterpriseSsoIdentity: {
              ssoConnectorId: 'sso-connector-id',
              issuer: 'https://sso.example.com',
              identityId: 'sso-user-id',
              detail: {},
            },
          },
          {
            checkIdentifierCollision: true,
          }
        )
      ).rejects.toMatchObject({
        code: 'user.identity_already_in_use',
        status: 422,
      });

      expect(insertUser).not.toHaveBeenCalled();
    });

    it('propagates identifier collision errors without inserting the user', async () => {
      const error = new RequestError({ code: 'user.email_already_in_use', status: 422 });
      const { provisionLibrary, checkIdentifierCollision, insertUser } = createProvisionLibrary();

      checkIdentifierCollision.mockRejectedValueOnce(error);

      await expect(
        provisionLibrary.createUser(
          {
            primaryEmail: 'jane@example.com',
          },
          {
            checkIdentifierCollision: true,
            mergeCustomData: true,
          }
        )
      ).rejects.toBe(error);

      expect(insertUser).not.toHaveBeenCalled();
    });

    it('inserts migrated MFA factors and enables MFA', async () => {
      const { provisionLibrary, insertUser } = createProvisionLibrary();

      await provisionLibrary.createUser(
        {
          primaryEmail: 'jane@example.com',
        },
        {
          mfaVerifications: [mfaVerifications.totp, mfaVerifications.backupCode],
        }
      );

      expect(insertUser).toHaveBeenCalledWith(
        expect.objectContaining({
          mfaVerifications: [mfaVerifications.totp, mfaVerifications.backupCode],
          logtoConfig: {
            [userMfaDataKey]: {
              enabled: true,
            },
          },
        }),
        expect.anything()
      );
    });

    it('rejects backup codes as the only migrated MFA factor', async () => {
      const { provisionLibrary, insertUser } = createProvisionLibrary();

      await expect(
        provisionLibrary.createUser(
          {
            primaryEmail: 'jane@example.com',
          },
          {
            mfaVerifications: [mfaVerifications.backupCode],
          }
        )
      ).rejects.toMatchObject({
        code: 'session.mfa.backup_code_can_not_be_alone',
        status: 422,
      });

      expect(insertUser).not.toHaveBeenCalled();
    });

    it('rejects backup codes paired only with an email verification code MFA record', async () => {
      const { provisionLibrary, insertUser } = createProvisionLibrary();

      await expect(
        provisionLibrary.createUser(
          {
            primaryEmail: 'jane@example.com',
          },
          {
            mfaVerifications: [
              {
                id: 'email-id',
                type: MfaFactor.EmailVerificationCode,
                createdAt: '2025-01-01T00:00:00.000Z',
              },
              mfaVerifications.backupCode,
            ],
          }
        )
      ).rejects.toMatchObject({
        code: 'session.mfa.backup_code_can_not_be_alone',
        status: 422,
      });

      expect(insertUser).not.toHaveBeenCalled();
    });

    it('rejects more than one TOTP factor in the migrated factors', async () => {
      const { provisionLibrary, insertUser } = createProvisionLibrary();

      await expect(
        provisionLibrary.createUser(
          {
            primaryEmail: 'jane@example.com',
          },
          {
            mfaVerifications: [
              mfaVerifications.totp,
              { ...mfaVerifications.totp, id: 'another-totp-id' },
            ],
          }
        )
      ).rejects.toMatchObject({
        code: 'user.totp_already_in_use',
        status: 422,
      });

      expect(insertUser).not.toHaveBeenCalled();
    });

    it('rejects more than one backup code factor in the migrated factors', async () => {
      const { provisionLibrary, insertUser } = createProvisionLibrary();

      await expect(
        provisionLibrary.createUser(
          {
            primaryEmail: 'jane@example.com',
          },
          {
            mfaVerifications: [
              mfaVerifications.totp,
              mfaVerifications.backupCode,
              { ...mfaVerifications.backupCode, id: 'another-backup-code-id' },
            ],
          }
        )
      ).rejects.toMatchObject({
        code: 'user.backup_code_already_in_use',
        status: 422,
      });

      expect(insertUser).not.toHaveBeenCalled();
    });

    it('rejects duplicate WebAuthn credentials in the migrated factors', async () => {
      const { provisionLibrary, insertUser } = createProvisionLibrary();

      await expect(
        provisionLibrary.createUser(
          {
            primaryEmail: 'jane@example.com',
          },
          {
            mfaVerifications: [
              mfaVerifications.webAuthn,
              { ...mfaVerifications.webAuthn, id: 'another-webauthn-id' },
            ],
          }
        )
      ).rejects.toMatchObject({
        code: 'session.mfa.bind_mfa_existed',
        status: 422,
      });

      expect(insertUser).not.toHaveBeenCalled();
    });
  });

  describe('updateUser', () => {
    it('checks identifiers, merges customData, updates the user, and appends data hook context', async () => {
      const existingCustomData = {
        source: 'registration',
        plan: 'free',
      };
      const customData = {
        plan: 'pro',
        upstreamId: 'user-1',
      };
      const profile = { givenName: 'Jane' };
      const { provisionLibrary, ctx, findUserById, updateUserById, checkIdentifierCollision } =
        createProvisionLibrary({
          user: {
            ...mockUser,
            id: 'user-id',
            customData: existingCustomData,
          },
        });

      const updatedUser = await provisionLibrary.updateUser(
        'user-id',
        {
          name: 'Jane Doe',
          username: 'jane',
          primaryEmail: 'jane@example.com',
          primaryPhone: '+1234567890',
          profile,
          customData,
          passwordEncrypted: 'hashed-password',
          passwordEncryptionMethod: UsersPasswordEncryptionMethod.Argon2i,
        },
        {
          mergeCustomData: true,
        }
      );

      expect(checkIdentifierCollision).toHaveBeenCalledWith(
        {
          username: 'jane',
          primaryEmail: 'jane@example.com',
          primaryPhone: '+1234567890',
        },
        'user-id'
      );
      expect(findUserById).toHaveBeenCalledWith('user-id');
      expect(Number(checkIdentifierCollision.mock.invocationCallOrder[0])).toBeLessThan(
        Number(updateUserById.mock.invocationCallOrder[0])
      );

      expect(updateUserById).toHaveBeenCalledWith(
        'user-id',
        expect.objectContaining({
          name: 'Jane Doe',
          username: 'jane',
          primaryEmail: 'jane@example.com',
          primaryPhone: '+1234567890',
          profile,
          customData: {
            source: 'registration',
            plan: 'pro',
            upstreamId: 'user-1',
          },
          passwordEncrypted: 'hashed-password',
          passwordEncryptionMethod: UsersPasswordEncryptionMethod.Argon2i,
          isPasswordExpired: false,
        }),
        'replace'
      );
      expect(updateUserById.mock.calls[0]?.[1]).toHaveProperty(
        'passwordUpdatedAt',
        expect.any(Number)
      );
      expect(updateUserById.mock.calls[0]?.[1]).not.toHaveProperty('id');
      expect(updateUserById.mock.calls[0]?.[1]).not.toHaveProperty('logtoConfig');
      expect(ctx.appendDataHookContext).toHaveBeenCalledWith('User.Data.Updated', {
        user: updatedUser,
      });

      findUserById.mockClear();
      updateUserById.mockClear();
      await provisionLibrary.updateUser('user-id', { name: 'Jane Doe' });

      expect(findUserById).not.toHaveBeenCalled();
      expect(updateUserById).toHaveBeenCalledWith('user-id', { name: 'Jane Doe' }, 'merge');
    });

    it('writes only while the user has no password', async () => {
      const { provisionLibrary, ctx, updateUserById, updateUserByIdIfNoPassword } =
        createProvisionLibrary({
          user: { ...mockUser, id: 'user-id' },
        });
      const passwordPayload = {
        passwordEncrypted: 'hashed-password',
        passwordEncryptionMethod: UsersPasswordEncryptionMethod.Argon2i,
      };

      const updatedUser = await provisionLibrary.updateUser(
        'user-id',
        { name: 'Jane Doe', ...passwordPayload },
        { onlyIfNoPassword: true }
      );

      expect(updateUserById).not.toHaveBeenCalled();
      expect(updateUserByIdIfNoPassword).toHaveBeenCalledWith(
        'user-id',
        expect.objectContaining({ name: 'Jane Doe', ...passwordPayload }),
        'merge'
      );
      expect(updatedUser).toEqual(expect.objectContaining({ id: 'user-id', name: 'Jane Doe' }));
      expect(ctx.appendDataHookContext).toHaveBeenCalledWith('User.Data.Updated', {
        user: updatedUser,
      });
    });

    it('skips the update and hook when the no-password condition misses', async () => {
      const { provisionLibrary, ctx, updateUserById, updateUserByIdIfNoPassword } =
        createProvisionLibrary({
          user: { ...mockUser, id: 'user-id' },
        });
      updateUserByIdIfNoPassword.mockResolvedValueOnce(null);

      await expect(
        provisionLibrary.updateUser(
          'user-id',
          {
            name: 'Jane Doe',
            passwordEncrypted: 'hashed-password',
            passwordEncryptionMethod: UsersPasswordEncryptionMethod.Argon2i,
          },
          { onlyIfNoPassword: true }
        )
      ).resolves.toBeNull();

      expect(updateUserById).not.toHaveBeenCalled();
      expect(updateUserByIdIfNoPassword).toHaveBeenCalledWith(
        'user-id',
        expect.objectContaining({ name: 'Jane Doe' }),
        'merge'
      );
      expect(ctx.appendDataHookContext).not.toHaveBeenCalled();
    });

    it('replaces customData without reading the existing user when mergeCustomData is false', async () => {
      const customData = {
        plan: 'pro',
        upstreamId: 'user-1',
      };
      const { provisionLibrary, findUserById, updateUserById } = createProvisionLibrary({
        user: {
          ...mockUser,
          id: 'user-id',
          customData: {
            source: 'registration',
            plan: 'free',
          },
        },
      });

      await provisionLibrary.updateUser('user-id', { customData });

      expect(findUserById).not.toHaveBeenCalled();
      expect(updateUserById).toHaveBeenCalledWith(
        'user-id',
        expect.objectContaining({
          customData,
        }),
        'replace'
      );
    });

    it('ignores empty customData when mergeCustomData is false', async () => {
      const { provisionLibrary, ctx, findUserById, updateUserById } = createProvisionLibrary({
        user: {
          ...mockUser,
          id: 'user-id',
          customData: {
            plan: 'free',
          },
        },
      });

      await provisionLibrary.updateUser('user-id', { customData: {} });

      expect(updateUserById).not.toHaveBeenCalled();
      expect(findUserById).toHaveBeenCalledWith('user-id');
      expect(ctx.appendDataHookContext).not.toHaveBeenCalled();
    });

    it('ignores empty profile when updating customData in replace mode', async () => {
      const customData = {
        plan: 'pro',
      };
      const { provisionLibrary, updateUserById } = createProvisionLibrary({
        user: {
          ...mockUser,
          id: 'user-id',
          profile: {
            givenName: 'Jane',
            familyName: 'Doe',
          },
          customData: {
            plan: 'free',
          },
        },
      });

      await provisionLibrary.updateUser('user-id', { profile: {}, customData });

      expect(updateUserById).toHaveBeenCalledWith(
        'user-id',
        expect.objectContaining({
          customData,
        }),
        'replace'
      );
      expect(updateUserById.mock.calls[0]?.[1]).not.toHaveProperty('profile');
    });

    it('returns the existing user without updating when the profile is empty', async () => {
      const { provisionLibrary, ctx, findUserById, updateUserById, checkIdentifierCollision } =
        createProvisionLibrary({
          user: {
            ...mockUser,
            id: 'user-id',
          },
        });

      const user = await provisionLibrary.updateUser('user-id', {});

      expect(checkIdentifierCollision).toHaveBeenCalledWith({}, 'user-id');
      expect(findUserById).toHaveBeenCalledWith('user-id');
      expect(updateUserById).not.toHaveBeenCalled();
      expect(ctx.appendDataHookContext).not.toHaveBeenCalled();
      expect(user).toEqual(expect.objectContaining({ id: 'user-id' }));
    });

    it('propagates identifier collision errors without updating the user', async () => {
      const error = new RequestError({ code: 'user.email_already_in_use', status: 422 });
      const { provisionLibrary, ctx, findUserById, checkIdentifierCollision, updateUserById } =
        createProvisionLibrary();

      checkIdentifierCollision.mockRejectedValueOnce(error);

      await expect(
        provisionLibrary.updateUser('user-id', { primaryEmail: 'jane@example.com' })
      ).rejects.toBe(error);

      expect(findUserById).not.toHaveBeenCalled();
      expect(updateUserById).not.toHaveBeenCalled();
      expect(ctx.appendDataHookContext).not.toHaveBeenCalled();
    });

    it('appends migrated MFA factors, enables MFA, and keeps skipMfaOnSignIn', async () => {
      const existingWebAuthn = {
        ...mfaVerifications.webAuthn,
        id: 'existing-webauthn-id',
        credentialId: 'existing-credential-id',
      };
      const { provisionLibrary, updateUserById } = createProvisionLibrary({
        user: {
          ...mockUser,
          id: 'user-id',
          mfaVerifications: [existingWebAuthn],
          logtoConfig: {
            [userMfaDataKey]: {
              skipMfaOnSignIn: true,
            },
            passkey_sign_in: {
              skipped: true,
            },
          },
        },
      });

      await provisionLibrary.updateUser(
        'user-id',
        {},
        {
          mfaVerifications: [mfaVerifications.totp],
        }
      );

      expect(updateUserById).toHaveBeenCalledWith(
        'user-id',
        expect.objectContaining({
          mfaVerifications: [existingWebAuthn, mfaVerifications.totp],
          logtoConfig: {
            [userMfaDataKey]: {
              skipMfaOnSignIn: true,
              enabled: true,
            },
            passkey_sign_in: {
              skipped: true,
            },
          },
        }),
        'merge'
      );
    });

    it('rejects a migrated TOTP when the user already has one', async () => {
      const { provisionLibrary, updateUserById } = createProvisionLibrary({
        user: {
          ...mockUser,
          id: 'user-id',
          mfaVerifications: [mfaVerifications.totp],
        },
      });

      await expect(
        provisionLibrary.updateUser(
          'user-id',
          {},
          {
            mfaVerifications: [
              { ...mfaVerifications.totp, id: 'new-totp-id', key: 'GEZDGNBVGY3TQOJQ' },
            ],
          }
        )
      ).rejects.toMatchObject({
        code: 'user.totp_already_in_use',
        status: 422,
      });

      expect(updateUserById).not.toHaveBeenCalled();
    });

    it('rejects a migrated backup code factor while the existing one has unused codes', async () => {
      const { provisionLibrary, updateUserById } = createProvisionLibrary({
        user: {
          ...mockUser,
          id: 'user-id',
          mfaVerifications: [mfaVerifications.totp, mfaVerifications.backupCode],
        },
      });

      await expect(
        provisionLibrary.updateUser(
          'user-id',
          {},
          {
            mfaVerifications: [
              {
                ...mfaVerifications.backupCode,
                id: 'new-backup-code-id',
                codes: [{ code: '1a2b3c4d5e' }],
              },
            ],
          }
        )
      ).rejects.toMatchObject({
        code: 'user.backup_code_already_in_use',
        status: 422,
      });

      expect(updateUserById).not.toHaveBeenCalled();
    });

    it('replaces an exhausted backup code factor with a new set', async () => {
      const exhaustedBackupCodes = {
        ...mfaVerifications.backupCode,
        codes: mfaVerifications.backupCode.codes.map((code) => ({
          ...code,
          usedAt: '2024-01-01T00:00:00.000Z',
        })),
      };
      const newBackupCodes = {
        ...mfaVerifications.backupCode,
        id: 'new-backup-code-id',
        codes: [{ code: '1a2b3c4d5e' }],
      };
      const { provisionLibrary, updateUserById } = createProvisionLibrary({
        user: {
          ...mockUser,
          id: 'user-id',
          mfaVerifications: [mfaVerifications.totp, exhaustedBackupCodes],
        },
      });

      await provisionLibrary.updateUser(
        'user-id',
        {},
        {
          mfaVerifications: [newBackupCodes],
        }
      );

      expect(updateUserById).toHaveBeenCalledWith(
        'user-id',
        expect.objectContaining({
          mfaVerifications: [mfaVerifications.totp, newBackupCodes],
        }),
        'merge'
      );
    });

    it('rejects a migrated WebAuthn credential that is already registered', async () => {
      const { provisionLibrary, updateUserById } = createProvisionLibrary({
        user: {
          ...mockUser,
          id: 'user-id',
          mfaVerifications: [mfaVerifications.webAuthn],
        },
      });

      await expect(
        provisionLibrary.updateUser(
          'user-id',
          {},
          {
            mfaVerifications: [
              { ...mfaVerifications.webAuthn, id: 'new-webauthn-id', publicKey: 'CQgHBgUEAwIB' },
            ],
          }
        )
      ).rejects.toMatchObject({
        code: 'session.mfa.bind_mfa_existed',
        status: 422,
      });

      expect(updateUserById).not.toHaveBeenCalled();
    });

    it('skips migrated factors identical to existing ones', async () => {
      const { provisionLibrary, updateUserById } = createProvisionLibrary({
        user: {
          ...mockUser,
          id: 'user-id',
          mfaVerifications: [mfaVerifications.totp, mfaVerifications.webAuthn],
        },
      });

      await provisionLibrary.updateUser(
        'user-id',
        {},
        {
          mfaVerifications: [
            { ...mfaVerifications.totp, id: 'new-totp-id' },
            { ...mfaVerifications.webAuthn, id: 'new-webauthn-id' },
            mfaVerifications.backupCode,
          ],
        }
      );

      expect(updateUserById).toHaveBeenCalledWith(
        'user-id',
        expect.objectContaining({
          mfaVerifications: [
            mfaVerifications.totp,
            mfaVerifications.webAuthn,
            mfaVerifications.backupCode,
          ],
        }),
        'merge'
      );
    });

    it('skips migrated backup codes already in the user set without reviving used codes', async () => {
      const partlyUsedBackupCodes = {
        ...mfaVerifications.backupCode,
        codes: mfaVerifications.backupCode.codes.map((code, index) => ({
          ...code,
          ...(index === 0 && { usedAt: '2024-01-01T00:00:00.000Z' }),
        })),
      };
      const { provisionLibrary, updateUserById } = createProvisionLibrary({
        user: {
          ...mockUser,
          id: 'user-id',
          mfaVerifications: [mfaVerifications.totp, partlyUsedBackupCodes],
        },
      });

      await provisionLibrary.updateUser(
        'user-id',
        {},
        {
          mfaVerifications: [
            { ...mfaVerifications.totp, id: 'new-totp-id' },
            {
              ...mfaVerifications.backupCode,
              id: 'new-backup-code-id',
              codes: mfaVerifications.backupCode.codes.slice(0, 3),
            },
          ],
        }
      );

      expect(updateUserById).toHaveBeenCalledWith(
        'user-id',
        expect.objectContaining({
          mfaVerifications: [mfaVerifications.totp, partlyUsedBackupCodes],
        }),
        'merge'
      );
    });

    it('rejects a migrated WebAuthn credential that belongs to another user', async () => {
      const { provisionLibrary, findUserByWebAuthnCredential, updateUserById } =
        createProvisionLibrary({ user: { ...mockUser, id: 'user-id' } });

      findUserByWebAuthnCredential.mockResolvedValueOnce({ ...mockUser, id: 'another-user-id' });

      await expect(
        provisionLibrary.updateUser(
          'user-id',
          {},
          {
            mfaVerifications: [mfaVerifications.totp, mfaVerifications.webAuthn],
          }
        )
      ).rejects.toMatchObject({
        code: 'session.mfa.bind_mfa_existed',
        status: 422,
      });

      expect(findUserByWebAuthnCredential).toHaveBeenCalledWith(
        mfaVerifications.webAuthn.credentialId
      );
      expect(updateUserById).not.toHaveBeenCalled();
    });
  });
});
/* eslint-enable max-lines */

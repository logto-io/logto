/* eslint-disable max-lines -- Account MFA route scenarios are kept together. */
import { UserScope } from '@logto/core-kit';
import {
  AccountCenterControlValue,
  MfaFactor,
  MfaVerificationCodeEnrollment,
  type User,
} from '@logto/schemas';
import { createMockUtils, pickDefault } from '@logto/shared/esm';

import {
  mockSignInExperience,
  mockUser,
  mockUserTotpMfaVerification,
  mockUserWebAuthnMfaVerification,
} from '#src/__mocks__/index.js';
import koaErrorHandler from '#src/middleware/koa-error-handler.js';
import koaI18next from '#src/middleware/koa-i18next.js';
import type Queries from '#src/tenants/Queries.js';
import { MockTenant, type Partial2 } from '#src/test-utils/tenant.js';
import { createRequester } from '#src/utils/test-utils.js';

const { jest } = import.meta;
const { mockEsmWithActual } = createMockUtils(jest);

const mockValidateTotpSecret = jest.fn();
const mockValidateTotpToken = jest.fn();
const { id, createdAt, ...mockWebAuthnBindMfa } = mockUserWebAuthnMfaVerification;

const mockBuildVerificationRecordByIdAndType = jest.fn(async () => ({
  isVerified: true,
  toBindMfa: () => mockWebAuthnBindMfa,
}));

await mockEsmWithActual('#src/libraries/verification-helpers/totp-validation.js', () => ({
  validateTotpSecret: mockValidateTotpSecret,
  validateTotpToken: mockValidateTotpToken,
}));

await mockEsmWithActual('#src/libraries/verification.js', () => ({
  buildVerificationRecordByIdAndType: mockBuildVerificationRecordByIdAndType,
}));

const mockedQueries = {
  users: {
    findUserById: jest.fn(async () => mockUser),
    updateUserById: jest.fn(async (_userId: string, data: Partial<User>) => ({
      ...mockUser,
      ...data,
    })),
  },
  signInExperiences: {
    findDefaultSignInExperience: jest.fn(async () => ({
      ...mockSignInExperience,
      mfa: {
        ...mockSignInExperience.mfa,
        factors: [MfaFactor.TOTP],
      },
    })),
  },
} satisfies Partial2<Queries>;

const { findUserById, updateUserById } = mockedQueries.users;
const { findDefaultSignInExperience } = mockedQueries.signInExperiences;

const accountMfaRoutes = await pickDefault(import('./mfa-verifications.js'));

const getLastUpdatePayload = () => updateUserById.mock.calls.at(-1)?.[1];

const expectUpdatedMfaEnabled = (enabled: boolean) => {
  const updatePayload = getLastUpdatePayload();
  expect(updatePayload?.logtoConfig).toMatchObject({ mfa: { enabled } });
};

describe('account mfa verification routes', () => {
  const tenantContext = new MockTenant(undefined, mockedQueries);
  const accountRequest = createRequester({
    middlewares: [koaI18next(), koaErrorHandler()],
    authedRoutes: [
      (router) => {
        router.use(async (ctx, next) => {
          ctx.auth = {
            ...ctx.auth,
            id: mockUser.id,
            identityVerified: true,
            scopes: new Set([UserScope.Identities]),
          };
          ctx.accountCenter = {
            enabled: true,
            fields: {
              mfa: AccountCenterControlValue.Edit,
            },
          };
          ctx.appendDataHookContext = jest.fn();

          return next();
        });
      },
      accountMfaRoutes as never,
    ],
    tenantContext,
  });

  beforeEach(() => {
    mockValidateTotpSecret.mockReturnValue(true);
    mockValidateTotpToken.mockReturnValue(true);
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  describe('PUT /api/my-account/mfa-verifications/totp', () => {
    it('should replace the existing totp verification', async () => {
      const existingTotpVerification = {
        ...mockUserTotpMfaVerification,
        createdAt: '2024-01-01T00:00:00.000Z',
        lastUsedAt: '2024-01-02T00:00:00.000Z',
      };

      findUserById.mockResolvedValueOnce({
        ...mockUser,
        mfaVerifications: [existingTotpVerification],
      });

      const response = await accountRequest.put('/my-account/mfa-verifications/totp').send({
        secret: 'new_totp_secret',
        code: '123456',
      });

      expect(response.status).toBe(204);
      expect(mockValidateTotpSecret).toHaveBeenCalledWith('new_totp_secret');
      expect(mockValidateTotpToken).toHaveBeenCalledWith('new_totp_secret', '123456');

      const updatedMfaVerifications = updateUserById.mock.calls[0]?.[1].mfaVerifications;
      const [replacedTotpVerification] = updatedMfaVerifications ?? [];

      expect(updateUserById).toHaveBeenCalledWith(
        mockUser.id,
        expect.objectContaining({
          mfaVerifications: [expect.any(Object)],
        })
      );
      expectUpdatedMfaEnabled(true);
      expect(replacedTotpVerification).toEqual(
        expect.objectContaining({
          type: MfaFactor.TOTP,
          key: 'new_totp_secret',
        })
      );
      expect(replacedTotpVerification?.id).not.toBe(existingTotpVerification.id);
      expect(replacedTotpVerification?.createdAt).not.toBe(existingTotpVerification.createdAt);
      expect(replacedTotpVerification).not.toHaveProperty('lastUsedAt');
    });

    it('should create a new totp verification if the user has none', async () => {
      findUserById.mockResolvedValueOnce(mockUser);

      const response = await accountRequest.put('/my-account/mfa-verifications/totp').send({
        secret: 'new_totp_secret',
        code: '123456',
      });

      expect(response.status).toBe(204);
      expect(mockValidateTotpSecret).toHaveBeenCalledWith('new_totp_secret');
      expect(mockValidateTotpToken).toHaveBeenCalledWith('new_totp_secret', '123456');
      expect(updateUserById).toHaveBeenCalledWith(
        mockUser.id,
        expect.objectContaining({
          mfaVerifications: [
            expect.objectContaining({
              type: 'Totp',
              key: 'new_totp_secret',
            }),
          ],
        })
      );
      expectUpdatedMfaEnabled(true);
    });

    it('should return 400 for an invalid totp secret', async () => {
      mockValidateTotpSecret.mockReturnValueOnce(false);

      const response = await accountRequest.put('/my-account/mfa-verifications/totp').send({
        secret: 'invalid_secret',
        code: '123456',
      });

      expect(response.status).toBe(400);
      expect(mockValidateTotpSecret).toHaveBeenCalledWith('invalid_secret');
      expect(updateUserById).not.toHaveBeenCalled();
    });

    it('should return 400 for an invalid totp code', async () => {
      mockValidateTotpToken.mockReturnValueOnce(false);

      const response = await accountRequest.put('/my-account/mfa-verifications/totp').send({
        secret: 'new_totp_secret',
        code: 'bad-code',
      });

      expect(response.status).toBe(400);
      expect(mockValidateTotpToken).toHaveBeenCalledWith('new_totp_secret', 'bad-code');
      expect(updateUserById).not.toHaveBeenCalled();
    });
  });

  describe('POST /api/my-account/mfa-verifications backup codes', () => {
    it('replaces an exhausted backup code record when generating new codes', async () => {
      const exhaustedBackupCode = {
        id: 'exhausted-backup-code',
        createdAt: '2024-01-01T00:00:00.000Z',
        type: MfaFactor.BackupCode as const,
        codes: [{ code: '0123456789', usedAt: '2024-01-02T00:00:00.000Z' }],
      };

      findUserById.mockResolvedValueOnce({
        ...mockUser,
        mfaVerifications: [mockUserTotpMfaVerification, exhaustedBackupCode],
      });
      findDefaultSignInExperience.mockResolvedValueOnce({
        ...mockSignInExperience,
        mfa: { ...mockSignInExperience.mfa, factors: [MfaFactor.BackupCode] },
      });

      const codes = Array.from({ length: 10 }, (_, index) => index.toString(16).padStart(10, '0'));
      const response = await accountRequest.post('/my-account/mfa-verifications').send({
        type: MfaFactor.BackupCode,
        codes,
      });

      expect(response.status).toBe(204);

      const updatedMfaVerifications = getLastUpdatePayload()?.mfaVerifications ?? [];
      expect(updatedMfaVerifications).toHaveLength(2);
      expect(updatedMfaVerifications.some(({ id }) => id === exhaustedBackupCode.id)).toBe(false);
      expect(updatedMfaVerifications).toEqual(
        expect.arrayContaining([
          expect.objectContaining({ type: MfaFactor.TOTP }),
          expect.objectContaining({
            type: MfaFactor.BackupCode,
            codes: codes.map((code) => expect.objectContaining({ code })),
          }),
        ])
      );
      expectUpdatedMfaEnabled(true);
    });

    it('rejects adding backup codes when user only has an email verification code MFA record', async () => {
      findUserById.mockResolvedValueOnce({
        ...mockUser,
        mfaVerifications: [
          {
            id: 'email-mfa',
            createdAt: '2024-01-01T00:00:00.000Z',
            type: MfaFactor.EmailVerificationCode,
          },
        ],
      });
      findDefaultSignInExperience.mockResolvedValueOnce({
        ...mockSignInExperience,
        mfa: { ...mockSignInExperience.mfa, factors: [MfaFactor.BackupCode] },
      });

      const codes = Array.from({ length: 10 }, (_, index) => index.toString(16).padStart(10, '0'));
      const response = await accountRequest.post('/my-account/mfa-verifications').send({
        type: MfaFactor.BackupCode,
        codes,
      });

      expect(response.status).toBe(422);
      expect(response.body).toMatchObject({ code: 'session.mfa.backup_code_can_not_be_alone' });
      expect(updateUserById).not.toHaveBeenCalled();
    });
  });

  describe('POST /api/my-account/mfa-verifications email and phone verification codes', () => {
    const mockCodeFactorsEnabled = () => {
      findDefaultSignInExperience.mockResolvedValueOnce({
        ...mockSignInExperience,
        mfa: {
          ...mockSignInExperience.mfa,
          factors: [MfaFactor.EmailVerificationCode, MfaFactor.PhoneVerificationCode],
        },
      });
    };

    it.each([MfaFactor.EmailVerificationCode, MfaFactor.PhoneVerificationCode])(
      'enrolls %s for the primary identifier',
      async (type) => {
        findUserById.mockResolvedValueOnce({
          ...mockUser,
          mfaVerifications: [mockUserTotpMfaVerification],
        });
        mockCodeFactorsEnabled();

        const response = await accountRequest.post('/my-account/mfa-verifications').send({ type });

        expect(response.status).toBe(204);
        expect(getLastUpdatePayload()?.mfaVerifications).toMatchObject([
          mockUserTotpMfaVerification,
          { type },
        ]);
        expectUpdatedMfaEnabled(true);
      }
    );

    it('rejects enrolling a factor the user already has', async () => {
      findUserById.mockResolvedValueOnce({
        ...mockUser,
        mfaVerifications: [
          {
            id: 'email-mfa',
            createdAt: new Date().toISOString(),
            type: MfaFactor.EmailVerificationCode,
          },
        ],
      });
      mockCodeFactorsEnabled();

      const response = await accountRequest
        .post('/my-account/mfa-verifications')
        .send({ type: MfaFactor.EmailVerificationCode });

      expect(response.status).toBe(422);
      expect(response.body).toMatchObject({ code: 'user.email_mfa_already_in_use' });
      expect(updateUserById).not.toHaveBeenCalled();
    });

    it.each([
      [
        MfaFactor.EmailVerificationCode,
        { primaryEmail: null },
        'user.email_mfa_requires_primary_email',
      ],
      [
        MfaFactor.PhoneVerificationCode,
        { primaryPhone: null },
        'user.phone_mfa_requires_primary_phone',
      ],
    ] as const)(
      'rejects enrolling %s without the primary identifier',
      async (type, profile, code) => {
        // The other identifier stays, so a check of the wrong one would pass.
        findUserById.mockResolvedValueOnce({ ...mockUser, ...profile });
        mockCodeFactorsEnabled();

        const response = await accountRequest.post('/my-account/mfa-verifications').send({ type });

        expect(response.status).toBe(422);
        expect(response.body).toMatchObject({ code });
        expect(updateUserById).not.toHaveBeenCalled();
      }
    );

    it('rejects enrolling a factor the sign-in experience does not enable', async () => {
      findDefaultSignInExperience.mockResolvedValueOnce({
        ...mockSignInExperience,
        mfa: { ...mockSignInExperience.mfa, factors: [MfaFactor.PhoneVerificationCode] },
      });

      const response = await accountRequest
        .post('/my-account/mfa-verifications')
        .send({ type: MfaFactor.EmailVerificationCode });

      expect(response.status).toBe(400);
      expect(response.body).toMatchObject({ code: 'session.mfa.mfa_factor_not_enabled' });
      expect(updateUserById).not.toHaveBeenCalled();
    });

    it('enrolls in explicit enrollment mode', async () => {
      findDefaultSignInExperience.mockResolvedValueOnce({
        ...mockSignInExperience,
        mfa: {
          ...mockSignInExperience.mfa,
          factors: [MfaFactor.EmailVerificationCode],
          verificationCodeEnrollment: MfaVerificationCodeEnrollment.Explicit,
        },
      });

      const response = await accountRequest
        .post('/my-account/mfa-verifications')
        .send({ type: MfaFactor.EmailVerificationCode });

      expect(response.status).toBe(204);
      expect(getLastUpdatePayload()?.mfaVerifications).toMatchObject([
        { type: MfaFactor.EmailVerificationCode },
      ]);
      expectUpdatedMfaEnabled(true);
    });
  });

  describe('GET /api/my-account/mfa-verifications', () => {
    it('should not expose the stored WebAuthn credential', async () => {
      findUserById.mockResolvedValueOnce({
        ...mockUser,
        mfaVerifications: [
          {
            ...mockUserWebAuthnMfaVerification,
            rpId: 'auth.example.com',
            transports: ['internal'],
            counter: 7,
          },
        ],
      });

      const response = await accountRequest.get('/my-account/mfa-verifications');

      expect(response.status).toBe(200);
      expect(response.body).toEqual([
        {
          id: mockUserWebAuthnMfaVerification.id,
          type: MfaFactor.WebAuthn,
          createdAt: mockUserWebAuthnMfaVerification.createdAt,
          agent: 'agent',
        },
      ]);
    });

    const createGetRequester = (fields: {
      mfa?: AccountCenterControlValue;
      passkey?: AccountCenterControlValue;
    }) =>
      createRequester({
        middlewares: [koaI18next(), koaErrorHandler()],
        authedRoutes: [
          (router) => {
            router.use(async (ctx, next) => {
              ctx.auth = {
                ...ctx.auth,
                id: mockUser.id,
                identityVerified: true,
                scopes: new Set([UserScope.Identities]),
              };
              ctx.accountCenter = {
                enabled: true,
                fields,
              };
              return next();
            });
          },
          accountMfaRoutes as never,
        ],
        tenantContext,
      });

    it.each([AccountCenterControlValue.Edit, AccountCenterControlValue.ReadOnly])(
      'should return only WebAuthn verifications when fields.mfa is Off and fields.passkey is %s',
      async (passkeyControl) => {
        findUserById.mockResolvedValueOnce({
          ...mockUser,
          mfaVerifications: [mockUserTotpMfaVerification, mockUserWebAuthnMfaVerification],
        });

        const requester = createGetRequester({
          mfa: AccountCenterControlValue.Off,
          passkey: passkeyControl,
        });

        const response = await requester.get('/my-account/mfa-verifications');

        expect(response.status).toBe(200);
        expect(response.body).toEqual([
          {
            id: mockUserWebAuthnMfaVerification.id,
            type: MfaFactor.WebAuthn,
            createdAt: mockUserWebAuthnMfaVerification.createdAt,
            agent: 'agent',
          },
        ]);
      }
    );

    it('should return only non-WebAuthn verifications when fields.mfa is ReadOnly and fields.passkey is Off', async () => {
      findUserById.mockResolvedValueOnce({
        ...mockUser,
        mfaVerifications: [mockUserTotpMfaVerification, mockUserWebAuthnMfaVerification],
      });

      const requester = createGetRequester({
        mfa: AccountCenterControlValue.ReadOnly,
        passkey: AccountCenterControlValue.Off,
      });

      const response = await requester.get('/my-account/mfa-verifications');

      expect(response.status).toBe(200);
      expect(response.body).toEqual([
        {
          id: mockUserTotpMfaVerification.id,
          type: MfaFactor.TOTP,
          createdAt: mockUserTotpMfaVerification.createdAt,
        },
      ]);
    });

    it.each([
      { mfa: AccountCenterControlValue.Off, passkey: AccountCenterControlValue.Off },
      { mfa: AccountCenterControlValue.Off },
    ])('should reject with 400 when neither mfa nor passkey is readable (%j)', async (fields) => {
      const requester = createGetRequester(fields);

      const response = await requester.get('/my-account/mfa-verifications');

      expect(response.status).toBe(400);
      expect(response.body).toMatchObject({ code: 'account_center.field_not_enabled' });
    });
  });

  describe('GET /api/my-account/mfa-verifications/backup-codes', () => {
    it('returns the usable backup code record when an exhausted record also exists', async () => {
      const exhaustedBackupCode = {
        id: 'exhausted-backup-code',
        createdAt: '2024-01-01T00:00:00.000Z',
        type: MfaFactor.BackupCode as const,
        codes: [{ code: '0123456789', usedAt: '2024-01-02T00:00:00.000Z' }],
      };
      const usableBackupCode = {
        id: 'usable-backup-code',
        createdAt: '2024-02-01T00:00:00.000Z',
        type: MfaFactor.BackupCode as const,
        codes: [{ code: '0123456789' }, { code: '9876543210', usedAt: '2024-02-02T00:00:00.000Z' }],
      };

      findUserById.mockResolvedValueOnce({
        ...mockUser,
        mfaVerifications: [exhaustedBackupCode, usableBackupCode],
      });

      const response = await accountRequest.get('/my-account/mfa-verifications/backup-codes');

      expect(response.status).toBe(200);
      expect(response.body).toEqual({ codes: usableBackupCode.codes });
    });
  });

  describe('POST /api/my-account/mfa-verifications passkey permission and binding', () => {
    it('should allow WebAuthn binding when passkeySignIn.enabled is true (without MFA factor)', async () => {
      findDefaultSignInExperience.mockResolvedValueOnce({
        ...mockSignInExperience,
        mfa: { ...mockSignInExperience.mfa, factors: [] },
        passkeySignIn: { enabled: true, showPasskeyButton: true, allowAutofill: false },
      });

      const response = await accountRequest.post('/my-account/mfa-verifications').send({
        type: MfaFactor.WebAuthn,
        newIdentifierVerificationRecordId: 'fake_record_id',
      });

      expect(response.status).toBe(204);
      expect(findDefaultSignInExperience).toHaveBeenCalled();
      expect(getLastUpdatePayload()).not.toHaveProperty('logtoConfig');
    });

    it('should reject WebAuthn binding when both mfa.factors and passkeySignIn.enabled are off', async () => {
      findDefaultSignInExperience.mockResolvedValueOnce({
        ...mockSignInExperience,
        mfa: { ...mockSignInExperience.mfa, factors: [] },
        passkeySignIn: { enabled: false, showPasskeyButton: false, allowAutofill: false },
      });

      const response = await accountRequest.post('/my-account/mfa-verifications').send({
        type: MfaFactor.WebAuthn,
        newIdentifierVerificationRecordId: 'fake_record_id',
      });

      expect(response.status).toBe(400);
      expect(findDefaultSignInExperience).toHaveBeenCalled();
    });

    it('should use fields.passkey for WebAuthn permission', async () => {
      const passkeyRequest = createRequester({
        authedRoutes: [
          (router) => {
            router.use(async (ctx, next) => {
              ctx.auth = {
                ...ctx.auth,
                id: mockUser.id,
                identityVerified: true,
                scopes: new Set([UserScope.Identities]),
              };
              ctx.accountCenter = {
                enabled: true,
                fields: {
                  mfa: AccountCenterControlValue.Off,
                  passkey: AccountCenterControlValue.Edit,
                },
              };
              ctx.appendDataHookContext = jest.fn();
              return next();
            });
          },
          accountMfaRoutes as never,
        ],
        tenantContext,
      });

      findDefaultSignInExperience.mockResolvedValueOnce({
        ...mockSignInExperience,
        mfa: { ...mockSignInExperience.mfa, factors: [MfaFactor.WebAuthn] },
      });

      const response = await passkeyRequest.post('/my-account/mfa-verifications').send({
        type: MfaFactor.WebAuthn,
        newIdentifierVerificationRecordId: 'fake_record_id',
      });

      expect(response.status).toBe(204);
      expectUpdatedMfaEnabled(true);
      // Permission check passed, and WebAuthn is treated as MFA when enabled in MFA factors.
      expect(findDefaultSignInExperience).toHaveBeenCalled();
    });

    it('should fall back to fields.mfa for non-WebAuthn types', async () => {
      const response = await accountRequest.post('/my-account/mfa-verifications').send({
        type: MfaFactor.TOTP,
        secret: 'totp_secret',
      });

      // Uses fields.mfa which is Edit, so permission passes; TOTP is in factors
      expect(response.status).toBe(204);
      expectUpdatedMfaEnabled(true);
    });
  });

  describe('PATCH /api/my-account/mfa-verifications/:id/name passkey permission', () => {
    it('should use fields.passkey for permission', async () => {
      const passkeyRequest = createRequester({
        authedRoutes: [
          (router) => {
            router.use(async (ctx, next) => {
              ctx.auth = {
                ...ctx.auth,
                id: mockUser.id,
                identityVerified: true,
                scopes: new Set([UserScope.Identities]),
              };
              ctx.accountCenter = {
                enabled: true,
                fields: {
                  mfa: AccountCenterControlValue.Off,
                  passkey: AccountCenterControlValue.Edit,
                },
              };
              ctx.appendDataHookContext = jest.fn();
              return next();
            });
          },
          accountMfaRoutes as never,
        ],
        tenantContext,
      });

      findUserById.mockResolvedValueOnce({
        ...mockUser,
        mfaVerifications: [mockUserWebAuthnMfaVerification],
      });

      const response = await passkeyRequest
        .patch(`/my-account/mfa-verifications/${mockUserWebAuthnMfaVerification.id}/name`)
        .send({ name: 'new-name' });

      expect(response.status).toBe(200);
    });

    it('should reject when passkey field is not editable', async () => {
      const passkeyRequest = createRequester({
        authedRoutes: [
          (router) => {
            router.use(async (ctx, next) => {
              ctx.auth = {
                ...ctx.auth,
                id: mockUser.id,
                identityVerified: true,
                scopes: new Set([UserScope.Identities]),
              };
              ctx.accountCenter = {
                enabled: true,
                fields: {
                  mfa: AccountCenterControlValue.Edit,
                  passkey: AccountCenterControlValue.ReadOnly,
                },
              };
              ctx.appendDataHookContext = jest.fn();
              return next();
            });
          },
          accountMfaRoutes as never,
        ],
        tenantContext,
      });

      const response = await passkeyRequest
        .patch(`/my-account/mfa-verifications/${mockUserWebAuthnMfaVerification.id}/name`)
        .send({ name: 'new-name' });

      expect(response.status).toBe(400);
    });
  });

  describe('DELETE /api/my-account/mfa-verifications/:id passkey permission', () => {
    it('should use fields.passkey for WebAuthn verification deletion', async () => {
      const passkeyRequest = createRequester({
        authedRoutes: [
          (router) => {
            router.use(async (ctx, next) => {
              ctx.auth = {
                ...ctx.auth,
                id: mockUser.id,
                identityVerified: true,
                scopes: new Set([UserScope.Identities]),
              };
              ctx.accountCenter = {
                enabled: true,
                fields: {
                  mfa: AccountCenterControlValue.Off,
                  passkey: AccountCenterControlValue.Edit,
                },
              };
              ctx.appendDataHookContext = jest.fn();
              return next();
            });
          },
          accountMfaRoutes as never,
        ],
        tenantContext,
      });

      findUserById.mockResolvedValueOnce({
        ...mockUser,
        mfaVerifications: [mockUserWebAuthnMfaVerification],
      });

      const response = await passkeyRequest.delete(
        `/my-account/mfa-verifications/${mockUserWebAuthnMfaVerification.id}`
      );

      expect(response.status).toBe(204);
    });

    it('should use fields.mfa for non-WebAuthn verification deletion', async () => {
      findUserById.mockResolvedValueOnce({
        ...mockUser,
        mfaVerifications: [mockUserTotpMfaVerification],
      });

      const response = await accountRequest.delete(
        `/my-account/mfa-verifications/${mockUserTotpMfaVerification.id}`
      );

      // Fields.mfa = Edit, so should pass
      expect(response.status).toBe(204);
      expect(updateUserById).toHaveBeenCalledWith(
        mockUser.id,
        expect.objectContaining({
          mfaVerifications: [],
        })
      );
      expect(getLastUpdatePayload()).not.toHaveProperty('logtoConfig');
    });

    it('should reject WebAuthn deletion when passkey field is not editable', async () => {
      const passkeyRequest = createRequester({
        authedRoutes: [
          (router) => {
            router.use(async (ctx, next) => {
              ctx.auth = {
                ...ctx.auth,
                id: mockUser.id,
                identityVerified: true,
                scopes: new Set([UserScope.Identities]),
              };
              ctx.accountCenter = {
                enabled: true,
                fields: {
                  mfa: AccountCenterControlValue.Edit,
                  passkey: AccountCenterControlValue.ReadOnly,
                },
              };
              ctx.appendDataHookContext = jest.fn();
              return next();
            });
          },
          accountMfaRoutes as never,
        ],
        tenantContext,
      });

      findUserById.mockResolvedValueOnce({
        ...mockUser,
        mfaVerifications: [mockUserWebAuthnMfaVerification],
      });

      const response = await passkeyRequest.delete(
        `/my-account/mfa-verifications/${mockUserWebAuthnMfaVerification.id}`
      );

      expect(response.status).toBe(400);
    });
  });
});
/* eslint-enable max-lines */

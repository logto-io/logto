/* eslint-disable max-lines -- Legacy interaction MFA verification scenarios share the same suite. */
import crypto from 'node:crypto';

import { PasswordPolicyChecker } from '@logto/core-kit';
import {
  InteractionEvent,
  MfaFactor,
  MfaPolicy,
  MfaVerificationCodeEnrollment,
  userMfaDataKey,
} from '@logto/schemas';
import { createMockUtils } from '@logto/shared/esm';
import type { Provider } from 'oidc-provider';

import { mockBackupCodeBind, mockTotpBind } from '#src/__mocks__/mfa-verification.js';
import { mockSignInExperience } from '#src/__mocks__/sign-in-experience.js';
import {
  mockUser,
  mockUserWebAuthnMfaVerification,
  mockUserWithMfaVerifications,
  mockUserTotpMfaVerification,
  mockUserBackupCodeMfaVerification,
} from '#src/__mocks__/user.js';
import RequestError from '#src/errors/RequestError/index.js';
import { MockTenant } from '#src/test-utils/tenant.js';
import { createContextWithRouteParameters } from '#src/utils/test-utils.js';

import type {
  AccountVerifiedInteractionResult,
  IdentifierVerifiedInteractionResult,
} from '../types/index.js';

const { jest } = import.meta;
const { mockEsmWithActual } = createMockUtils(jest);

const findUserById = jest.fn();
const updateUserById = jest.fn();

const tenantContext = new MockTenant(undefined, {
  users: {
    findUserById,
    updateUserById,
  },
});

const mockBackupCodes = ['foo'];
await mockEsmWithActual('#src/libraries/verification-helpers/backup-code-validation.js', () => ({
  generateBackupCodes: jest.fn().mockReturnValue(mockBackupCodes),
}));
const { storeInteractionResult } = await mockEsmWithActual('../utils/interaction.js', () => ({
  storeInteractionResult: jest.fn(),
}));

const { validateMandatoryBindMfa, verifyBindMfa, verifyMfa } = await import(
  './mfa-verification.js'
);

const baseCtx = {
  ...createContextWithRouteParameters(),
  // eslint-disable-next-line @typescript-eslint/consistent-type-assertions
  interactionDetails: {} as Awaited<ReturnType<Provider['interactionDetails']>>,
  signInExperience: {
    ...mockSignInExperience,
    mfa: {
      factors: [MfaFactor.TOTP],
      policy: MfaPolicy.PromptAtSignInAndSignUp,
    },
  },
  passwordPolicyChecker: new PasswordPolicyChecker(
    mockSignInExperience.passwordPolicy,
    crypto.subtle
  ),
};

const mfaRequiredCtx = {
  ...baseCtx,
  signInExperience: {
    ...mockSignInExperience,
    mfa: {
      factors: [MfaFactor.TOTP, MfaFactor.WebAuthn],
      policy: MfaPolicy.Mandatory,
    },
  },
};

const promptOnlyAtSignInCtx = {
  ...baseCtx,
  signInExperience: {
    ...mockSignInExperience,
    mfa: {
      factors: [MfaFactor.TOTP],
      policy: MfaPolicy.PromptOnlyAtSignIn,
    },
  },
};

const mfaRequiredTotpOnlyCtx = {
  ...baseCtx,
  signInExperience: {
    ...mockSignInExperience,
    mfa: {
      factors: [MfaFactor.TOTP],
      policy: MfaPolicy.Mandatory,
    },
  },
};

const allFactorsEnabledCtx = {
  ...baseCtx,
  signInExperience: {
    ...mockSignInExperience,
    mfa: {
      factors: [MfaFactor.TOTP, MfaFactor.WebAuthn, MfaFactor.BackupCode],
      policy: MfaPolicy.PromptAtSignInAndSignUp,
    },
  },
};

const emailCodeCtx = {
  ...baseCtx,
  signInExperience: {
    ...mockSignInExperience,
    mfa: {
      factors: [MfaFactor.EmailVerificationCode],
      policy: MfaPolicy.PromptAtSignInAndSignUp,
    },
  },
};

const explicitEmailCodeCtx = {
  ...emailCodeCtx,
  signInExperience: {
    ...emailCodeCtx.signInExperience,
    mfa: {
      ...emailCodeCtx.signInExperience.mfa,
      verificationCodeEnrollment: MfaVerificationCodeEnrollment.Explicit,
    },
  },
};

const interaction: IdentifierVerifiedInteractionResult = {
  event: InteractionEvent.Register,
  identifiers: [{ key: 'accountId', value: 'foo' }],
};

const signInInteraction: AccountVerifiedInteractionResult = {
  event: InteractionEvent.SignIn,
  identifiers: [{ key: 'accountId', value: 'foo' }],
  accountId: 'foo',
};

describe('validateMandatoryBindMfa', () => {
  afterEach(() => {
    findUserById.mockReset();
  });

  describe('register', () => {
    it('bindMfa missing but required should throw', async () => {
      await expect(
        validateMandatoryBindMfa(tenantContext, mfaRequiredCtx, interaction)
      ).rejects.toMatchError(
        new RequestError(
          {
            code: 'user.missing_mfa',
            status: 422,
          },
          { availableFactors: [MfaFactor.TOTP, MfaFactor.WebAuthn] }
        )
      );
    });

    it('bindMfas exists should pass', async () => {
      await expect(
        validateMandatoryBindMfa(tenantContext, mfaRequiredCtx, {
          ...interaction,
          bindMfas: [
            {
              type: MfaFactor.TOTP,
              secret: 'foo',
            },
          ],
        })
      ).resolves.not.toThrow();
    });

    it('bindMfa missing and policy is PromptAtSignInAndSignUp should throw (for skip)', async () => {
      await expect(
        validateMandatoryBindMfa(tenantContext, baseCtx, interaction)
      ).rejects.toMatchError(
        new RequestError(
          {
            code: 'user.missing_mfa',
            status: 422,
          },
          { availableFactors: [MfaFactor.TOTP], skippable: true }
        )
      );
    });

    it('bindMfas missing and policy is PromptOnlyAtSignIn should pass', async () => {
      await expect(
        validateMandatoryBindMfa(tenantContext, promptOnlyAtSignInCtx, interaction)
      ).resolves.not.toThrow();
    });

    it('bindMfa missing and policy is PromptAtSignInAndSignUp should throw (for skip)', async () => {
      await expect(
        validateMandatoryBindMfa(tenantContext, baseCtx, {
          ...interaction,
          mfaSkipped: true,
        })
      ).resolves.not.toThrow();
    });
  });

  describe('signIn', () => {
    it('user mfaVerifications and bindMfa missing but required should throw', async () => {
      findUserById.mockResolvedValueOnce(mockUser);
      await expect(
        validateMandatoryBindMfa(tenantContext, mfaRequiredCtx, signInInteraction)
      ).rejects.toMatchError(
        new RequestError(
          {
            code: 'user.missing_mfa',
            status: 422,
          },
          { availableFactors: [MfaFactor.TOTP, MfaFactor.WebAuthn] }
        )
      );
    });

    it('user mfaVerifications and bindMfa missing, and policy is PromptAtSignInAndSignUp should throw (for skip)', async () => {
      findUserById.mockResolvedValueOnce(mockUser);
      await expect(
        validateMandatoryBindMfa(tenantContext, baseCtx, signInInteraction)
      ).rejects.toMatchError(
        new RequestError(
          {
            code: 'user.missing_mfa',
            status: 422,
          },
          { availableFactors: [MfaFactor.TOTP], skippable: true }
        )
      );
    });

    it('user mfaVerifications and bindMfa missing, and policy is PromptOnlyAtSignIn should throw (for skip)', async () => {
      findUserById.mockResolvedValueOnce(mockUser);
      await expect(
        validateMandatoryBindMfa(tenantContext, promptOnlyAtSignInCtx, signInInteraction)
      ).rejects.toMatchError(
        new RequestError(
          {
            code: 'user.missing_mfa',
            status: 422,
          },
          { availableFactors: [MfaFactor.TOTP], skippable: true }
        )
      );
    });

    it('user mfaVerifications and bindMfa missing, mark skipped, and not required should pass', async () => {
      findUserById.mockResolvedValueOnce({
        ...mockUser,
        logtoConfig: {
          mfa: { skipped: true },
        },
      });
      await expect(
        validateMandatoryBindMfa(tenantContext, baseCtx, signInInteraction)
      ).resolves.not.toThrow();
    });

    it('user mfaVerifications missing, bindMfas existing and required should pass', async () => {
      findUserById.mockResolvedValueOnce(mockUser);
      await expect(
        validateMandatoryBindMfa(tenantContext, mfaRequiredCtx, {
          ...signInInteraction,
          bindMfas: [
            {
              type: MfaFactor.TOTP,
              secret: 'foo',
            },
          ],
        })
      ).resolves.not.toThrow();
    });

    it('user mfaVerifications existing, bindMfa missing and required should pass', async () => {
      findUserById.mockResolvedValueOnce(mockUserWithMfaVerifications);
      await expect(
        validateMandatoryBindMfa(tenantContext, baseCtx, signInInteraction)
      ).resolves.not.toThrow();
    });

    it('user mfaVerifications existing (unavailable factor), bindMfa missing and required should throw', async () => {
      findUserById.mockResolvedValueOnce({
        ...mockUser,
        mfaVerifications: [mockUserWebAuthnMfaVerification],
      });
      await expect(
        validateMandatoryBindMfa(tenantContext, mfaRequiredTotpOnlyCtx, signInInteraction)
      ).rejects.toMatchError(
        new RequestError(
          {
            code: 'user.missing_mfa',
            status: 422,
          },
          { availableFactors: [MfaFactor.TOTP] }
        )
      );
    });
  });
});

describe('verifyBindMfa', () => {
  it('should pass if bindMfa is missing', async () => {
    await expect(verifyBindMfa(tenantContext, signInInteraction)).resolves.not.toThrow();
  });

  it('should pass if event is not sign in', async () => {
    await expect(
      verifyBindMfa(tenantContext, {
        ...interaction,
        bindMfas: [
          {
            type: MfaFactor.TOTP,
            secret: 'foo',
          },
        ],
      })
    ).resolves.not.toThrow();
  });

  it('pass if the user has no TOTP factor', async () => {
    findUserById.mockResolvedValueOnce(mockUser);
    await expect(
      verifyBindMfa(tenantContext, {
        ...signInInteraction,
        bindMfas: [
          {
            type: MfaFactor.TOTP,
            secret: 'foo',
          },
        ],
      })
    ).resolves.not.toThrow();
  });

  it('should reject if the user already has a TOTP factor', async () => {
    findUserById.mockResolvedValueOnce(mockUserWithMfaVerifications);
    await expect(
      verifyBindMfa(tenantContext, {
        ...signInInteraction,
        bindMfas: [
          {
            type: MfaFactor.TOTP,
            secret: 'foo',
          },
        ],
      })
    ).rejects.toMatchError(new RequestError({ code: 'user.totp_already_in_use', status: 422 }));
  });
});

describe('verifyMfa', () => {
  it('should pass if user mfaVerifications is empty', async () => {
    findUserById.mockResolvedValueOnce(mockUser);
    await expect(verifyMfa(baseCtx, tenantContext, signInInteraction)).resolves.not.toThrow();
  });

  it('should pass if user mfaVerifications is not empty but no available factor', async () => {
    findUserById.mockResolvedValueOnce({
      ...mockUser,
      mfaVerifications: [mockUserWebAuthnMfaVerification],
    });
    await expect(verifyMfa(baseCtx, tenantContext, signInInteraction)).resolves.not.toThrow();
  });

  it('should pass if verifiedMfa is a factor of the user', async () => {
    findUserById.mockResolvedValueOnce(mockUserWithMfaVerifications);
    await expect(
      verifyMfa(baseCtx, tenantContext, {
        ...signInInteraction,
        verifiedMfa: {
          type: MfaFactor.TOTP,
          id: mockUserTotpMfaVerification.id,
        },
      })
    ).resolves.not.toThrow();
  });

  it('should pass if verifiedMfa is the second passkey of the user', async () => {
    const secondPasskey = { ...mockUserWebAuthnMfaVerification, id: 'second_webauthn_id' };
    findUserById.mockResolvedValueOnce({
      ...mockUser,
      mfaVerifications: [mockUserWebAuthnMfaVerification, secondPasskey],
    });
    await expect(
      verifyMfa(allFactorsEnabledCtx, tenantContext, {
        ...signInInteraction,
        verifiedMfa: { type: MfaFactor.WebAuthn, id: secondPasskey.id },
      })
    ).resolves.not.toThrow();
  });

  it('should pass if verifiedMfa is a used-up backup code', async () => {
    findUserById.mockResolvedValueOnce({
      ...mockUser,
      mfaVerifications: [
        mockUserTotpMfaVerification,
        {
          ...mockUserBackupCodeMfaVerification,
          codes: [{ code: 'code', usedAt: new Date().toISOString() }],
        },
      ],
    });
    await expect(
      verifyMfa(allFactorsEnabledCtx, tenantContext, {
        ...signInInteraction,
        verifiedMfa: { type: MfaFactor.BackupCode, id: mockUserBackupCodeMfaVerification.id },
      })
    ).resolves.not.toThrow();
  });

  it('should reject if verifiedMfa is not a factor of the user', async () => {
    findUserById.mockResolvedValueOnce(mockUserWithMfaVerifications);
    await expect(
      verifyMfa(baseCtx, tenantContext, {
        ...signInInteraction,
        verifiedMfa: { type: MfaFactor.TOTP, id: 'another_user_totp_id' },
      })
    ).rejects.toMatchError(
      new RequestError(
        { code: 'session.mfa.require_mfa_verification', status: 403 },
        { availableFactors: [MfaFactor.TOTP] }
      )
    );
  });

  it('should reject if verifiedMfa can not be found', async () => {
    findUserById.mockResolvedValueOnce(mockUserWithMfaVerifications);
    await expect(
      verifyMfa(baseCtx, tenantContext, {
        ...signInInteraction,
        verifiedMfa: undefined,
      })
    ).rejects.toThrowError();
  });

  it('should pass without verifiedMfa if user skips MFA on sign-in', async () => {
    findUserById.mockResolvedValueOnce({
      ...mockUserWithMfaVerifications,
      logtoConfig: { [userMfaDataKey]: { skipMfaOnSignIn: true } },
    });
    await expect(verifyMfa(baseCtx, tenantContext, signInInteraction)).resolves.not.toThrow();
  });

  it('should reject binding a factor without verifiedMfa if user skips MFA on sign-in', async () => {
    findUserById.mockResolvedValueOnce({
      ...mockUserWithMfaVerifications,
      logtoConfig: { [userMfaDataKey]: { skipMfaOnSignIn: true } },
    });
    await expect(
      verifyMfa(baseCtx, tenantContext, { ...signInInteraction, bindMfas: [mockBackupCodeBind] })
    ).rejects.toMatchError(
      new RequestError(
        { code: 'session.mfa.require_mfa_verification', status: 403 },
        { availableFactors: [MfaFactor.TOTP] }
      )
    );
  });

  it('should pass binding a factor with verifiedMfa if user skips MFA on sign-in', async () => {
    findUserById.mockResolvedValueOnce({
      ...mockUserWithMfaVerifications,
      logtoConfig: { [userMfaDataKey]: { skipMfaOnSignIn: true } },
    });
    await expect(
      verifyMfa(baseCtx, tenantContext, {
        ...signInInteraction,
        bindMfas: [mockBackupCodeBind],
        verifiedMfa: { type: MfaFactor.TOTP, id: mockUserTotpMfaVerification.id },
      })
    ).resolves.not.toThrow();
  });

  it('should pass binding the first factor if user skips MFA on sign-in', async () => {
    findUserById.mockResolvedValueOnce({
      ...mockUser,
      logtoConfig: { [userMfaDataKey]: { skipMfaOnSignIn: true } },
    });
    await expect(
      verifyMfa(baseCtx, tenantContext, { ...signInInteraction, bindMfas: [mockTotpBind] })
    ).resolves.not.toThrow();
  });

  it('should reject without verifiedMfa if MFA is required for the user who skips it', async () => {
    findUserById.mockResolvedValueOnce({
      ...mockUserWithMfaVerifications,
      logtoConfig: { [userMfaDataKey]: { skipMfaOnSignIn: true, required: true } },
    });
    await expect(verifyMfa(baseCtx, tenantContext, signInInteraction)).rejects.toMatchError(
      new RequestError(
        { code: 'session.mfa.require_mfa_verification', status: 403 },
        { availableFactors: [MfaFactor.TOTP] }
      )
    );
  });

  it('should reject and sort availableFactors', async () => {
    findUserById.mockResolvedValueOnce({
      ...mockUser,
      mfaVerifications: [
        {
          ...mockUserWebAuthnMfaVerification,
          lastUsedAt: new Date('2021-01-01').toISOString(),
        },
        {
          ...mockUserBackupCodeMfaVerification,
          lastUsedAt: new Date('2023-01-01').toISOString(),
        },
        {
          ...mockUserTotpMfaVerification,
          lastUsedAt: new Date('2022-01-01').toISOString(),
        },
      ],
    });
    await expect(
      verifyMfa(allFactorsEnabledCtx, tenantContext, {
        ...signInInteraction,
        verifiedMfa: undefined,
      })
    ).rejects.toMatchError(
      new RequestError(
        {
          code: 'session.mfa.require_mfa_verification',
          status: 403,
        },
        {
          availableFactors: [MfaFactor.TOTP, MfaFactor.WebAuthn, MfaFactor.BackupCode],
        }
      )
    );
  });

  it('should reject if the only factor is a stored email verification code', async () => {
    findUserById.mockResolvedValueOnce({
      ...mockUser,
      mfaVerifications: [
        {
          id: 'email-mfa',
          type: MfaFactor.EmailVerificationCode,
          createdAt: '2025-01-01T00:00:00.000Z',
        },
      ],
    });

    await expect(
      verifyMfa(explicitEmailCodeCtx, tenantContext, signInInteraction)
    ).rejects.toMatchError(
      new RequestError(
        { code: 'session.mfa.require_mfa_verification', status: 403 },
        { availableFactors: [MfaFactor.EmailVerificationCode] }
      )
    );
  });

  it('should reject if the only factor comes from the primary email', async () => {
    findUserById.mockResolvedValueOnce(mockUser);

    await expect(verifyMfa(emailCodeCtx, tenantContext, signInInteraction)).rejects.toMatchError(
      new RequestError(
        { code: 'session.mfa.require_mfa_verification', status: 403 },
        { availableFactors: [MfaFactor.EmailVerificationCode] }
      )
    );
  });

  it('should pass if an explicitly enrolled email factor has no stored record', async () => {
    findUserById.mockResolvedValueOnce(mockUser);

    await expect(verifyMfa(explicitEmailCodeCtx, tenantContext, signInInteraction)).resolves.toBe(
      signInInteraction
    );
  });

  it('should list verification code factors after the other factors', async () => {
    findUserById.mockResolvedValueOnce({
      ...mockUser,
      mfaVerifications: [mockUserTotpMfaVerification, mockUserBackupCodeMfaVerification],
    });
    const totpBackupCodeEmailCtx = {
      ...baseCtx,
      signInExperience: {
        ...mockSignInExperience,
        mfa: {
          factors: [MfaFactor.TOTP, MfaFactor.BackupCode, MfaFactor.EmailVerificationCode],
          policy: MfaPolicy.PromptAtSignInAndSignUp,
        },
      },
    };

    await expect(
      verifyMfa(totpBackupCodeEmailCtx, tenantContext, signInInteraction)
    ).rejects.toMatchError(
      new RequestError(
        { code: 'session.mfa.require_mfa_verification', status: 403 },
        {
          availableFactors: [MfaFactor.TOTP, MfaFactor.BackupCode, MfaFactor.EmailVerificationCode],
        }
      )
    );
  });
});
/* eslint-enable max-lines */

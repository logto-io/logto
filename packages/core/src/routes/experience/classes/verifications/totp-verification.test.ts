import { MfaFactor, VerificationType } from '@logto/schemas';
import { createMockUtils } from '@logto/shared/esm';

import RequestError from '#src/errors/RequestError/index.js';
import { MockTenant } from '#src/test-utils/tenant.js';

const { jest } = import.meta;
const { mockEsmWithActual } = createMockUtils(jest);

const { getTotpTokenTimeStep } = await mockEsmWithActual(
  '#src/libraries/verification-helpers/totp-validation.js',
  () => ({
    getTotpTokenTimeStep: jest.fn().mockReturnValue(100),
  })
);

const { TotpVerification } = await import('./totp-verification.js');

describe('TotpVerification', () => {
  const userId = 'userId';
  const findUserById = jest.fn();
  const updateUserTotpMfaVerificationLastUsed = jest.fn();
  const tenant = new MockTenant(undefined, {
    users: { findUserById, updateUserTotpMfaVerificationLastUsed },
  });

  beforeEach(() => {
    jest.clearAllMocks();
    getTotpTokenTimeStep.mockReturnValue(100);
    updateUserTotpMfaVerificationLastUsed.mockResolvedValue({});
  });

  const createVerification = () =>
    new TotpVerification(tenant.libraries, tenant.queries, {
      id: 'verificationId',
      type: VerificationType.TOTP,
      verified: false,
      userId,
    });

  it('should verify existing TOTP and persist the used time step', async () => {
    findUserById.mockResolvedValueOnce({
      mfaVerifications: [
        {
          id: 'totpId',
          type: MfaFactor.TOTP,
          key: 'key',
          createdAt: '2024-01-01T00:00:00.000Z',
        },
      ],
    });

    const verification = createVerification();

    await verification.verifyUserExistingTotp('123456');

    expect(verification.isVerified).toBe(true);
    expect(updateUserTotpMfaVerificationLastUsed).toHaveBeenCalledWith(userId, 'totpId', 100);
  });

  it('should reuse the provided user without querying findUserById again', async () => {
    const verification = createVerification();

    await verification.verifyUserExistingTotp('123456', {
      id: userId,
      mfaVerifications: [
        {
          id: 'totpId',
          type: MfaFactor.TOTP,
          key: 'key',
          createdAt: '2024-01-01T00:00:00.000Z',
        },
      ],
    });

    expect(findUserById).not.toHaveBeenCalled();
    expect(verification.isVerified).toBe(true);
    expect(updateUserTotpMfaVerificationLastUsed).toHaveBeenCalledWith(userId, 'totpId', 100);
  });

  it('should reject a provided user whose id does not match the verification userId', async () => {
    const verification = createVerification();

    await expect(
      verification.verifyUserExistingTotp('123456', {
        id: 'otherUserId',
        mfaVerifications: [],
      })
    ).rejects.toThrow('User ID mismatch.');
    expect(findUserById).not.toHaveBeenCalled();
    expect(updateUserTotpMfaVerificationLastUsed).not.toHaveBeenCalled();
  });

  it('should reject a TOTP code whose time step was already used', async () => {
    findUserById.mockResolvedValueOnce({
      mfaVerifications: [
        {
          id: 'totpId',
          type: MfaFactor.TOTP,
          key: 'key',
          createdAt: '2024-01-01T00:00:00.000Z',
          lastUsedTimeStep: 100,
        },
      ],
    });

    const verification = createVerification();

    await expect(verification.verifyUserExistingTotp('123456')).rejects.toEqual(
      new RequestError('session.mfa.invalid_totp_code')
    );
    expect(updateUserTotpMfaVerificationLastUsed).not.toHaveBeenCalled();
  });

  it('should reject when the used time step fails to persist atomically', async () => {
    findUserById.mockResolvedValueOnce({
      mfaVerifications: [
        {
          id: 'totpId',
          type: MfaFactor.TOTP,
          key: 'key',
          createdAt: '2024-01-01T00:00:00.000Z',
        },
      ],
    });
    updateUserTotpMfaVerificationLastUsed.mockResolvedValueOnce(null);

    const verification = createVerification();

    await expect(verification.verifyUserExistingTotp('123456')).rejects.toEqual(
      new RequestError('session.mfa.invalid_totp_code')
    );
    expect(verification.isVerified).toBe(false);
  });
});

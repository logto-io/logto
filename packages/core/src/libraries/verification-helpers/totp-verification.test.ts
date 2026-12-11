import { MfaFactor, type User } from '@logto/schemas';
import { createMockUtils } from '@logto/shared/esm';
import { type Nullable } from '@silverhand/essentials';

import { mockUser, mockUserTotpMfaVerification } from '#src/__mocks__/index.js';
import RequestError from '#src/errors/RequestError/index.js';
import { MockTenant } from '#src/test-utils/tenant.js';

const { jest } = import.meta;
const { mockEsmWithActual } = createMockUtils(jest);

const { getTotpTokenTimeStep } = await mockEsmWithActual('./totp-validation.js', () => ({
  getTotpTokenTimeStep: jest.fn((): number | undefined => 100),
}));

const { verifyUserTotpCode } = await import('./totp-verification.js');

describe('verifyUserTotpCode', () => {
  const updateUserTotpMfaVerificationLastUsed = jest.fn(
    async (): Promise<Nullable<User>> => mockUser
  );
  const { queries } = new MockTenant(undefined, {
    users: { updateUserTotpMfaVerificationLastUsed },
  });

  beforeEach(() => {
    jest.clearAllMocks();
    getTotpTokenTimeStep.mockReturnValue(100);
    updateUserTotpMfaVerificationLastUsed.mockResolvedValue(mockUser);
  });

  it('should verify a valid TOTP code and persist the used time step', async () => {
    await verifyUserTotpCode({
      queries,
      userId: mockUser.id,
      mfaVerifications: [mockUserTotpMfaVerification],
      code: '123456',
    });

    expect(getTotpTokenTimeStep).toHaveBeenCalledWith(mockUserTotpMfaVerification.key, '123456');
    expect(updateUserTotpMfaVerificationLastUsed).toHaveBeenCalledWith(
      mockUser.id,
      mockUserTotpMfaVerification.id,
      100
    );
  });

  it('should reject when the user has no TOTP factor', async () => {
    await expect(
      verifyUserTotpCode({
        queries,
        userId: mockUser.id,
        mfaVerifications: [],
        code: '123456',
      })
    ).rejects.toEqual(new RequestError('session.mfa.invalid_totp_code'));
    expect(updateUserTotpMfaVerificationLastUsed).not.toHaveBeenCalled();
  });

  it('should reject when the code is invalid', async () => {
    // eslint-disable-next-line unicorn/no-useless-undefined -- mock an invalid TOTP check returning undefined
    getTotpTokenTimeStep.mockReturnValueOnce(undefined);

    await expect(
      verifyUserTotpCode({
        queries,
        userId: mockUser.id,
        mfaVerifications: [mockUserTotpMfaVerification],
        code: '000000',
      })
    ).rejects.toEqual(new RequestError('session.mfa.invalid_totp_code'));
    expect(updateUserTotpMfaVerificationLastUsed).not.toHaveBeenCalled();
  });

  it('should reject when the matched time step was already used', async () => {
    await expect(
      verifyUserTotpCode({
        queries,
        userId: mockUser.id,
        mfaVerifications: [
          {
            ...mockUserTotpMfaVerification,
            type: MfaFactor.TOTP,
            lastUsedTimeStep: 100,
          },
        ],
        code: '123456',
      })
    ).rejects.toEqual(new RequestError('session.mfa.invalid_totp_code'));
    expect(updateUserTotpMfaVerificationLastUsed).not.toHaveBeenCalled();
  });

  it('should reject when the atomic last-used update returns null', async () => {
    updateUserTotpMfaVerificationLastUsed.mockResolvedValueOnce(null);

    await expect(
      verifyUserTotpCode({
        queries,
        userId: mockUser.id,
        mfaVerifications: [mockUserTotpMfaVerification],
        code: '123456',
      })
    ).rejects.toEqual(new RequestError('session.mfa.invalid_totp_code'));
  });
});

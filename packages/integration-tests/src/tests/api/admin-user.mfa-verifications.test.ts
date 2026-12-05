import { MfaFactor } from '@logto/schemas';
import { authenticator } from 'otplib';

import {
  createUserMfaVerification,
  deleteUser,
  deleteUserMfaVerification,
  getSignInExperience,
  getUserLogtoConfig,
  getUserMfaVerifications,
  updateSignInExperience,
  updateUserLogtoConfig,
  verifyUserMfaTotp,
} from '#src/api/index.js';
import { createUserByAdmin, expectRejects } from '#src/helpers/index.js';

const getWrongTotpCode = (secret: string) => {
  const now = Date.now();
  const validCodes = new Set(
    [-1, 0, 1].map((delta) => authenticator.clone({ epoch: now + delta * 30_000 }).generate(secret))
  );
  const wrongCode = ['000000', '111111', '222222', '333333'].find(
    (candidate) => !validCodes.has(candidate)
  );

  if (!wrongCode) {
    throw new Error('Failed to pick a non-matching 6-digit TOTP code');
  }

  return wrongCode;
};

describe('admin console user management (mfa verifications)', () => {
  it('should get empty list successfully', async () => {
    const user = await createUserByAdmin();

    const mfaVerifications = await getUserMfaVerifications(user.id);
    expect(mfaVerifications.length).toBe(0);
    await deleteUser(user.id);
  });

  it('should create TOTP', async () => {
    const user = await createUserByAdmin();

    const response = await createUserMfaVerification(user.id, MfaFactor.TOTP);
    expect(response).toHaveProperty('secret');
    expect(response).toHaveProperty('secretQrCode');
    const mfaVerifications = await getUserMfaVerifications(user.id);
    expect(mfaVerifications.length).toBe(1);
    expect(mfaVerifications[0]).toHaveProperty('type', MfaFactor.TOTP);
    await deleteUser(user.id);
  });

  it('should create backup code', async () => {
    const user = await createUserByAdmin();

    await createUserMfaVerification(user.id, MfaFactor.TOTP);
    const response = await createUserMfaVerification(user.id, MfaFactor.BackupCode);
    expect(response).toHaveProperty('codes');
    const mfaVerifications = await getUserMfaVerifications(user.id);
    expect(mfaVerifications.length).toBe(2);
    expect(mfaVerifications.find(({ type }) => type === MfaFactor.BackupCode)).toBeDefined();
    await deleteUser(user.id);
  });

  it('should delete verification successfully', async () => {
    const user = await createUserByAdmin();

    await createUserMfaVerification(user.id, MfaFactor.TOTP);
    const mfaVerifications = await getUserMfaVerifications(user.id);
    expect(mfaVerifications.length).toBe(1);
    if (mfaVerifications[0]) {
      await deleteUserMfaVerification(user.id, mfaVerifications[0].id);
      const mfaVerifications2 = await getUserMfaVerifications(user.id);
      expect(mfaVerifications2.length).toBe(0);
    }
    await deleteUser(user.id);
  });

  describe('verify user TOTP code', () => {
    it('should verify a valid TOTP code and reject replay of the same code', async () => {
      const user = await createUserByAdmin();

      const response = await createUserMfaVerification(user.id, MfaFactor.TOTP);
      if (response.type !== MfaFactor.TOTP) {
        throw new Error('Expected TOTP MFA verification response');
      }

      const code = authenticator.generate(response.secret);
      const verifyResponse = await verifyUserMfaTotp(user.id, code);
      expect(verifyResponse.status).toBe(204);

      await expectRejects(verifyUserMfaTotp(user.id, code), {
        code: 'session.mfa.invalid_totp_code',
        status: 400,
      });

      await deleteUser(user.id);
    });

    it('should reject an invalid TOTP code', async () => {
      const user = await createUserByAdmin();
      const response = await createUserMfaVerification(user.id, MfaFactor.TOTP);
      if (response.type !== MfaFactor.TOTP) {
        throw new Error('Expected TOTP MFA verification response');
      }

      await expectRejects(verifyUserMfaTotp(user.id, getWrongTotpCode(response.secret)), {
        code: 'session.mfa.invalid_totp_code',
        status: 400,
      });

      await deleteUser(user.id);
    });

    it('should block repeated failed TOTP attempts through Sentinel', async () => {
      const originalSignInExperience = await getSignInExperience();
      const user = await createUserByAdmin();

      try {
        await updateSignInExperience({ sentinelPolicy: { maxAttempts: 3, lockoutDuration: 60 } });
        const response = await createUserMfaVerification(user.id, MfaFactor.TOTP);
        if (response.type !== MfaFactor.TOTP) {
          throw new Error('Expected TOTP MFA verification response');
        }

        const wrongCode = getWrongTotpCode(response.secret);

        await expectRejects(verifyUserMfaTotp(user.id, wrongCode), {
          code: 'session.mfa.invalid_totp_code',
          status: 400,
        });
        await expectRejects(verifyUserMfaTotp(user.id, wrongCode), {
          code: 'session.mfa.invalid_totp_code',
          status: 400,
        });
        await expectRejects(verifyUserMfaTotp(user.id, wrongCode), {
          code: 'session.verification_blocked_too_many_attempts',
          status: 400,
        });

        // Even a valid code must be rejected while the user is locked out.
        const validCode = authenticator.generate(response.secret);
        await expectRejects(verifyUserMfaTotp(user.id, validCode), {
          code: 'session.verification_blocked_too_many_attempts',
          status: 400,
        });
      } finally {
        await updateSignInExperience({ sentinelPolicy: originalSignInExperience.sentinelPolicy });
        await deleteUser(user.id);
      }
    });

    it('should reject when the user has no TOTP factor configured', async () => {
      const user = await createUserByAdmin();

      await expectRejects(verifyUserMfaTotp(user.id, '123456'), {
        code: 'session.mfa.invalid_totp_code',
        status: 400,
      });

      await deleteUser(user.id);
    });

    it('should return 404 when the user does not exist', async () => {
      await expectRejects(verifyUserMfaTotp('non-existent-user-id', '123456'), {
        code: 'entity.not_found',
        status: 404,
      });
    });
  });

  it('should update logto_config MFA skip state successfully', async () => {
    const user = await createUserByAdmin();

    const config = await getUserLogtoConfig(user.id);
    expect(config).toEqual({
      mfa: { skipped: false, required: false, skipMfaOnSignIn: false },
      passkeySignIn: { skipped: false },
    });

    const response = await updateUserLogtoConfig(user.id, {
      mfa: { skipped: true, skipMfaOnSignIn: false },
      passkeySignIn: { skipped: false },
    });
    expect(response).toEqual({
      mfa: { skipped: true, required: false, skipMfaOnSignIn: false },
      passkeySignIn: { skipped: false },
    });

    const updatedConfig = await getUserLogtoConfig(user.id);
    expect(updatedConfig.mfa.skipped).toBe(true);
    expect(updatedConfig.mfa.skipMfaOnSignIn).toBe(false);

    const response2 = await updateUserLogtoConfig(user.id, {
      mfa: { skipped: false, skipMfaOnSignIn: true },
      passkeySignIn: { skipped: true },
    });
    expect(response2).toEqual({
      mfa: { skipped: false, required: false, skipMfaOnSignIn: true },
      passkeySignIn: { skipped: true },
    });

    const updatedConfig2 = await getUserLogtoConfig(user.id);
    expect(updatedConfig2.mfa.skipped).toBe(false);
    expect(updatedConfig2.mfa.skipMfaOnSignIn).toBe(true);
    expect(updatedConfig2.passkeySignIn.skipped).toBe(true);

    // Reset all flags
    const response3 = await updateUserLogtoConfig(user.id, {
      mfa: { skipped: false, skipMfaOnSignIn: false },
      passkeySignIn: { skipped: false },
    });
    expect(response3).toEqual({
      mfa: { skipped: false, required: false, skipMfaOnSignIn: false },
      passkeySignIn: { skipped: false },
    });

    await deleteUser(user.id);
  });

  it('should update logto_config MFA requirement successfully', async () => {
    const user = await createUserByAdmin();

    const response = await updateUserLogtoConfig(user.id, {
      mfa: { required: true },
      passkeySignIn: {},
    });
    expect(response.mfa.required).toBe(true);

    const updatedConfig = await getUserLogtoConfig(user.id);
    expect(updatedConfig.mfa.required).toBe(true);

    const response2 = await updateUserLogtoConfig(user.id, {
      mfa: { required: false },
      passkeySignIn: {},
    });
    expect(response2.mfa.required).toBe(false);

    const updatedConfig2 = await getUserLogtoConfig(user.id);
    expect(updatedConfig2.mfa.required).toBe(false);

    await deleteUser(user.id);
  });
});

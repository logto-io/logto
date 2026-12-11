import { MfaFactor, type MfaVerificationTotp, type User } from '@logto/schemas';

import type Queries from '#src/tenants/Queries.js';
import assertThat from '#src/utils/assert-that.js';

import { getTotpTokenTimeStep } from './totp-validation.js';

const findUserTotp = (
  mfaVerifications: User['mfaVerifications']
): MfaVerificationTotp | undefined =>
  mfaVerifications.find((mfa): mfa is MfaVerificationTotp => mfa.type === MfaFactor.TOTP);

/**
 * Verify a TOTP code against a user's existing TOTP MFA factor and atomically persist the used
 * time step to prevent replay.
 *
 * @throws RequestError with 400 (`session.mfa.invalid_totp_code`) if the user has no TOTP factor,
 * the code is invalid, or the matched time step was already used.
 */
export const verifyUserTotpCode = async ({
  queries,
  userId,
  mfaVerifications,
  code,
}: {
  queries: Pick<Queries, 'users'>;
  userId: string;
  mfaVerifications: User['mfaVerifications'];
  code: string;
}) => {
  // User can only have one TOTP MFA record in the profile
  const totpVerification = findUserTotp(mfaVerifications);

  // Cannot find TOTP verification; throw invalid code error anyway for security reason
  assertThat(totpVerification, 'session.mfa.invalid_totp_code');

  const usedTimeStep = getTotpTokenTimeStep(totpVerification.key, code);

  assertThat(usedTimeStep !== undefined, 'session.mfa.invalid_totp_code');
  assertThat(
    totpVerification.lastUsedTimeStep === undefined ||
      usedTimeStep > totpVerification.lastUsedTimeStep,
    'session.mfa.invalid_totp_code'
  );

  const updatedUser = await queries.users.updateUserTotpMfaVerificationLastUsed(
    userId,
    totpVerification.id,
    usedTimeStep
  );
  assertThat(updatedUser, 'session.mfa.invalid_totp_code');
};

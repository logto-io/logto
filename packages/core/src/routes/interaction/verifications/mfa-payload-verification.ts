import {
  MfaFactor,
  SentinelActionResult,
  SentinelActivityAction,
  SentinelActivityTargetType,
  SentinelDecision,
  type BackupCodeVerificationPayload,
  type BindBackupCode,
  type BindBackupCodePayload,
  type BindMfa,
  type BindMfaPayload,
  type BindTotp,
  type BindTotpPayload,
  type BindWebAuthn,
  type BindWebAuthnPayload,
  type InteractionEvent,
  type MfaVerificationBackupCode,
  type MfaVerifications,
  type MfaVerificationTotp,
  type Sentinel,
  type TotpVerificationPayload,
  type User,
  type VerifyMfaPayload,
  type VerifyMfaResult,
  type WebAuthnVerificationPayload,
} from '@logto/schemas';
import { pick } from '@silverhand/essentials';
import { isoBase64URL } from '@simplewebauthn/server/helpers';
import { sha256 } from 'hash-wasm';

import RequestError from '#src/errors/RequestError/index.js';
import {
  getTotpTokenTimeStep,
  validateTotpToken,
} from '#src/libraries/verification-helpers/totp-validation.js';
import {
  verifyWebAuthnAuthentication,
  verifyWebAuthnRegistration,
} from '#src/libraries/verification-helpers/webauthn.js';
import type { WithLogContext } from '#src/middleware/koa-audit-log.js';
import type TenantContext from '#src/tenants/TenantContext.js';
import assertThat from '#src/utils/assert-that.js';
import { i18next } from '#src/utils/i18n.js';

import type { AnonymousInteractionResult } from '../types/index.js';

export type VerifyMfaPayloadVerificationResult = VerifyMfaResult & {
  usedTimeStep?: number;
};

const verifyBindTotp = async (
  interactionStorage: AnonymousInteractionResult,
  payload: BindTotpPayload,
  ctx: WithLogContext
): Promise<BindTotp> => {
  const { event, pendingMfa } = interactionStorage;
  ctx.createLog(`Interaction.${event}.BindMfa.Totp.Submit`);

  assertThat(pendingMfa, 'session.mfa.pending_info_not_found');
  assertThat(pendingMfa.type === MfaFactor.TOTP, 'session.mfa.pending_info_not_found');

  const { code, type } = payload;
  const { secret } = pendingMfa;

  assertThat(validateTotpToken(secret, code), 'session.mfa.invalid_totp_code');

  return { type, secret };
};

const findUserTotp = (
  mfaVerifications: User['mfaVerifications']
): MfaVerificationTotp | undefined =>
  mfaVerifications.find((mfa): mfa is MfaVerificationTotp => mfa.type === MfaFactor.TOTP);

const verifyTotp = async (
  mfaVerifications: User['mfaVerifications'],
  payload: TotpVerificationPayload
): Promise<VerifyMfaPayloadVerificationResult> => {
  const totp = findUserTotp(mfaVerifications);

  // Can not found totp verification, this is an invalid request, throw invalid code error anyway for security reason
  assertThat(totp, 'session.mfa.invalid_totp_code');

  const { code } = payload;
  const { key, id, type, lastUsedTimeStep } = totp;
  const usedTimeStep = getTotpTokenTimeStep(key, code);

  assertThat(usedTimeStep !== undefined, 'session.mfa.invalid_totp_code');
  assertThat(
    lastUsedTimeStep === undefined || usedTimeStep > lastUsedTimeStep,
    'session.mfa.invalid_totp_code'
  );

  return { type, id, usedTimeStep };
};

const verifyTotpWithSentinel = async (
  sentinel: Sentinel,
  { userId, event }: { userId: string; event: InteractionEvent },
  verificationPromise: Promise<VerifyMfaPayloadVerificationResult>
): Promise<VerifyMfaPayloadVerificationResult> => {
  const [result, error] = await (async () => {
    try {
      return [await verificationPromise, undefined];
    } catch (error) {
      return [undefined, error instanceof Error ? error : new Error(String(error))];
    }
  })();

  // Same action and key as the Experience API TOTP route, so both APIs share one attempt count.
  const [decision, decisionExpiresAt] = await sentinel.reportActivity({
    targetType: SentinelActivityTargetType.User,
    targetHash: await sha256(userId),
    action: SentinelActivityAction.MfaTotp,
    actionResult: error ? SentinelActionResult.Failed : SentinelActionResult.Success,
    payload: { event },
  });

  if (decision === SentinelDecision.Blocked) {
    const rtf = new Intl.RelativeTimeFormat([...i18next.languages]);
    throw new RequestError({
      code: 'session.verification_blocked_too_many_attempts',
      relativeTime: rtf.format(Math.round((decisionExpiresAt - Date.now()) / 1000 / 60), 'minute'),
    });
  }

  if (error) {
    throw error;
  }

  return result;
};

const verifyBindWebAuthn = async (
  interactionStorage: AnonymousInteractionResult,
  payload: BindWebAuthnPayload,
  ctx: WithLogContext,
  {
    rpId,
    userAgent,
    origin,
  }: {
    rpId: string;
    userAgent: string;
    origin: string;
  }
): Promise<BindWebAuthn> => {
  const { event, pendingMfa } = interactionStorage;
  ctx.createLog(`Interaction.${event}.BindMfa.Totp.Submit`);

  assertThat(pendingMfa, 'session.mfa.pending_info_not_found');
  assertThat(pendingMfa.type === MfaFactor.WebAuthn, 'session.mfa.pending_info_not_found');

  const { type, ...rest } = payload;
  const { challenge } = pendingMfa;
  const { verified, registrationInfo } = await verifyWebAuthnRegistration(rest, challenge, [
    origin,
  ]);

  assertThat(verified, 'session.mfa.webauthn_verification_failed');
  assertThat(registrationInfo, 'session.mfa.webauthn_verification_failed');

  const { id: credentialId, publicKey, counter } = registrationInfo.credential;

  return {
    type,
    rpId,
    credentialId,
    publicKey: isoBase64URL.fromBuffer(publicKey),
    counter,
    agent: userAgent,
    transports: payload.response.transports ?? [],
  };
};

const verifyBindBackupCode = async (
  interactionStorage: AnonymousInteractionResult,
  payload: BindBackupCodePayload,
  ctx: WithLogContext
): Promise<BindBackupCode> => {
  const { event, pendingMfa } = interactionStorage;
  ctx.createLog(`Interaction.${event}.BindMfa.BackupCode.Submit`);

  assertThat(pendingMfa, 'session.mfa.pending_info_not_found');
  assertThat(pendingMfa.type === MfaFactor.BackupCode, 'session.mfa.pending_info_not_found');

  const { type } = payload;
  const { codes } = pendingMfa;

  return { type, codes };
};

const verifyBackupCode = async (
  mfaVerifications: User['mfaVerifications'],
  payload: BackupCodeVerificationPayload
): Promise<VerifyMfaResult> => {
  const backupCode = mfaVerifications.find(
    (mfa): mfa is MfaVerificationBackupCode => mfa.type === MfaFactor.BackupCode
  );

  // To make Typescript happy, have to split into 2 assertions, otherwise `backupCode` can be undefined
  assertThat(backupCode, 'session.mfa.invalid_backup_code');
  assertThat(
    backupCode.codes.some((code) => code.code === payload.code && !code.usedAt),
    'session.mfa.invalid_backup_code'
  );

  return pick(backupCode, 'id', 'type');
};

export async function bindMfaPayloadVerification(
  ctx: WithLogContext,
  bindMfaPayload: BindMfaPayload,
  interactionStorage: AnonymousInteractionResult,
  {
    rpId,
    userAgent,
    origin,
  }: {
    rpId: string;
    userAgent: string;
    origin: string;
  }
): Promise<BindMfa> {
  if (bindMfaPayload.type === MfaFactor.TOTP) {
    return verifyBindTotp(interactionStorage, bindMfaPayload, ctx);
  }

  if (bindMfaPayload.type === MfaFactor.WebAuthn) {
    return verifyBindWebAuthn(interactionStorage, bindMfaPayload, ctx, { rpId, userAgent, origin });
  }

  return verifyBindBackupCode(interactionStorage, bindMfaPayload, ctx);
}

async function verifyWebAuthn(
  interactionStorage: AnonymousInteractionResult,
  mfaVerifications: MfaVerifications,
  { rpId, origin, payload }: { rpId: string; origin: string; payload: WebAuthnVerificationPayload }
): Promise<{ result: VerifyMfaResult; newCounter?: number }> {
  const { pendingMfa } = interactionStorage;
  assertThat(pendingMfa, 'session.mfa.pending_info_not_found');
  // Will add more type, disable the rule for now, this can be a reminder when adding new type

  assertThat(pendingMfa.type === MfaFactor.WebAuthn, 'session.mfa.pending_info_not_found');

  const { result, newCounter } = await verifyWebAuthnAuthentication({
    payload,
    challenge: pendingMfa.challenge,
    rpId,
    origin,
    mfaVerifications,
  });

  assertThat(result, 'session.mfa.webauthn_verification_failed');

  return {
    result,
    newCounter,
  };
}

export async function verifyMfaPayloadVerification(
  tenant: TenantContext,
  verifyMfaPayload: VerifyMfaPayload,
  interactionStorage: AnonymousInteractionResult,
  {
    rpId,
    origin,
    accountId,
  }: {
    rpId: string;
    origin: string;
    accountId: string;
  }
): Promise<VerifyMfaPayloadVerificationResult> {
  const user = await tenant.queries.users.findUserById(accountId);

  if (verifyMfaPayload.type === MfaFactor.TOTP) {
    return verifyTotpWithSentinel(
      tenant.sentinel,
      { userId: accountId, event: interactionStorage.event },
      verifyTotp(user.mfaVerifications, verifyMfaPayload)
    );
  }

  if (verifyMfaPayload.type === MfaFactor.WebAuthn) {
    const { result, newCounter } = await verifyWebAuthn(interactionStorage, user.mfaVerifications, {
      payload: verifyMfaPayload,
      rpId,
      origin,
    });

    if (newCounter !== undefined) {
      // Update the authenticator's counter in the DB to the newest count in the authentication
      await tenant.queries.users.updateUserById(accountId, {
        mfaVerifications: user.mfaVerifications.map((mfa) => {
          if (mfa.type !== MfaFactor.WebAuthn || mfa.id !== result.id) {
            return mfa;
          }

          return {
            ...mfa,
            counter: newCounter,
          };
        }),
      });
    }

    return result;
  }

  const { id, type } = await verifyBackupCode(user.mfaVerifications, verifyMfaPayload);

  // Mark the backup code as used
  await tenant.queries.users.updateUserById(accountId, {
    mfaVerifications: user.mfaVerifications.map((mfa) => {
      if (mfa.id !== id || mfa.type !== MfaFactor.BackupCode) {
        return mfa;
      }

      return {
        ...mfa,
        codes: mfa.codes.map((code) => {
          if (code.code !== verifyMfaPayload.code) {
            return code;
          }

          return {
            ...code,
            usedAt: new Date().toISOString(),
          };
        }),
      };
    }),
  });

  return { id, type };
}

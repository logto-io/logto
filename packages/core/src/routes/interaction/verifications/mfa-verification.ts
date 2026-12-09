/* eslint-disable complexity */
import {
  InteractionEvent,
  isVerificationCodeMfaFactor,
  MfaFactor,
  MfaPolicy,
  userMfaDataGuard,
  userMfaDataKey,
  type JsonObject,
  type MfaVerification,
} from '@logto/schemas';
import { type Context } from 'koa';
import type { Provider } from 'oidc-provider';

import RequestError from '#src/errors/RequestError/index.js';
import { getAllUserEnabledMfaVerifications } from '#src/libraries/mfa.js';
import {
  isMfaRequiredByUser,
  isNoSkipMfaPolicy,
  isPromptOnlyAtSignInPolicy,
} from '#src/libraries/sign-in-experience/mfa-policy.js';
import { generateBackupCodes } from '#src/libraries/verification-helpers/backup-code-validation.js';
import { type WithInteractionDetailsContext } from '#src/middleware/koa-interaction-details.js';
import type TenantContext from '#src/tenants/TenantContext.js';
import assertThat from '#src/utils/assert-that.js';

import { type WithInteractionSieContext } from '../middleware/koa-interaction-sie.js';
import {
  type AccountVerifiedInteractionResult,
  type VerifiedInteractionResult,
  type VerifiedRegisterInteractionResult,
  type VerifiedSignInInteractionResult,
} from '../types/index.js';
import { storeInteractionResult } from '../utils/interaction.js';

const filterSupportedMfaVerifications = (mfaVerifications: MfaVerification[]) =>
  mfaVerifications.filter(({ type }) => !isVerificationCodeMfaFactor(type));

export const verifyBindMfa = async (
  tenant: TenantContext,
  interaction: VerifiedSignInInteractionResult | VerifiedRegisterInteractionResult
): Promise<VerifiedInteractionResult> => {
  const { bindMfas = [], event } = interaction;

  if (bindMfas.length === 0 || event !== InteractionEvent.SignIn) {
    return interaction;
  }

  const totp = bindMfas.find(({ type }) => type === MfaFactor.TOTP);

  if (totp) {
    const { accountId } = interaction;
    const { mfaVerifications } = await tenant.queries.users.findUserById(accountId);

    // A user can only bind one TOTP factor
    assertThat(
      mfaVerifications.every(({ type }) => type !== MfaFactor.TOTP),
      new RequestError({
        code: 'user.totp_already_in_use',
        status: 422,
      })
    );
  }

  return interaction;
};

export const verifyMfa = async (
  ctx: WithInteractionSieContext,
  tenant: TenantContext,
  interaction: AccountVerifiedInteractionResult
): Promise<AccountVerifiedInteractionResult> => {
  const {
    signInExperience: {
      mfa: { factors, policy },
    },
  } = ctx;
  const { accountId, verifiedMfa, bindMfas = [] } = interaction;

  const user = await tenant.queries.users.findUserById(accountId);
  const { mfaVerifications, logtoConfig } = user;
  const availableUserVerifications = filterSupportedMfaVerifications(mfaVerifications)
    .filter((verification) => {
      // Only allow MFA that is configured in sign-in experience
      if (!factors.includes(verification.type)) {
        return false;
      }

      if (verification.type !== MfaFactor.BackupCode) {
        return true;
      }

      // Skip backup code if it is used
      return verification.codes.some((code) => !code.usedAt);
    })
    .reduce<MfaVerification[]>((factors, verification) => {
      // Ingnore duplicated verification
      if (factors.some(({ type }) => type === verification.type)) {
        return factors;
      }

      return [...factors, verification];
    }, [])
    .slice()
    .sort((factorA, factorB) => {
      // Sort by last used time, the latest used factor is the first one, backup code is always the last one
      if (factorA.type === MfaFactor.BackupCode) {
        return 1;
      }

      if (factorB.type === MfaFactor.BackupCode) {
        return -1;
      }

      return (
        new Date(factorB.lastUsedAt ?? 0).getTime() - new Date(factorA.lastUsedAt ?? 0).getTime()
      );
    });

  // Email and phone code factors count here although this API cannot verify them; a user whose
  // only factors are email or phone codes has to complete MFA through the Experience API.
  const enabledFactors = getAllUserEnabledMfaVerifications(ctx.signInExperience.mfa, user);

  if (enabledFactors.length > 0) {
    const mfaData = userMfaDataGuard.safeParse(logtoConfig[userMfaDataKey]);
    const skipMfaOnSignIn = mfaData.success ? mfaData.data.skipMfaOnSignIn : undefined;
    const canSkipMfa =
      skipMfaOnSignIn &&
      // Skipping MFA on sign-in does not allow adding a factor without verifying an existing one
      bindMfas.length === 0 &&
      !isNoSkipMfaPolicy(policy) &&
      !(await isMfaRequiredByUser(tenant.queries, ctx.signInExperience.mfa, {
        id: accountId,
        logtoConfig,
      }));

    assertThat(
      Boolean(canSkipMfa) || mfaVerifications.some(({ id }) => id === verifiedMfa?.id),
      new RequestError(
        {
          code: 'session.mfa.require_mfa_verification',
          status: 403,
        },
        {
          // Code factors go last so that any factor this API can verify is listed first.
          availableFactors: [
            ...availableUserVerifications.map(({ type }) => type),
            ...enabledFactors.filter((factor) => isVerificationCodeMfaFactor(factor)),
          ],
        }
      )
    );
  }

  return interaction;
};

/**
 * Check if the user has skipped MFA binding
 */
const isMfaSkipped = (logtoConfig: JsonObject): boolean => {
  const parsed = userMfaDataGuard.safeParse(logtoConfig[userMfaDataKey]);
  return parsed.success ? parsed.data.skipped === true : false;
};

export const validateMandatoryBindMfa = async (
  tenant: TenantContext,
  ctx: Context & WithInteractionSieContext & WithInteractionDetailsContext,
  interaction: VerifiedSignInInteractionResult | VerifiedRegisterInteractionResult
): Promise<VerifiedInteractionResult> => {
  const {
    mfa: { policy, factors },
  } = ctx.signInExperience;
  const { event, bindMfas } = interaction;
  const availableFactors = factors.filter((factor) => factor !== MfaFactor.BackupCode);

  // No available MFA, or no prompt policy, skip check
  if (availableFactors.length === 0 || policy === MfaPolicy.NoPrompt) {
    return interaction;
  }

  // If the policy is not mandatory and the user has skipped MFA (in the current interaction), skip check
  const { mfaSkipped } = interaction;
  if (!isNoSkipMfaPolicy(policy) && mfaSkipped) {
    return interaction;
  }

  // If the policy is prompt only at sign-in, and the event is register, skip check
  if (interaction.event === InteractionEvent.Register && isPromptOnlyAtSignInPolicy(policy)) {
    return interaction;
  }

  const hasFactorInBind = Boolean(
    bindMfas &&
      availableFactors.some((factor) => bindMfas.some((bindMfa) => bindMfa.type === factor))
  );

  if (hasFactorInBind) {
    return interaction;
  }

  if (event === InteractionEvent.SignIn) {
    const { accountId } = interaction;
    const { mfaVerifications, logtoConfig } = await tenant.queries.users.findUserById(accountId);

    // If the policy is not mandatory and the user has skipped MFA (not in the current interaction), skip check
    if (!isNoSkipMfaPolicy(policy) && isMfaSkipped(logtoConfig)) {
      return interaction;
    }

    // If the user has linked currently available MFA before
    const hasFactorInUser = availableFactors.some((factor) =>
      filterSupportedMfaVerifications(mfaVerifications).some(({ type }) => type === factor)
    );

    // MFA is bound in current interaction or MFA is bound before, skip check
    if (hasFactorInUser) {
      return interaction;
    }
  }

  throw new RequestError(
    {
      code: 'user.missing_mfa',
      status: 422,
    },
    isNoSkipMfaPolicy(policy) ? { availableFactors } : { availableFactors, skippable: true }
  );
};

/**
 * Check if backup code is configured, if backup code is enabled in sign-in experience,
 * and at least one MFA is configured, then backup code is required.
 */
export const validateBindMfaBackupCode = async (
  tenant: TenantContext,
  ctx: Context & WithInteractionSieContext & WithInteractionDetailsContext,
  interaction: VerifiedSignInInteractionResult | VerifiedRegisterInteractionResult,
  provider: Provider
): Promise<VerifiedInteractionResult> => {
  const {
    mfa: { factors },
  } = ctx.signInExperience;
  const { bindMfas = [], event } = interaction;

  if (
    !factors.includes(MfaFactor.BackupCode) ||
    bindMfas.some(({ type }) => type === MfaFactor.BackupCode)
  ) {
    return interaction;
  }

  // Skip check if there is no other MFA
  if (
    event === InteractionEvent.Register &&
    !bindMfas.some(({ type }) => type !== MfaFactor.BackupCode)
  ) {
    return interaction;
  }

  if (event === InteractionEvent.SignIn) {
    const { accountId } = interaction;
    const { mfaVerifications } = await tenant.queries.users.findUserById(accountId);
    const supportedVerifications = filterSupportedMfaVerifications(mfaVerifications);

    // Skip check if there is no new MFA and there is no existing MFA configured
    if (
      !bindMfas.some(({ type }) => type !== MfaFactor.BackupCode) &&
      !supportedVerifications.some(({ type }) => type !== MfaFactor.BackupCode)
    ) {
      return interaction;
    }

    if (
      supportedVerifications.some((verification) => {
        return (
          verification.type === MfaFactor.BackupCode &&
          verification.codes.some((code) => !code.usedAt)
        );
      })
    ) {
      // Skip check if there is a backup code that is not used
      return interaction;
    }
  }

  const codes = generateBackupCodes();

  await storeInteractionResult(
    {
      pendingMfa: { type: MfaFactor.BackupCode, codes },
    },
    ctx,
    provider,
    true
  );

  throw new RequestError(
    {
      code: 'session.mfa.backup_code_required',
    },
    // Send backup codes to client, so that user can download them; `type` lets audit logs mask them
    { type: MfaFactor.BackupCode, codes }
  );
};
/* eslint-enable complexity */

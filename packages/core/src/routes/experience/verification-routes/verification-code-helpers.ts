import {
  InteractionEvent,
  LogResult,
  MfaFactor,
  SentinelActivityAction,
  SignInIdentifier,
  type VerificationCodeIdentifier,
  VerificationType,
  type Sentinel,
} from '@logto/schemas';
import { Action } from '@logto/schemas/lib/types/log/interaction.js';

import RequestError from '#src/errors/RequestError/index.js';
import { getAllUserEnabledMfaVerifications } from '#src/libraries/mfa.js';
import { type PasscodeLibrary } from '#src/libraries/passcode.js';
import { type LogContext } from '#src/middleware/koa-audit-log.js';
import { buildMessageRateGuard, withMessageRateGuard } from '#src/sentinel/message-rate-guard.js';
import type Libraries from '#src/tenants/Libraries.js';
import type Queries from '#src/tenants/Queries.js';
import { getLogtoCookie } from '#src/utils/cookie.js';
import { sanitizeError } from '#src/utils/sanitize-error.js';

import type ExperienceInteraction from '../classes/experience-interaction.js';
import { withSentinel } from '../classes/libraries/sentinel-guard.js';
import { codeVerificationIdentifierRecordTypeMap } from '../classes/utils.js';
import type {
  EmailCodeVerification,
  PhoneCodeVerification,
  MfaEmailCodeVerification,
  MfaPhoneCodeVerification,
} from '../classes/verifications/code-verification.js';
import { type ExperienceInteractionRouterContext } from '../types.js';

type CodeVerificationRecord =
  | EmailCodeVerification
  | PhoneCodeVerification
  | MfaEmailCodeVerification
  | MfaPhoneCodeVerification;

const createVerificationCodeAuditLog = (
  { createLog }: LogContext,
  { interactionEvent }: ExperienceInteraction,
  identifier: VerificationCodeIdentifier,
  action: Action
) => {
  const verificationType = codeVerificationIdentifierRecordTypeMap[identifier.type];

  return createLog(`Interaction.${interactionEvent}.Verification.${verificationType}.${action}`);
};

const buildVerificationCodeTemplateContext = async (
  passcodeLibrary: PasscodeLibrary,
  ctx: ExperienceInteractionRouterContext,
  { type }: VerificationCodeIdentifier
) => {
  // Build extra context for email verification only
  if (type !== SignInIdentifier.Email) {
    return {};
  }

  const { appId: applicationId, organizationId } = getLogtoCookie(ctx);

  return passcodeLibrary.buildVerificationCodeContext(
    {
      applicationId,
      organizationId,
    },
    ctx
  );
};

type SendCodeParams = {
  identifier: VerificationCodeIdentifier;
  interactionEvent?: InteractionEvent;
  createVerificationRecord: () => CodeVerificationRecord;
  libraries: Libraries;
  queries: Queries;
  ctx: ExperienceInteractionRouterContext;
};

/** Whether a user exists with the given identifier (email or phone). */
const hasUserWithIdentifier = async (
  queries: Queries,
  identifier: VerificationCodeIdentifier
): Promise<boolean> => {
  const { type, value } = identifier;

  if (type === SignInIdentifier.Email) {
    return queries.users.hasUserWithEmail(value);
  }

  return queries.users.hasUserWithNormalizedPhone(value);
};

/**
 * Whether the flow creates the passcode record but suppresses delivery when no user owns the
 * identifier, because such a recipient has no legitimate reason to receive a code
 * (anti-enumeration / anti-spam). The record is still created, so a later verify returns
 * `code_mismatch`, not `not_found`. Two cases:
 *
 * - Forgot-password (always on).
 * - Sign-in from an unidentified session when registration is disabled; identified sessions always
 *   deliver, and so does a code for the subject of the interaction, whose identifier is known to
 *   exist.
 */
const canSkipDelivery = async (
  experienceInteraction: ExperienceInteraction,
  { userId }: CodeVerificationRecord,
  interactionEvent?: InteractionEvent
): Promise<boolean> => {
  if (interactionEvent === InteractionEvent.ForgotPassword) {
    return true;
  }

  return (
    interactionEvent === InteractionEvent.SignIn &&
    !experienceInteraction.identifiedUserId &&
    !userId &&
    experienceInteraction.signInExperienceValidator.isRegistrationDisabled()
  );
};

/**
 * Shared logic for sending verification codes (both regular and MFA flows)
 * @internal
 */
export const sendCode = async ({
  identifier,
  interactionEvent,
  createVerificationRecord,
  libraries,
  queries,
  ctx,
}: SendCodeParams): Promise<{ verificationId: string }> => {
  const { experienceInteraction } = ctx;

  const log = createVerificationCodeAuditLog(ctx, experienceInteraction, identifier, Action.Create);

  log.append({
    payload: {
      identifier,
      ...(interactionEvent && { interactionEvent }),
    },
  });

  const codeVerification = createVerificationRecord();

  // Pre-validate email against blocklist for registration
  if (
    interactionEvent === InteractionEvent.Register &&
    identifier.type === SignInIdentifier.Email
  ) {
    await experienceInteraction.signInExperienceValidator.guardEmailBlocklist(codeVerification);
  }

  const hidesRegistration = await canSkipDelivery(
    experienceInteraction,
    codeVerification,
    interactionEvent
  );
  const skipDelivery = hidesRegistration && !(await hasUserWithIdentifier(queries, identifier));

  const payload = skipDelivery
    ? undefined
    : {
        ...ctx.emailI18n,
        ...(await buildVerificationCodeTemplateContext(libraries.passcodes, ctx, identifier)),
        /** The client IP address for rate limiting and fraud detection. */
        ...(ctx.request.ip && { ip: ctx.request.ip }),
      };

  // A recipient that is not known to exist can be probed by mixing flows: a provider's per-number
  // cap may be lower than Core's, so a registered number can be refused before Core's guard. Hide
  // the refusal whenever the code is not for a known user; the audit log is the only place that
  // shows it.
  const onRefused = (error: unknown) => {
    log.append({
      result: LogResult.Error,
      error: { message: String(sanitizeError(error)) },
    });
  };

  // Send verification code. When delivery is skipped (see `canSkipDelivery`) the passcode record is
  // still created but nothing is sent.
  const send = async () =>
    codeVerification.sendVerificationCode(payload, {
      skipDelivery,
      ...(!codeVerification.userId && { onRefused }),
    });

  const messageRateLimit = {
    action: SentinelActivityAction.VerificationCodeSend,
    recipient: identifier.value,
  };

  // The rate guard runs even for suppressed and refused sends: both must still count toward the
  // per-recipient cap, otherwise an unknown recipient never hits 429 while a registered one does —
  // leaking registration status (account enumeration) and defeating the point of suppression.
  const { isTestIdentifier } = await withMessageRateGuard(
    await buildMessageRateGuard(queries),
    {
      ...messageRateLimit,
      onRateLimited: () => {
        ctx.appendExceptionHookContext('Message.RateLimited', messageRateLimit);
      },
    },
    send
  );

  if (isTestIdentifier) {
    log.append({ isTestIdentifier });
  }

  // Save state
  experienceInteraction.setVerificationRecord(codeVerification);
  await experienceInteraction.save();

  return {
    verificationId: codeVerification.id,
  };
};

type VerifyCodeParams = {
  verificationId: string;
  code: string;
  identifier: VerificationCodeIdentifier;
  verificationType:
    | VerificationType.EmailVerificationCode
    | VerificationType.PhoneVerificationCode
    | VerificationType.MfaEmailVerificationCode
    | VerificationType.MfaPhoneVerificationCode;
  sentinel: Sentinel;
  queries: Queries;
  ctx: ExperienceInteractionRouterContext;
};

/**
 * Shared logic for verifying codes (both regular and MFA flows)
 * @internal
 */
export const verifyCode = async ({
  verificationId,
  code,
  identifier,
  verificationType,
  sentinel,
  queries,
  ctx,
}: VerifyCodeParams): Promise<{ verificationId: string }> => {
  const { experienceInteraction } = ctx;

  // Create audit log
  const log = createVerificationCodeAuditLog(ctx, experienceInteraction, identifier, Action.Submit);

  log.append({
    payload: {
      identifier,
      verificationId,
      code,
    },
  });

  // Get verification record - the type system ensures this is a code verification record
  // because verificationType is constrained to code verification types
  const codeVerificationRecord = experienceInteraction.getVerificationRecordByTypeAndId(
    verificationType,
    verificationId
  );

  // Verify with sentinel protection
  // The verify method is guaranteed to exist because verificationType is constrained
  // to code verification types (Email, Phone, MfaEmail, MfaPhone)
  await withSentinel(
    {
      ctx,
      sentinel,
      queries,
      action: SentinelActivityAction.VerificationCode,
      identifier,
      payload: {
        event: experienceInteraction.interactionEvent,
        verificationId: codeVerificationRecord.id,
      },
    },
    codeVerificationRecord.verify(identifier, code)
  );

  // For an MFA challenge, verifying is the use: record the `mfa` proof here. A primary email /
  // phone code is consumed later, by identification or by a profile bind, which records its proof.
  if (
    verificationType === VerificationType.MfaEmailVerificationCode ||
    verificationType === VerificationType.MfaPhoneVerificationCode
  ) {
    experienceInteraction.consumeForMfa(verificationType, codeVerificationRecord.id);
  }

  // Save state
  await experienceInteraction.save();

  return {
    verificationId: codeVerificationRecord.id,
  };
};

type GetMfaIdentifierParams = {
  identifierType: SignInIdentifier.Email | SignInIdentifier.Phone;
  experienceInteraction: ExperienceInteraction;
  queries: Queries;
};

/**
 * Helper to get MFA identifier from user profile. The factor must be enabled in the sign-in
 * experience: otherwise a sign-in could request a second code for the very contact that already
 * identified the user, which is a second proof of the same factor and not a second factor.
 *
 * The user must also have the factor by the shared MFA rule: in explicit enrollment mode, an email
 * or phone the user did not enroll is not an MFA factor, and verifying a code sent to it would
 * record an `mfa` proof toward a requested ACR.
 * @internal
 */
export const getMfaIdentifier = async ({
  identifierType,
  experienceInteraction,
  queries,
}: GetMfaIdentifierParams): Promise<VerificationCodeIdentifier> => {
  if (!experienceInteraction.subjectUserId) {
    throw new RequestError({
      code: 'session.identifier_not_found',
      status: 400,
    });
  }

  const mfaSettings = await experienceInteraction.signInExperienceValidator.getMfaSettings();
  const factor =
    identifierType === SignInIdentifier.Email
      ? MfaFactor.EmailVerificationCode
      : MfaFactor.PhoneVerificationCode;

  if (!mfaSettings.factors.includes(factor)) {
    throw new RequestError({
      code: 'session.mfa.mfa_factor_not_enabled',
      status: 400,
    });
  }

  const user = await queries.users.findUserById(experienceInteraction.subjectUserId);
  const identifierValue =
    identifierType === SignInIdentifier.Email ? user.primaryEmail : user.primaryPhone;

  if (!identifierValue) {
    throw new RequestError({
      code: 'session.mfa.mfa_factor_not_enabled',
      status: 400,
    });
  }

  if (!getAllUserEnabledMfaVerifications(mfaSettings, user).includes(factor)) {
    throw new RequestError({
      code: 'session.mfa.mfa_factor_not_enrolled',
      status: 400,
    });
  }

  return {
    type: identifierType,
    value: identifierValue,
  };
};

/**
 * Helper to determine MFA verification type based on identifier type
 * @internal
 */
export const getMfaVerificationType = (
  identifierType: SignInIdentifier.Email | SignInIdentifier.Phone
): VerificationType.MfaEmailVerificationCode | VerificationType.MfaPhoneVerificationCode => {
  return identifierType === SignInIdentifier.Email
    ? VerificationType.MfaEmailVerificationCode
    : VerificationType.MfaPhoneVerificationCode;
};

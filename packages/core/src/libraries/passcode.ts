import { appInsights } from '@logto/app-insights/node';
import type { SendMessagePayload, TemplateType } from '@logto/connector-kit';
import { templateTypeGuard, ConnectorError, ConnectorErrorCodes } from '@logto/connector-kit';
import { withTimeout } from '@logto/job-queue';
import {
  buildBuiltInApplicationDataForTenant,
  defaultVerificationCodePolicy,
  isBuiltInApplicationId,
  type Passcode,
  type User,
} from '@logto/schemas';
import { conditional } from '@silverhand/essentials';
import { customAlphabet, nanoid } from 'nanoid';

import { EnvSet } from '#src/env-set/index.js';
import RequestError from '#src/errors/RequestError/index.js';
import type { ConnectorLibrary } from '#src/libraries/connector.js';
import { type WithLogContext } from '#src/middleware/koa-audit-log.js';
import type Queries from '#src/tenants/Queries.js';
import {
  buildApplicationContextInfo,
  buildOrganizationContextInfo,
  buildUserContextInfo,
} from '#src/utils/connectors/extra-information.js';
import { ConnectorType, type VerificationCodeContextInfo } from '#src/utils/connectors/types.js';
import { unknownConsole } from '#src/utils/console.js';
import { buildAppInsightsTelemetry } from '#src/utils/request.js';
import { sanitizeError } from '#src/utils/sanitize-error.js';

import { createTestIdentifierLibrary } from './test-identifier.js';

export const passcodeLength = 6;
const randomCode = customAlphabet('1234567890', passcodeLength);

/** @deprecated Use tenant-level verification code policy instead. Kept for backward compatibility in tests. */
export const passcodeExpiration = 10 * 60 * 1000; // 10 minutes.
/** @deprecated Use tenant-level verification code policy instead. Kept for backward compatibility in tests. */
export const passcodeMaxTryCount = 10;

/**
 * How long to wait for a connector to check a code. It is shorter than the 10-second request timeout
 * of the sign-in page, so that users see the actual error. A service behind the connector must give
 * up on its own provider even earlier.
 */
export const managedVerificationCheckTimeout = 8 * 1000; // 8 seconds.

export type PasscodeLibrary = ReturnType<typeof createPasscodeLibrary>;

export type SendPasscodeContextPayload = Pick<SendMessagePayload, 'locale' | 'uiLocales'> &
  VerificationCodeContextInfo & {
    /** The client IP address for rate limiting and fraud detection. */
    ip?: string;
  };

export type SendPasscodeOptions = {
  /**
   * Handles a send that a managed connector refused, instead of throwing its error. The passcode
   * then stays without a verification reference, like one whose delivery is skipped.
   */
  onRefused?: (error: ConnectorError) => void;
};

const isSendRefused = (error: unknown): error is ConnectorError =>
  error instanceof ConnectorError &&
  (error.code === ConnectorErrorCodes.UsageLimitExceeded ||
    error.code === ConnectorErrorCodes.RateLimitExceeded);

const handleSendRefusal = async <T>(
  send: () => Promise<T>,
  { onRefused }: SendPasscodeOptions
): Promise<T | undefined> => {
  try {
    return await send();
  } catch (error: unknown) {
    if (!onRefused || !isSendRefused(error)) {
      throw error;
    }

    onRefused(error);
  }
};

const resolveTemplateType = (type: string) => {
  const messageTypeResult = templateTypeGuard.safeParse(type);

  if (!messageTypeResult.success) {
    throw new ConnectorError(ConnectorErrorCodes.InvalidConfig);
  }

  return messageTypeResult.data;
};

export const createPasscodeLibrary = (queries: Queries, connectorLibrary: ConnectorLibrary) => {
  const {
    consumePasscode,
    deletePasscodesByIds,
    findUnconsumedPasscodeByJtiAndType,
    findUnconsumedPasscodesByJtiAndType,
    findUnconsumedPasscodeByIdentifierAndType,
    findUnconsumedPasscodesByIdentifierAndType,
    increasePasscodeTryCount,
    insertPasscode,
    clearPasscodeCode,
    setPasscodeVerificationReference,
  } = queries.passcodes;
  const { getLogtoConnectors, getMessageConnector } = connectorLibrary;
  const { findFixedCode } = createTestIdentifierLibrary(queries);

  /**
   * Get the limits of a passcode without a verification reference. If the enabled SMS connector is
   * managed, its limits apply to every phone passcode. Otherwise, a skipped or refused send would
   * expire or run out of attempts at a different time than a delivered one, and reveal whether the
   * phone number is registered.
   */
  const getLocalLimits = async ({ phone }: Passcode) => {
    // Built-in SMS service
    if (EnvSet.values.isDevFeaturesEnabled && phone) {
      const connectors = await getLogtoConnectors();
      const connector = connectors.find(({ type }) => type === ConnectorType.Sms);

      if (connector && 'managedVerification' in connector) {
        return connector.managedVerification.limits;
      }
    }

    const { verificationCodePolicy } =
      await queries.signInExperiences.findDefaultSignInExperience();

    return { ...defaultVerificationCodePolicy, ...verificationCodePolicy };
  };

  /**
   * Get the limits and the check of the connector that sent the code, which may no longer be the
   * enabled one. Returns `undefined` if Logto generated the code.
   */
  const getManagedVerification = async ({
    phone,
    connectorId,
    verificationReference,
  }: Passcode) => {
    if (!phone || !verificationReference) {
      return;
    }

    const connectors = await getLogtoConnectors();
    const connector = connectors.find(({ dbEntry }) => dbEntry.id === connectorId);

    if (!connector || !('managedVerification' in connector)) {
      throw new RequestError('verification_code.not_found');
    }

    const { managedVerification } = connector;

    return {
      limits: managedVerification.limits,
      isApproved: async (code: string) => {
        try {
          const result = await withTimeout(
            managedVerification.check({ to: phone, code, reference: verificationReference }),
            managedVerificationCheckTimeout,
            'Timed out checking the verification code.'
          );

          return result === 'approved';
        } catch (error: unknown) {
          const safeError = sanitizeError(error);
          unknownConsole.error('Failed to check a managed verification code:', safeError);
          void appInsights.trackException(safeError, {
            properties: { operation: 'checkManagedVerification' },
          });

          throw new RequestError({ code: 'verification_code.provider_unavailable', status: 502 });
        }
      },
    };
  };

  const createPasscode = async (
    jti: string | undefined,
    type: TemplateType,
    payload: { phone: string } | { email: string },
    { skipCode }: { skipCode?: boolean } = {}
  ) => {
    // Disable existing passcodes.
    const passcodes = jti
      ? // Session based flows. E.g. SignIn, Register, etc.
        await findUnconsumedPasscodesByJtiAndType(jti, type)
      : // Generic flow. E.g. Triggered by management API
        await findUnconsumedPasscodesByIdentifierAndType({ type, ...payload });

    if (passcodes.length > 0) {
      await deletePasscodesByIds(passcodes.map(({ id }) => id));
    }

    const fixedCode = skipCode
      ? undefined
      : await findFixedCode(type, 'email' in payload ? payload.email : payload.phone);

    const passcode = await insertPasscode({
      id: nanoid(),
      interactionJti: jti,
      type,
      code: skipCode ? null : (fixedCode ?? randomCode()),
      ...payload,
    });

    return { ...passcode, isTestIdentifier: fixedCode !== undefined };
  };

  /**
   *
   * @param passcode The passcode object being sent, as returned by `createPasscode`. It is not delivered if it has a fixed code.
   * @param {SendPasscodeContextPayload} contextPayload The extra context information for the verification code email template.
   */
  const sendPasscode = async (
    passcode: Passcode & { isTestIdentifier?: boolean },
    contextPayload?: SendPasscodeContextPayload,
    options: SendPasscodeOptions = {}
  ) => {
    const emailOrPhone = passcode.email ?? passcode.phone;

    if (!emailOrPhone) {
      throw new RequestError('verification_code.phone_email_empty');
    }

    const templateType = resolveTemplateType(passcode.type);
    const expectType = passcode.phone ? ConnectorType.Sms : ConnectorType.Email;
    const connector = await getMessageConnector(expectType);
    const { dbEntry, metadata } = connector;

    // Keep the local code and skip delivery, even if the connector is managed.
    if (passcode.isTestIdentifier) {
      return { dbEntry, metadata, response: undefined, isTestIdentifier: true };
    }

    const { ip, ...payloadContext } = contextPayload ?? {};
    const message = { to: emailOrPhone, type: templateType, ...(ip && { ip }) };

    // Built-in SMS service
    if (EnvSet.values.isDevFeaturesEnabled && 'managedVerification' in connector) {
      // Clear the code before sending so a failed send leaves no code that can match.
      await clearPasscodeCode(passcode.id);

      const { managedVerification } = connector;
      const response = await handleSendRefusal(async () => {
        const result = await managedVerification.send({ ...message, payload: payloadContext });
        await setPasscodeVerificationReference(passcode.id, dbEntry.id, result.reference);

        return result;
      }, options);

      return { dbEntry, metadata, response, isTestIdentifier: false };
    }

    if (!('sendMessage' in connector)) {
      throw new ConnectorError(ConnectorErrorCodes.NotImplemented);
    }

    const response = await connector.sendMessage({
      ...message,
      payload: {
        code: passcode.code ?? undefined,
        ...payloadContext,
      },
    });

    return { dbEntry, metadata, response, isTestIdentifier: false };
  };

  // eslint-disable-next-line complexity
  const verifyPasscode = async (
    jti: string | undefined,
    type: TemplateType,
    code: string,
    payload: { phone: string } | { email: string }
  ): Promise<void> => {
    const findPasscode = async () =>
      jti
        ? // Session based flows. E.g. SignIn, Register, etc.
          findUnconsumedPasscodeByJtiAndType(jti, type)
        : // Generic flow. E.g. Triggered by management API
          findUnconsumedPasscodeByIdentifierAndType({ type, ...payload });

    const passcode = await findPasscode();

    if (!passcode) {
      throw new RequestError('verification_code.not_found');
    }

    if ('phone' in payload && passcode.phone !== payload.phone) {
      throw new RequestError('verification_code.phone_mismatch');
    }

    if ('email' in payload && passcode.email !== payload.email) {
      throw new RequestError('verification_code.email_mismatch');
    }

    const managedVerification = await getManagedVerification(passcode);
    const { expirationDuration, maxRetryAttempts } =
      managedVerification?.limits ?? (await getLocalLimits(passcode));

    if (passcode.createdAt + expirationDuration * 1000 < Date.now()) {
      throw new RequestError('verification_code.expired');
    }

    const attemptedPasscode = await increasePasscodeTryCount(passcode.id, maxRetryAttempts);

    if (!attemptedPasscode) {
      // The write also refuses a code consumed or replaced since it was read, so only a code that
      // is still unconsumed has reached the retry limit.
      const currentPasscode = await findPasscode();
      throw new RequestError(
        currentPasscode?.id === passcode.id
          ? 'verification_code.exceed_max_try'
          : 'verification_code.not_found'
      );
    }

    const isApproved = managedVerification
      ? await managedVerification.isApproved(code)
      : passcode.code !== null && code === passcode.code;

    if (!isApproved) {
      throw new RequestError('verification_code.code_mismatch');
    }

    const consumedPasscode = await consumePasscode(passcode.id);

    if (!consumedPasscode) {
      throw new RequestError('verification_code.not_found');
    }
  };

  /**
   * Build the context information for the verification code email template.
   * The context data may vary depending on the context of the verification code request.
   */
  // eslint-disable-next-line complexity
  const buildVerificationCodeContext = async (
    {
      applicationId,
      organizationId,
      userId,
      user,
    }: {
      applicationId?: string;
      organizationId?: string;
      userId?: string;
      /*
       * If available in the request context, directly providing the user object
       * is more efficient than providing the userId.
       */
      user?: User;
    },
    ctx?: WithLogContext
  ): Promise<VerificationCodeContextInfo> => {
    try {
      const [application, applicationSignInExperience, organization, userData] = await Promise.all([
        applicationId
          ? isBuiltInApplicationId(applicationId)
            ? Promise.resolve(buildBuiltInApplicationDataForTenant('', applicationId))
            : queries.applications.findApplicationById(applicationId)
          : undefined,
        applicationId
          ? queries.applicationSignInExperiences.safeFindSignInExperienceByApplicationId(
              applicationId
            )
          : undefined,
        organizationId ? queries.organizations.findById(organizationId) : undefined,
        user ?? (userId ? queries.users.findUserById(userId) : undefined),
      ]);

      return {
        ...conditional(
          application && {
            application: buildApplicationContextInfo(application, applicationSignInExperience),
          }
        ),
        ...conditional(
          organization && { organization: buildOrganizationContextInfo(organization) }
        ),
        ...conditional(userData && { user: buildUserContextInfo(userData) }),
      };
    } catch (error: unknown) {
      void appInsights.trackException(error, ctx ? buildAppInsightsTelemetry(ctx) : undefined);

      // Should not block the verification code sending if the context information is not available.
      return {};
    }
  };

  return { createPasscode, sendPasscode, verifyPasscode, buildVerificationCodeContext };
};

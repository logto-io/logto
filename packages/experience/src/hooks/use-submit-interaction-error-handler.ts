import { cond } from '@silverhand/essentials';
import { useMemo } from 'react';

import { stepUpRoutes } from '@/constants/step-up';
import { type ContinueFlowInteractionEvent } from '@/types';

import useEmailBlockedErrorHandler from './use-email-blocked-error-handler';
import { type ErrorHandlers } from './use-error-handler';
import useMfaErrorHandler, {
  type Options as UseMfaVerificationErrorHandlerOptions,
} from './use-mfa-error-handler';
import useMissingPasskeyErrorHandler from './use-missing-passkey-error-handler';
import useNavigateWithPreservedSearchParams from './use-navigate-with-preserved-search-params';
import useRegistrationDeniedErrorHandler from './use-registration-denied-error-handler';
import useRequiredProfileErrorHandler, {
  type Options as UseRequiredProfileErrorHandlerOptions,
} from './use-required-profile-error-handler';
import useStepUpContext from './use-step-up-context';
import useStepUpErrorHandler from './use-step-up-error-handler';
import useTrustedDeviceOptInErrorHandler from './use-trusted-device-opt-in-error-handler';

type Options = Omit<UseRequiredProfileErrorHandlerOptions, 'interactionEvent'> &
  UseMfaVerificationErrorHandlerOptions & {
    /** Callback after dismissing blocking alerts (email blocked or registration denied). */
    readonly onBlocked?: () => void;
  };

/**
 * Error handlers for sign-in and registration interaction submissions.
 * Handles both profile completion and MFA verification requirements.
 *
 * Flow:
 * - Sign-in: Profile completion and MFA verification are triggered during interaction submission
 * - Register: Profile completion is triggered during user creation (identification phase)
 */
const useSubmitInteractionErrorHandler = (
  /**
   * Current interaction event 'SignIn' or 'Register'.
   * This value is passed to the profile fulfillment flow
   * when additional user profile information is required.
   */
  interactionEvent: ContinueFlowInteractionEvent,
  { replace, onBlocked, ...rest }: Options = {}
): ErrorHandlers => {
  const navigate = useNavigateWithPreservedSearchParams();
  const requiredProfileErrorHandler = useRequiredProfileErrorHandler({
    replace,
    interactionEvent,
    ...rest,
  });
  const mfaErrorHandler = useMfaErrorHandler({ replace });
  const emailBlockedErrorHandler = useEmailBlockedErrorHandler({ onConfirm: onBlocked });
  const registrationDeniedErrorHandler = useRegistrationDeniedErrorHandler({
    onConfirm: onBlocked,
  });
  const passkeySignInErrorHandler = useMissingPasskeyErrorHandler(interactionEvent);
  const trustedDeviceOptInErrorHandler = useTrustedDeviceOptInErrorHandler(interactionEvent);
  const { isPureStepUp } = useStepUpContext();
  const stepUpErrorHandlers = useStepUpErrorHandler();

  return useMemo(
    () => ({
      ...(isPureStepUp
        ? stepUpErrorHandlers
        : {
            ...requiredProfileErrorHandler,
            ...mfaErrorHandler,
            ...emailBlockedErrorHandler,
            ...registrationDeniedErrorHandler,
            ...cond(passkeySignInErrorHandler),
            ...trustedDeviceOptInErrorHandler,
          }),
      /**
       * A sign-in with requested ACR needs a first factor the user can verify. The error is only a
       * navigation signal: the step-up landing reads `availableMethods` and the masked identifiers
       * from `GET /experience/interaction` and forwards to the pinned-user first-factor page, so
       * the continuation is refresh-safe and carries nothing in `location.state`.
       */
      'session.step_up.require_verification': () => {
        void navigate(stepUpRoutes.landing, { replace: true });
      },
    }),
    [
      emailBlockedErrorHandler,
      isPureStepUp,
      mfaErrorHandler,
      navigate,
      passkeySignInErrorHandler,
      registrationDeniedErrorHandler,
      requiredProfileErrorHandler,
      stepUpErrorHandlers,
      trustedDeviceOptInErrorHandler,
    ]
  );
};

export default useSubmitInteractionErrorHandler;

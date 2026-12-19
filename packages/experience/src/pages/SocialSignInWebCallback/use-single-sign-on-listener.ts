import { AgreeToTermsPolicy, InteractionEvent, SignInMode, VerificationType } from '@logto/schemas';
import { useCallback, useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useSearchParams } from 'react-router-dom';

import { registerWithVerifiedIdentifier, signInWithSso } from '@/apis/experience';
import useApi from '@/hooks/use-api';
import useEmailBlockedErrorHandler from '@/hooks/use-email-blocked-error-handler';
import useErrorHandler from '@/hooks/use-error-handler';
import useGlobalRedirectTo from '@/hooks/use-global-redirect-to';
import useMfaErrorHandler from '@/hooks/use-mfa-error-handler';
import useNavigateToSignIn from '@/hooks/use-navigate-to-sign-in';
import useRedirectCallbackValidation from '@/hooks/use-redirect-callback-validation';
import useRegistrationDeniedErrorHandler from '@/hooks/use-registration-denied-error-handler';
import { useSieMethods } from '@/hooks/use-sie';
import useTerms from '@/hooks/use-terms';
import useTrustedDeviceOptInErrorHandler from '@/hooks/use-trusted-device-opt-in-error-handler';
import { parseQueryParameters } from '@/utils';

type SingleSignOnRegisterOptions = {
  /** Callback after dismissing blocking alerts (email blocked or registration denied). */
  readonly onBlocked?: () => void;
};

const useSingleSignOnRegister = ({ onBlocked }: SingleSignOnRegisterOptions = {}) => {
  const handleError = useErrorHandler();
  const emailBlockedErrorHandler = useEmailBlockedErrorHandler({ onConfirm: onBlocked });
  const registrationDeniedErrorHandler = useRegistrationDeniedErrorHandler({
    onConfirm: onBlocked,
  });
  const mfaErrorHandler = useMfaErrorHandler({ replace: true });
  const trustedDeviceOptInErrorHandler = useTrustedDeviceOptInErrorHandler(
    InteractionEvent.Register
  );

  const request = useApi(registerWithVerifiedIdentifier);
  const { termsValidation, agreeToTermsPolicy } = useTerms();
  const navigateToSignIn = useNavigateToSignIn();
  const redirectTo = useGlobalRedirectTo();

  return useCallback(
    async (verificationId: string) => {
      /**
       * Agree to terms and conditions first before proceeding
       * If the agreement policy is `Manual`, the user must agree to the terms to reach this step.
       * Therefore, skip the check for `Manual` policy.
       */
      if (agreeToTermsPolicy !== AgreeToTermsPolicy.Manual && !(await termsValidation())) {
        // Push the sign-in page to keep the current page in the history.
        navigateToSignIn(undefined, { replace: false });
        return;
      }

      const [error, result] = await request(verificationId);

      if (error) {
        await handleError(error, {
          ...emailBlockedErrorHandler,
          ...registrationDeniedErrorHandler,
          ...mfaErrorHandler,
          ...trustedDeviceOptInErrorHandler,
        });

        return;
      }

      if (result?.redirectTo) {
        await redirectTo(result.redirectTo);
      }
    },
    [
      agreeToTermsPolicy,
      emailBlockedErrorHandler,
      handleError,
      mfaErrorHandler,
      navigateToSignIn,
      registrationDeniedErrorHandler,
      redirectTo,
      request,
      termsValidation,
      trustedDeviceOptInErrorHandler,
    ]
  );
};

/**
 * Single Sign On authentication callback handler.
 *
 * @remark This hook is used by the Single Sign On authentication sign-in callback page.
 * Read the IdP parameters from the URL and call the Single Sign On authentication API.
 * Forked from @see `useSocialSignInListener`.
 * - SingleSignOn has different API endpoints.
 * - SingleSignOn has different error handling logic.
 */
const useSingleSignOnListener = (connectorId: string) => {
  const { t } = useTranslation();

  const [loading, setLoading] = useState(true);
  const [isConsumed, setIsConsumed] = useState(false);
  const [searchParameters, setSearchParameters] = useSearchParams();
  const redirectTo = useGlobalRedirectTo();
  const { signInMode } = useSieMethods();

  const { validateAndRestore } = useRedirectCallbackValidation({
    connectorId,
    flow: 'sso',
    verificationType: VerificationType.EnterpriseSso,
  });

  const handleError = useErrorHandler();
  const navigateToSignIn = useNavigateToSignIn();
  const mfaErrorHandler = useMfaErrorHandler({ replace: true });
  const trustedDeviceOptInErrorHandler = useTrustedDeviceOptInErrorHandler(InteractionEvent.SignIn);

  const singleSignOnAuthorizationRequest = useApi(signInWithSso);

  const registerSingleSignOnIdentity = useSingleSignOnRegister({
    onBlocked: navigateToSignIn,
  });

  const singleSignOnHandler = useCallback(
    async (connectorId: string, verificationId: string, data: Record<string, unknown>) => {
      const [error, result] = await singleSignOnAuthorizationRequest(connectorId, {
        verificationId,
        connectorData: {
          ...data,
          // For connector validation use
          redirectUri: `${window.location.origin}/callback/${connectorId}`,
        },
      });

      if (error) {
        setLoading(false);
        await handleError(error, {
          'user.sso_identity_not_exist': async (error) => {
            // Should not let user register new social account under sign-in only mode
            if (signInMode === SignInMode.SignIn) {
              navigateToSignIn(error.code, { toast: error.message });
              return;
            }

            await registerSingleSignOnIdentity(verificationId);
          },
          ...mfaErrorHandler,
          ...trustedDeviceOptInErrorHandler,
          // Redirect to sign-in page if error is not handled by the error handlers
          global: async (error) => {
            navigateToSignIn(error.code, { toast: error.message });
          },
        });
        return;
      }

      if (result?.redirectTo) {
        await redirectTo(result.redirectTo);
      }
    },
    [
      handleError,
      mfaErrorHandler,
      navigateToSignIn,
      redirectTo,
      registerSingleSignOnIdentity,
      signInMode,
      singleSignOnAuthorizationRequest,
      trustedDeviceOptInErrorHandler,
    ]
  );

  // Single Sign On Callback Handler
  useEffect(() => {
    if (isConsumed) {
      return;
    }

    setIsConsumed(true);

    const { state, ...rest } = parseQueryParameters(searchParameters);

    // Cleanup the search parameters once it's consumed
    setSearchParameters({}, { replace: true });

    const result = validateAndRestore(state);

    if (!result.valid) {
      navigateToSignIn(result.error, { toast: t(`error.${result.error}`) });
      return;
    }

    void singleSignOnHandler(connectorId, result.verificationId, rest);
  }, [
    connectorId,
    isConsumed,
    navigateToSignIn,
    searchParameters,
    setSearchParameters,
    singleSignOnHandler,
    t,
    validateAndRestore,
  ]);

  return { loading };
};

export default useSingleSignOnListener;

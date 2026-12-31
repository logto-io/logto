import { type SignInIdentifier } from '@logto/schemas';
import { useCallback, useMemo } from 'react';

import { verifyMfaByVerificationCode } from '@/apis/experience';
import useApi from '@/hooks/use-api';
import type { ErrorHandlers } from '@/hooks/use-error-handler';
import useErrorHandler from '@/hooks/use-error-handler';
import useGlobalRedirectTo from '@/hooks/use-global-redirect-to';
import useMfaSubmitErrorHandler from '@/hooks/use-mfa-submit-error-handler';

import useGeneralVerificationCodeErrorHandler from '../VerificationCode/use-general-verification-code-error-handler';

type UseMfaCodeVerificationResult = {
  errorMessage?: string;
  clearErrorMessage: () => void;
  onSubmit: (code: string) => Promise<void>;
};

const useMfaCodeVerification = (
  identifierType: SignInIdentifier.Email | SignInIdentifier.Phone,
  verificationId: string,
  errorCallback?: () => void,
  verifyCode: typeof verifyMfaByVerificationCode = verifyMfaByVerificationCode
): UseMfaCodeVerificationResult => {
  const asyncVerify = useApi(verifyCode);
  const handleError = useErrorHandler();
  const redirectTo = useGlobalRedirectTo();

  const { errorMessage, clearErrorMessage, generalVerificationCodeErrorHandlers } =
    useGeneralVerificationCodeErrorHandler();

  const submitInteractionErrorHandler = useMfaSubmitErrorHandler();

  const errorHandlers: ErrorHandlers = useMemo(
    () => ({
      ...generalVerificationCodeErrorHandlers,
      ...submitInteractionErrorHandler,
    }),
    [generalVerificationCodeErrorHandlers, submitInteractionErrorHandler]
  );

  const onSubmit = useCallback(
    async (code: string) => {
      const [error, result] = await asyncVerify(verificationId, code, identifierType);

      if (error) {
        await handleError(error, errorHandlers);
        errorCallback?.();
        return;
      }

      if (result?.redirectTo) {
        await redirectTo(result.redirectTo);
      }
    },
    [
      asyncVerify,
      errorCallback,
      errorHandlers,
      handleError,
      identifierType,
      redirectTo,
      verificationId,
    ]
  );

  return { errorMessage, clearErrorMessage, onSubmit };
};

export default useMfaCodeVerification;

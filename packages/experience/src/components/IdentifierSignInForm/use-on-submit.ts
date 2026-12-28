import type { SignIn } from '@logto/schemas';
import { SignInIdentifier } from '@logto/schemas';
import { conditional } from '@silverhand/essentials';
import { useCallback, useContext } from 'react';
import { useTranslation } from 'react-i18next';

import UserInteractionContext from '@/Providers/UserInteractionContextProvider/UserInteractionContext';
import useCheckSingleSignOn from '@/hooks/use-check-single-sign-on';
import useNavigateWithPreservedSearchParams from '@/hooks/use-navigate-with-preserved-search-params';
import useSendVerificationCode from '@/hooks/use-send-verification-code';
import { usePhoneCountryCodeAllowlist, useSieMethods } from '@/hooks/use-sie';
import useStartIdentifierPasskeySignInProcessing from '@/hooks/use-start-identifier-passkey-sign-in-processing';
import useToast from '@/hooks/use-toast';
import { UserFlow } from '@/types';
import { validatePhone } from '@/utils/form';

export const isPasswordFirst = ({
  identifier,
  password,
  verificationCode,
  isPasswordPrimary,
}: SignIn['methods'][number]) =>
  identifier === SignInIdentifier.Username ||
  (password && (isPasswordPrimary || !verificationCode));

const useOnSubmit = (signInMethods: SignIn['methods']) => {
  const navigate = useNavigateWithPreservedSearchParams();
  const { setToast } = useToast();
  const { t } = useTranslation();
  const { ssoConnectors, passkeySignIn } = useSieMethods();
  const phoneCountryCodeAllowlist = usePhoneCountryCodeAllowlist();
  const { onSubmit: checkSingleSignOn } = useCheckSingleSignOn();
  const { setIdentifierInputValue } = useContext(UserInteractionContext);
  const { startProcessing: startIdentifierPasskeySignInProcessing } =
    useStartIdentifierPasskeySignInProcessing({
      hideErrorToast: true,
    });

  const navigateToPasswordPage = useCallback(() => {
    void navigate({
      pathname: `/${UserFlow.SignIn}/password`,
    });
  }, [navigate]);

  const handleDisallowedPhone = useCallback(() => {
    setToast(t('error.phone_number_not_allowed'));
    navigateToPasswordPage();
  }, [navigateToPasswordPage, setToast, t]);

  const {
    errorMessage,
    clearErrorMessage,
    onSubmit: sendVerificationCode,
  } = useSendVerificationCode(UserFlow.SignIn);

  const onSubmit = useCallback(
    async (identifier: SignInIdentifier, value: string) => {
      const method = signInMethods.find((method) => method.identifier === identifier);

      if (!method) {
        throw new Error(`Cannot find method with identifier type ${identifier}`);
      }

      setIdentifierInputValue({ type: identifier, value });

      const { password, verificationCode } = method;

      // Check if the email is registered with any SSO connectors. If the email is registered with any SSO connectors, we should not proceed to the next step
      if (identifier === SignInIdentifier.Email && ssoConnectors.length > 0) {
        const result = await checkSingleSignOn(value);

        if (result) {
          return;
        }
      }

      // Try passkey sign-in first if enabled
      // If the user has no passkeys, fall back to password/verification code
      if (passkeySignIn?.enabled) {
        const passkeySucceeded = await startIdentifierPasskeySignInProcessing({
          type: identifier,
          value,
        });

        if (passkeySucceeded) {
          return;
        }
        // User has no passkeys, continue with other methods
      }

      if (isPasswordFirst(method)) {
        navigateToPasswordPage();

        return;
      }

      if (
        identifier === SignInIdentifier.Phone &&
        method.password &&
        validatePhone(value, phoneCountryCodeAllowlist) === 'phone_number_not_allowed'
      ) {
        handleDisallowedPhone();
        return;
      }

      if (verificationCode && identifier !== SignInIdentifier.Username) {
        await sendVerificationCode(
          { identifier, value },
          undefined,
          // The email service usage cap blocks the code send. If this method also allows password
          // sign-in, route to the password page instead of stranding the user on the identifier
          // page with no way forward.
          conditional(
            password && {
              'connector.usage_limit_exceeded': () => {
                setToast(t('error.send_verification_code_failed_use_password'));
                navigateToPasswordPage();
              },
              // The client allowlist can be stale or absent (e.g. the page was loaded before the
              // allowlist was enabled). Mirror the local fallback when the server rejects the
              // phone, so a dual-method code-first sign-in never strands the user.
              'verification_code.phone_number_not_allowed': handleDisallowedPhone,
            }
          )
        );
      }
    },
    [
      signInMethods,
      setIdentifierInputValue,
      ssoConnectors.length,
      passkeySignIn?.enabled,
      checkSingleSignOn,
      startIdentifierPasskeySignInProcessing,
      navigateToPasswordPage,
      handleDisallowedPhone,
      phoneCountryCodeAllowlist,
      sendVerificationCode,
      setToast,
      t,
    ]
  );

  return {
    errorMessage,
    clearErrorMessage,
    onSubmit,
  };
};

export default useOnSubmit;

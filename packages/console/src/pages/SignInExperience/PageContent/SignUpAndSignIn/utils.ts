import {
  AlternativeSignUpIdentifier,
  ConnectorType,
  ForgotPasswordMethod,
  SignInIdentifier,
  MfaFactor,
  type SignUpIdentifier as SignUpIdentifierMethod,
} from '@logto/schemas';

export const isVerificationCodeDisabledByMfa = (
  identifier: SignInIdentifier,
  mfaFactors: readonly MfaFactor[]
) =>
  (identifier === SignInIdentifier.Email && mfaFactors.includes(MfaFactor.EmailVerificationCode)) ||
  (identifier === SignInIdentifier.Phone && mfaFactors.includes(MfaFactor.PhoneVerificationCode));

export const isSignUpVerificationRequired = (
  identifier: SignInIdentifier,
  signUpIdentifiers: readonly SignUpIdentifierMethod[]
) =>
  identifier !== SignInIdentifier.Username &&
  signUpIdentifiers.some(
    (signUpIdentifier) =>
      signUpIdentifier === identifier ||
      signUpIdentifier === AlternativeSignUpIdentifier.EmailOrPhone
  );

export const createSignInMethod = (identifier: SignInIdentifier, mfaFactors: MfaFactor[] = []) => {
  // Check if the identifier is already used in MFA factors
  const isVerificationCodeDisabled =
    identifier === SignInIdentifier.Username ||
    isVerificationCodeDisabledByMfa(identifier, mfaFactors);

  return {
    identifier,
    password: true,
    verificationCode: !isVerificationCodeDisabled,
    isPasswordPrimary: true,
  };
};

export const getSignUpIdentifiersRequiredConnectors = (
  signUpIdentifiers: SignUpIdentifierMethod[]
): ConnectorType[] => {
  const requiredConnectors = new Set<ConnectorType>();

  for (const signUpIdentifier of signUpIdentifiers) {
    switch (signUpIdentifier) {
      case SignInIdentifier.Email: {
        requiredConnectors.add(ConnectorType.Email);
        continue;
      }
      case SignInIdentifier.Phone: {
        requiredConnectors.add(ConnectorType.Sms);
        continue;
      }
      case AlternativeSignUpIdentifier.EmailOrPhone: {
        requiredConnectors.add(ConnectorType.Email);
        requiredConnectors.add(ConnectorType.Sms);
        continue;
      }
      default: {
        continue;
      }
    }
  }

  return Array.from(requiredConnectors);
};

export const getForgotPasswordMethodsRequiredConnectors = (
  forgotPasswordMethods: ForgotPasswordMethod[]
): ConnectorType[] => {
  const requiredConnectors = new Set<ConnectorType>();

  for (const method of forgotPasswordMethods) {
    switch (method) {
      case ForgotPasswordMethod.EmailVerificationCode: {
        requiredConnectors.add(ConnectorType.Email);
        continue;
      }
      case ForgotPasswordMethod.PhoneVerificationCode: {
        requiredConnectors.add(ConnectorType.Sms);
        continue;
      }
    }
  }

  return Array.from(requiredConnectors);
};

import resources from '@logto/phrases';
import {
  AgreeToTermsPolicy,
  CrossOriginOpenerPolicy,
  MfaFactor,
  MfaPolicy,
  SignInIdentifier,
  SignInMode,
  defaultUsernamePolicy,
  type SignInExperience,
  type SignInIdentifier as SignInIdentifierType,
} from '@logto/schemas';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { FormProvider, useForm } from 'react-hook-form';
import { MemoryRouter } from 'react-router-dom';

import type { SignInExperienceForm } from '../../types';
import { sieFormDataParser } from '../utils/parser';

import SignInForm from './SignInForm';
import SignUpForm from './SignUpForm';

const phrases = resources.en.translation.admin_console.sign_in_exp.sign_up_and_sign_in;
const setPasswordLabel = phrases.sign_up.set_a_password_option;
export const verificationCodeLabel = phrases.sign_in.verification_code_auth;
export const emailLabel = phrases.identifiers_email;
export const phoneLabel = phrases.identifiers_phone;
export const verificationCodeTip = phrases.tip.verification_code_auth;
export const emailMfaTip = phrases.tip.email_mfa_enabled;
export const phoneMfaTip = phrases.tip.phone_mfa_enabled;

const baseSignInExperience: SignInExperience = {
  tenantId: 'fake_tenant',
  id: 'foo',
  color: {
    primaryColor: '#000000',
    isDarkModeEnabled: true,
    darkPrimaryColor: '#ffffff',
  },
  branding: {
    logoUrl: 'https://logto.dev/logo.svg',
  },
  hideLogtoBranding: false,
  appendUiLocalesToTermsUrls: false,
  showLastSignInMethod: false,
  termsOfUseUrl: null,
  privacyPolicyUrl: null,
  languageInfo: {
    autoDetect: true,
    fallbackLanguage: 'en',
  },
  signUp: {
    identifiers: [SignInIdentifier.Username],
    secondaryIdentifiers: [],
    password: true,
    verify: false,
  },
  signIn: {
    methods: [
      {
        identifier: SignInIdentifier.Username,
        password: true,
        verificationCode: false,
        isPasswordPrimary: true,
      },
    ],
  },
  socialSignInConnectorTargets: [],
  signInMode: SignInMode.SignInAndRegister,
  customCss: null,
  customContent: {},
  agreeToTermsPolicy: AgreeToTermsPolicy.Automatic,
  customUiAssets: null,
  customUiCsp: {},
  crossOriginOpenerPolicy: CrossOriginOpenerPolicy.UnsafeNone,
  passwordPolicy: {},
  passwordExpiration: {
    enabled: false,
  },
  usernamePolicy: defaultUsernamePolicy,
  mfa: {
    policy: MfaPolicy.PromptAtSignInAndSignUp,
    factors: [MfaFactor.EmailVerificationCode],
  },
  adaptiveMfa: {
    enabled: false,
  },
  trustedDevice: {},
  singleSignOnEnabled: false,
  ssoBrandingBeforeEmailMatch: true,
  socialSignIn: {},
  supportEmail: null,
  supportWebsiteUrl: null,
  unknownSessionRedirectUrl: null,
  captchaPolicy: {},
  sentinelPolicy: {},
  verificationCodePolicy: {},
  emailBlocklistPolicy: {},
  forgotPasswordMethods: [],
  passkeySignIn: {
    enabled: false,
    showPasskeyButton: true,
    allowAutofill: true,
  },
  signUpProfileFields: [],
};

export const createSignInExperience = ({
  signUp,
  signIn,
  mfa,
}: Pick<SignInExperience, 'signUp' | 'signIn' | 'mfa'>): SignInExperience => ({
  ...baseSignInExperience,
  signUp,
  signIn,
  mfa,
});

export const createSignInMethod = (identifier: SignInIdentifierType) => ({
  identifier,
  password: true,
  verificationCode: false,
  isPasswordPrimary: true,
});

function Form({ signInExperience }: { readonly signInExperience: SignInExperience }) {
  const methods = useForm<SignInExperienceForm>({
    defaultValues: sieFormDataParser.fromSignInExperience(signInExperience),
  });

  return (
    <FormProvider {...methods}>
      <MemoryRouter>
        <SignUpForm signInExperience={signInExperience} />
        <SignInForm signInExperience={signInExperience} />
      </MemoryRouter>
    </FormProvider>
  );
}

export const renderForm = (signInExperience: SignInExperience) =>
  render(<Form signInExperience={signInExperience} />);

const getCheckboxFromLabel = (labelElement: HTMLElement) => {
  const checkbox = labelElement.parentElement;
  if (!checkbox || checkbox.getAttribute('role') !== 'checkbox') {
    throw new Error('Checkbox not found');
  }
  return checkbox;
};

export const getSignUpPasswordCheckbox = () =>
  getCheckboxFromLabel(screen.getByText(setPasswordLabel));

export const getSignInMethodCheckbox = (identifierLabel: string, label: string) => {
  const methodContainer = screen
    .getAllByText(identifierLabel)
    .map((element) => element.parentElement)
    .find((container) => container && within(container).queryByText(label));
  if (!methodContainer) {
    throw new Error(`Sign-in method not found for ${identifierLabel}`);
  }
  return getCheckboxFromLabel(within(methodContainer).getByText(label));
};

export const addSignUpIdentifier = (identifierLabel: 'email' | 'email_or_sms') => {
  const addButton =
    screen.queryByText(phrases.sign_in.add_sign_up_method) ??
    screen.queryAllByText('Add another')[0];
  if (!addButton) {
    throw new Error('Add sign-up identifier button not found');
  }
  fireEvent.click(addButton);

  const option = screen
    .getAllByRole('menuitem')
    .find((item) => item.textContent.endsWith(`identifiers_${identifierLabel}`));
  if (!option) {
    throw new Error(`Sign-up identifier option not found for ${identifierLabel}`);
  }
  fireEvent.click(option);
};

const getTooltipAnchor = (checkbox: HTMLElement) => {
  const anchor = checkbox.querySelector('svg')?.parentElement;
  if (!anchor) {
    throw new Error('Tooltip anchor not found');
  }
  return anchor;
};

export const showTooltip = (checkbox: HTMLElement) => {
  fireEvent.mouseEnter(getTooltipAnchor(checkbox));
};

export const closeTooltip = async (checkbox: HTMLElement, expectedText: string) => {
  fireEvent.mouseLeave(getTooltipAnchor(checkbox));
  await waitFor(() => {
    expect(screen.queryByText(expectedText)).toBeNull();
  });
};

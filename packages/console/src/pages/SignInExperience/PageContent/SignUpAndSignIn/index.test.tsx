import resources from '@logto/phrases';
import { MfaFactor, MfaPolicy, SignInIdentifier } from '@logto/schemas';
import { fireEvent, screen, waitFor } from '@testing-library/react';
import i18next from 'i18next';
import type { ReactNode } from 'react';

import { type EnvTestUtils } from '@/test-utils/env';

import {
  closeTooltip,
  createSignInExperience,
  createSignInMethod,
  emailLabel,
  emailMfaTip,
  getSignInMethodCheckbox,
  getSignUpPasswordCheckbox,
  phoneLabel,
  phoneMfaTip,
  renderForm,
  showTooltip,
  verificationCodeLabel,
  verificationCodeTip,
} from './test-utils';

jest.mock('@/consts/env', () => jest.requireActual<EnvTestUtils>('@/test-utils/env').mockEnvModule);
jest.mock('@/hooks/use-enabled-connector-types', () => ({
  __esModule: true,
  default: () => ({ isConnectorTypeEnabled: () => true, ready: true }),
}));
jest.mock('@/hooks/use-tenant-pathname', () => ({
  __esModule: true,
  default: () => ({
    match: () => false,
    getPathname: (pathname: string) => pathname,
    getTo: (to: unknown) => to,
    navigate: jest.fn(),
    getUrl: (pathname: string) => new URL(pathname, 'http://localhost'),
  }),
}));
jest.mock('@/scss/modal.module.scss', () => ({}));
jest.mock('@/components/FeatureTag', () => ({
  __esModule: true,
  default: () => null,
  BetaTag: () => null,
  CombinedAddOnAndFeatureTag: () => null,
}));
jest.mock('@/ds-components/DragDrop', () => ({
  DragDropProvider: ({ children }: { readonly children: ReactNode }) => children,
  DraggableItem: ({ children }: { readonly children: ReactNode }) => children,
}));
jest.mock('@/pages/SignInExperience/PageContent/components/ProfileFieldsEditBox', () => ({
  __esModule: true,
  default: () => null,
}));
jest.mock(
  '@/pages/SignInExperience/PageContent/SignUpAndSignIn/SignInForm/ForgotPasswordMethodEditBox',
  () => ({ __esModule: true, default: () => null })
);

describe('SignUpAndSignIn passwordless sign-up with MFA', () => {
  beforeAll(() => {
    i18next.addResourceBundle('en', 'translation', resources.en.translation, true);
  });

  it('keeps email verification code off and explains MFA when phone-only sign-up becomes passwordless', async () => {
    renderForm(
      createSignInExperience({
        signUp: {
          identifiers: [SignInIdentifier.Phone],
          secondaryIdentifiers: [],
          password: true,
          verify: true,
        },
        signIn: {
          methods: [
            createSignInMethod(SignInIdentifier.Phone),
            createSignInMethod(SignInIdentifier.Email),
          ],
        },
        mfa: {
          policy: MfaPolicy.PromptAtSignInAndSignUp,
          factors: [MfaFactor.EmailVerificationCode],
        },
      })
    );

    fireEvent.click(getSignUpPasswordCheckbox());

    await waitFor(() => {
      expect(
        getSignInMethodCheckbox(phoneLabel, verificationCodeLabel).getAttribute('aria-checked')
      ).toBe('true');
    });

    const phoneVerificationCode = getSignInMethodCheckbox(phoneLabel, verificationCodeLabel);
    const emailVerificationCode = getSignInMethodCheckbox(emailLabel, verificationCodeLabel);

    expect(phoneVerificationCode.getAttribute('aria-disabled')).toBe('true');
    expect(emailVerificationCode.getAttribute('aria-checked')).toBe('false');
    expect(emailVerificationCode.getAttribute('aria-disabled')).toBe('true');

    showTooltip(phoneVerificationCode);
    expect(screen.getByText(verificationCodeTip)).toBeTruthy();
    await closeTooltip(phoneVerificationCode, verificationCodeTip);

    showTooltip(emailVerificationCode);
    expect(screen.getByText(emailMfaTip)).toBeTruthy();
    expect(screen.queryByText(verificationCodeTip)).toBeNull();
  });

  it('keeps phone verification code off and explains MFA when email-only sign-up becomes passwordless', async () => {
    renderForm(
      createSignInExperience({
        signUp: {
          identifiers: [SignInIdentifier.Email],
          secondaryIdentifiers: [],
          password: true,
          verify: true,
        },
        signIn: {
          methods: [
            createSignInMethod(SignInIdentifier.Email),
            createSignInMethod(SignInIdentifier.Phone),
          ],
        },
        mfa: {
          policy: MfaPolicy.PromptAtSignInAndSignUp,
          factors: [MfaFactor.PhoneVerificationCode],
        },
      })
    );

    fireEvent.click(getSignUpPasswordCheckbox());

    await waitFor(() => {
      expect(
        getSignInMethodCheckbox(emailLabel, verificationCodeLabel).getAttribute('aria-checked')
      ).toBe('true');
    });

    const emailVerificationCode = getSignInMethodCheckbox(emailLabel, verificationCodeLabel);
    const phoneVerificationCode = getSignInMethodCheckbox(phoneLabel, verificationCodeLabel);

    expect(emailVerificationCode.getAttribute('aria-disabled')).toBe('true');
    expect(phoneVerificationCode.getAttribute('aria-checked')).toBe('false');
    expect(phoneVerificationCode.getAttribute('aria-disabled')).toBe('true');

    showTooltip(phoneVerificationCode);
    expect(screen.getByText(phoneMfaTip)).toBeTruthy();
    expect(screen.queryByText(verificationCodeTip)).toBeNull();
  });

  it.each([
    {
      primary: SignInIdentifier.Phone,
      secondary: SignInIdentifier.Email,
      mfaFactor: MfaFactor.EmailVerificationCode,
      mfaTip: emailMfaTip,
    },
    {
      primary: SignInIdentifier.Email,
      secondary: SignInIdentifier.Phone,
      mfaFactor: MfaFactor.PhoneVerificationCode,
      mfaTip: phoneMfaTip,
    },
  ])(
    'explains the sign-up restriction first for a secondary $secondary identifier with MFA',
    async ({ primary, secondary, mfaFactor, mfaTip }) => {
      renderForm(
        createSignInExperience({
          signUp: {
            identifiers: [primary],
            secondaryIdentifiers: [{ identifier: secondary, verify: true }],
            password: true,
            verify: true,
          },
          signIn: {
            methods: [
              createSignInMethod(SignInIdentifier.Email),
              createSignInMethod(SignInIdentifier.Phone),
            ],
          },
          mfa: {
            policy: MfaPolicy.PromptAtSignInAndSignUp,
            factors: [mfaFactor],
          },
        })
      );

      fireEvent.click(getSignUpPasswordCheckbox());

      const secondaryLabel = secondary === SignInIdentifier.Email ? emailLabel : phoneLabel;

      await waitFor(() => {
        expect(
          getSignInMethodCheckbox(secondaryLabel, verificationCodeLabel).getAttribute(
            'aria-checked'
          )
        ).toBe('true');
      });

      const secondaryVerificationCode = getSignInMethodCheckbox(
        secondaryLabel,
        verificationCodeLabel
      );
      expect(secondaryVerificationCode.getAttribute('aria-disabled')).toBe('true');

      showTooltip(secondaryVerificationCode);
      expect(screen.getByText(verificationCodeTip)).toBeTruthy();
      expect(screen.queryByText(mfaTip)).toBeNull();
    }
  );

  it('explains the sign-up restriction first when email or phone is the passwordless sign-up identifier', async () => {
    renderForm(
      createSignInExperience({
        signUp: {
          identifiers: [SignInIdentifier.Email, SignInIdentifier.Phone],
          secondaryIdentifiers: [],
          password: true,
          verify: true,
        },
        signIn: {
          methods: [
            createSignInMethod(SignInIdentifier.Email),
            createSignInMethod(SignInIdentifier.Phone),
          ],
        },
        mfa: {
          policy: MfaPolicy.PromptAtSignInAndSignUp,
          factors: [MfaFactor.EmailVerificationCode, MfaFactor.PhoneVerificationCode],
        },
      })
    );

    fireEvent.click(getSignUpPasswordCheckbox());

    await waitFor(() => {
      expect(
        getSignInMethodCheckbox(emailLabel, verificationCodeLabel).getAttribute('aria-checked')
      ).toBe('true');
      expect(
        getSignInMethodCheckbox(phoneLabel, verificationCodeLabel).getAttribute('aria-checked')
      ).toBe('true');
    });

    const emailVerificationCode = getSignInMethodCheckbox(emailLabel, verificationCodeLabel);
    expect(emailVerificationCode.getAttribute('aria-disabled')).toBe('true');
    showTooltip(emailVerificationCode);
    expect(screen.getByText(verificationCodeTip)).toBeTruthy();
    expect(screen.queryByText(emailMfaTip)).toBeNull();
    await closeTooltip(emailVerificationCode, verificationCodeTip);

    const phoneVerificationCode = getSignInMethodCheckbox(phoneLabel, verificationCodeLabel);
    expect(phoneVerificationCode.getAttribute('aria-disabled')).toBe('true');
    showTooltip(phoneVerificationCode);
    expect(screen.getByText(verificationCodeTip)).toBeTruthy();
    expect(screen.queryByText(phoneMfaTip)).toBeNull();
    await closeTooltip(phoneVerificationCode, verificationCodeTip);
  });
});

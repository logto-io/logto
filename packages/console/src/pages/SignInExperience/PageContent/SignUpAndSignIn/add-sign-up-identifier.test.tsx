import resources from '@logto/phrases';
import { MfaFactor, MfaPolicy, SignInIdentifier } from '@logto/schemas';
import { screen, waitFor } from '@testing-library/react';
import i18next from 'i18next';
import type { ReactNode } from 'react';

import { type EnvTestUtils } from '@/test-utils/env';

import {
  addSignUpIdentifier,
  createSignInExperience,
  createSignInMethod,
  emailLabel,
  getSignInMethodCheckbox,
  phoneLabel,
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

describe('SignUpAndSignIn adding passwordless sign-up identifiers', () => {
  beforeAll(() => {
    i18next.addResourceBundle('en', 'translation', resources.en.translation, true);
  });

  it('enables email verification code when adding email to passwordless sign-up', async () => {
    renderForm(
      createSignInExperience({
        signUp: {
          identifiers: [SignInIdentifier.Phone],
          secondaryIdentifiers: [],
          password: false,
          verify: true,
        },
        signIn: {
          methods: [
            {
              ...createSignInMethod(SignInIdentifier.Phone),
              verificationCode: true,
            },
            createSignInMethod(SignInIdentifier.Email),
          ],
        },
        mfa: {
          policy: MfaPolicy.PromptAtSignInAndSignUp,
          factors: [],
        },
      })
    );

    addSignUpIdentifier('email');

    await waitFor(() => {
      expect(
        getSignInMethodCheckbox(emailLabel, verificationCodeLabel).getAttribute('aria-checked')
      ).toBe('true');
    });

    const emailVerificationCode = getSignInMethodCheckbox(emailLabel, verificationCodeLabel);
    expect(emailVerificationCode.getAttribute('aria-disabled')).toBe('true');
    showTooltip(emailVerificationCode);
    expect(screen.getByText(verificationCodeTip)).toBeTruthy();
  });

  it('enables email and phone verification codes when adding emailOrPhone to passwordless sign-up', async () => {
    renderForm(
      createSignInExperience({
        signUp: {
          identifiers: [],
          secondaryIdentifiers: [],
          password: false,
          verify: false,
        },
        signIn: {
          methods: [
            createSignInMethod(SignInIdentifier.Email),
            createSignInMethod(SignInIdentifier.Phone),
          ],
        },
        mfa: {
          policy: MfaPolicy.PromptAtSignInAndSignUp,
          factors: [],
        },
      })
    );

    addSignUpIdentifier('email_or_sms');

    await waitFor(() => {
      expect(
        getSignInMethodCheckbox(emailLabel, verificationCodeLabel).getAttribute('aria-checked')
      ).toBe('true');
      expect(
        getSignInMethodCheckbox(phoneLabel, verificationCodeLabel).getAttribute('aria-checked')
      ).toBe('true');
    });
  });

  it('keeps an MFA identifier verification code off when adding it to passwordless sign-up', async () => {
    renderForm(
      createSignInExperience({
        signUp: {
          identifiers: [SignInIdentifier.Phone],
          secondaryIdentifiers: [],
          password: false,
          verify: true,
        },
        signIn: {
          methods: [
            {
              ...createSignInMethod(SignInIdentifier.Phone),
              verificationCode: true,
            },
            createSignInMethod(SignInIdentifier.Email),
          ],
        },
        mfa: {
          policy: MfaPolicy.PromptAtSignInAndSignUp,
          factors: [MfaFactor.EmailVerificationCode],
        },
      })
    );

    addSignUpIdentifier('email');

    await waitFor(() => {
      expect(screen.getAllByText(emailLabel).length).toBeGreaterThanOrEqual(2);
    });

    const emailVerificationCode = getSignInMethodCheckbox(emailLabel, verificationCodeLabel);
    expect(emailVerificationCode.getAttribute('aria-checked')).toBe('false');
    expect(emailVerificationCode.getAttribute('aria-disabled')).toBe('true');
  });
});

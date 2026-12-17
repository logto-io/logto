import resource from '@logto/phrases-experience';
import { SignInIdentifier, SignInMode } from '@logto/schemas';
import { fireEvent } from '@testing-library/react';
import { Route, Routes } from 'react-router-dom';

import renderWithPageContext from '@/__mocks__/RenderWithPageContext';
import SettingsProvider from '@/__mocks__/RenderWithPageContext/SettingsProvider';
import {
  mockSignInExperienceSettings,
  mockSignInMethodSettingsTestCases,
  mockSsoConnectors,
} from '@/__mocks__/logto';
import { setupI18nForTesting } from '@/jest.setup';
import SignIn from '@/pages/SignIn';
import { searchKeys } from '@/shared/utils/search-parameters';
import { getLastSignInMethod, saveLastSignInMethod } from '@/utils/last-sign-in-method';

jest.mock('i18next', () => ({
  ...jest.requireActual('i18next'),
  language: 'en',
}));

jest.mock('react-router-dom', () => ({
  ...jest.requireActual('react-router-dom'),
  useNavigate: () => jest.fn(),
}));

describe('<SignIn />', () => {
  beforeAll(async () => {
    await setupI18nForTesting({
      translation: {
        description: { use_single_sign_on: resource.ja.translation.description.use_single_sign_on },
      },
    });
  });

  const renderSignIn = (settings?: Partial<typeof mockSignInExperienceSettings>) =>
    renderWithPageContext(
      <SettingsProvider settings={{ ...mockSignInExperienceSettings, ...settings }}>
        <SignIn />
      </SettingsProvider>
    );

  describe('renders with password only SignIn method settings', () => {
    test.each([
      [SignInIdentifier.Username],
      [SignInIdentifier.Email],
      [SignInIdentifier.Phone],
      [SignInIdentifier.Username, SignInIdentifier.Email],
      [SignInIdentifier.Username, SignInIdentifier.Phone],
      [SignInIdentifier.Email, SignInIdentifier.Phone],
      [SignInIdentifier.Username, SignInIdentifier.Email, SignInIdentifier.Phone],
    ])('renders with %p password only mode', async (...methods) => {
      const { queryByText, queryAllByText, container } = renderSignIn({
        signIn: {
          methods: methods.map((method) => ({
            identifier: method,
            password: true,
            verificationCode: false,
            isPasswordPrimary: true,
          })),
        },
      });

      expect(container.querySelector('input[name="identifier"]')).not.toBeNull();
      expect(queryAllByText('description.terms_of_use')).not.toBeNull();
      expect(queryAllByText('description.privacy_policy')).not.toBeNull();

      expect(queryByText('action.sign_in')).not.toBeNull();

      // Social
      expect(queryAllByText('action.sign_in_with')).toHaveLength(
        mockSignInExperienceSettings.socialConnectors.length
      );
    });
  });

  describe('renders with identifier code only SignIn method settings', () => {
    test.each(mockSignInMethodSettingsTestCases)(
      'renders with [%p %p %p] SignIn Methods only mode',
      async (...methods) => {
        const { container, queryAllByAltText } = renderSignIn({
          signIn: {
            methods,
          },
        });

        expect(container.querySelector('input[name="identifier"]')).not.toBeNull();
        expect(container.querySelector('input[name="password"]')).toBeNull();
        expect(queryAllByAltText('description.terms_of_use')).not.toBeNull();
        expect(queryAllByAltText('description.privacy_policy')).not.toBeNull();
      }
    );
  });

  test('renders with social as primary', async () => {
    const { container, queryByText } = renderWithPageContext(
      <SettingsProvider settings={{ ...mockSignInExperienceSettings, signIn: { methods: [] } }}>
        <SignIn />
      </SettingsProvider>
    );

    expect(container.querySelectorAll('button')).toHaveLength(
      mockSignInExperienceSettings.socialConnectors.length
    );

    expect(queryByText('description.terms_of_use')).not.toBeNull();
    expect(queryByText('description.privacy_policy')).not.toBeNull();
  });

  test('render with register only mode should redirect to the Register page', () => {
    const { queryByText } = renderWithPageContext(
      <SettingsProvider
        settings={{ ...mockSignInExperienceSettings, signInMode: SignInMode.Register }}
      >
        <Routes>
          <Route path="sign-in" element={<SignIn />} />
          <Route path="register" element={<div>Register</div>} />
        </Routes>
      </SettingsProvider>,
      {
        initialEntries: ['/sign-in'],
      }
    );

    expect(queryByText('Register')).not.toBeNull();
  });

  test('renders the Japanese single sign-on link before the verb', () => {
    const { getByText } = renderSignIn({
      ssoConnectors: mockSsoConnectors,
      singleSignOnEnabled: true,
    });

    const link = getByText('シングルサインオン', { selector: 'a' });
    expect(link.parentElement?.textContent).toBe('シングルサインオンを利用する');
  });

  test('should  render single sign on link with single sign on enabled but empty list', () => {
    const { queryByText } = renderSignIn({
      ssoConnectors: [],
      singleSignOnEnabled: true,
    });

    expect(queryByText('シングルサインオン')).not.toBeNull();
  });

  test('should not render single sign on link with single sign on disabled', () => {
    const { queryByText } = renderSignIn({
      ssoConnectors: mockSsoConnectors,
      singleSignOnEnabled: false,
    });

    expect(queryByText('シングルサインオン')).toBeNull();
  });

  describe('last sign-in method', () => {
    const { description, input, action, mfa } = resource.en.translation;

    beforeAll(async () => {
      await setupI18nForTesting({ translation: { description, input, action, mfa } });
    });

    afterAll(async () => {
      await setupI18nForTesting();
    });

    beforeEach(() => {
      sessionStorage.setItem(searchKeys.appId, 'app-a');
    });

    afterEach(() => {
      sessionStorage.clear();
      localStorage.clear();
    });

    const enabled = { showLastSignInMethod: true };
    const connector = mockSignInExperienceSettings.socialConnectors[0]!;
    const socialMethod = { type: 'social', connectorId: connector.id } as const;
    const identifierOnly = {
      signIn: { methods: mockSignInExperienceSettings.signIn.methods.slice(0, 1) },
      singleSignOnEnabled: false,
      socialConnectors: [],
    };

    it('does not add a control to the first visit', () => {
      const first = renderSignIn();
      const initialControls = first
        .queryAllByRole('checkbox')
        .map((control) => control.getAttribute('name'));
      first.unmount();

      const { queryByText, queryAllByRole } = renderSignIn(enabled);
      expect(queryByText(action.forget_sign_in_method)).toBeNull();
      expect(queryAllByRole('checkbox').map((control) => control.getAttribute('name'))).toEqual(
        initialControls
      );
    });

    it('forgets only the current application without submitting or disabling later hints', () => {
      sessionStorage.setItem(searchKeys.appId, 'app-b');
      saveLastSignInMethod({ type: 'sso' });
      sessionStorage.setItem(searchKeys.appId, 'app-a');
      saveLastSignInMethod(socialMethod);
      const { getByRole, queryByText, unmount } = renderSignIn(enabled);
      expect(queryByText(description.last_used)).toBeTruthy();
      const forget = getByRole('button', { name: action.forget_sign_in_method });
      expect(forget.closest('form')).toBeNull();
      fireEvent.click(forget);
      expect(queryByText(description.last_used)).toBeNull();
      expect(queryByText(action.forget_sign_in_method)).toBeNull();
      expect(getLastSignInMethod()).toBeUndefined();
      unmount();

      saveLastSignInMethod(socialMethod);
      const next = renderSignIn(enabled);
      expect(next.queryByText(description.last_used)).toBeTruthy();
      sessionStorage.setItem(searchKeys.appId, 'app-b');
      expect(getLastSignInMethod()).toEqual({ type: 'sso' });
    });

    it('uses a short hint for a dedicated username field alongside social sign-in', () => {
      saveLastSignInMethod({ type: 'identifier', identifier: SignInIdentifier.Username });
      const { getByText } = renderSignIn({ ...enabled, signIn: identifierOnly.signIn });
      const badge = getByText(description.last_used);
      expect(
        badge.parentElement?.nextElementSibling?.querySelector('input[name="identifier"]')
      ).toBeTruthy();
    });

    it('hides a saved method by default', () => {
      saveLastSignInMethod(socialMethod);
      const { queryByText } = renderSignIn();
      expect(queryByText(description.last_used)).toBeNull();
      expect(queryByText(action.forget_sign_in_method)).toBeNull();
    });

    it.each([
      [SignInIdentifier.Email, description.email],
      [SignInIdentifier.Phone, description.phone_number],
      [SignInIdentifier.Username, description.username],
    ] as const)('labels the shared input with the last identifier (%s)', (identifier, label) => {
      saveLastSignInMethod({ type: 'identifier', identifier });
      const { getByText } = renderSignIn(enabled);
      const badge = getByText(`Last signed in with ${label}`);
      expect(
        badge.parentElement?.nextElementSibling?.querySelector('input[name="identifier"]')
      ).toBeTruthy();
    });

    it.each([true, false])(
      'marks only the matching social button (social only: %s)',
      (socialOnly) => {
        saveLastSignInMethod(socialMethod);
        const { getByText } = renderSignIn({
          ...enabled,
          signIn: socialOnly ? { methods: [] } : mockSignInExperienceSettings.signIn,
          socialConnectors: [
            ...mockSignInExperienceSettings.socialConnectors.slice(1),
            { ...connector, name: { en: 'GitHub' } },
          ],
        });
        const badge = getByText(description.last_used);
        expect(badge.closest('button')?.textContent).toContain('GitHub');
      }
    );

    it('marks the SSO link when it provides a second choice', () => {
      saveLastSignInMethod({ type: 'sso' });
      const { getByText } = renderSignIn({
        ...enabled,
        ...identifierOnly,
        singleSignOnEnabled: true,
      });
      expect(getByText(description.last_used).parentElement?.textContent).toContain(
        action.single_sign_on
      );
    });

    it('marks the passkey button when shown', () => {
      saveLastSignInMethod({ type: 'passkey' });
      const { getByText } = renderSignIn({
        ...enabled,
        ...identifierOnly,
        passkeySignIn: { enabled: true, showPasskeyButton: true },
      });
      expect(getByText(description.last_used).closest('button')?.textContent).toContain(
        mfa.webauthn.toLowerCase()
      );
    });

    it('counts autofill as a choice even without a passkey button', () => {
      saveLastSignInMethod({ type: 'passkey' });
      const { getByText } = renderSignIn({
        ...enabled,
        ...identifierOnly,
        passkeySignIn: { enabled: true, showPasskeyButton: false },
      });
      expect(getByText(`Last signed in with ${mfa.webauthn}`)).toBeTruthy();
    });

    it('does not show a hint when only one option is available', () => {
      saveLastSignInMethod({ type: 'identifier', identifier: SignInIdentifier.Username });
      const first = renderSignIn({ ...enabled, ...identifierOnly });
      expect(first.queryByText(/Last signed in with/)).toBeNull();
      expect(first.queryByText(description.last_used)).toBeNull();
      expect(first.queryByText(action.forget_sign_in_method)).toBeNull();
      first.unmount();

      saveLastSignInMethod(socialMethod);
      const { queryByText } = renderSignIn({
        ...enabled,
        signIn: { methods: [] },
        socialConnectors: [connector],
        singleSignOnEnabled: false,
      });
      expect(queryByText(description.last_used)).toBeNull();
      expect(queryByText(action.forget_sign_in_method)).toBeNull();
    });

    it('hides the hint for a removed connector or a disabled identifier', () => {
      saveLastSignInMethod({ type: 'social', connectorId: 'removed' });
      const first = renderSignIn(enabled);
      expect(first.queryByText(description.last_used)).toBeNull();
      expect(first.queryByText(action.forget_sign_in_method)).toBeNull();
      first.unmount();

      saveLastSignInMethod({ type: 'identifier', identifier: SignInIdentifier.Email });
      const { queryByText } = renderSignIn({ ...enabled, signIn: { methods: [] } });
      expect(queryByText(/Last signed in with/)).toBeNull();
    });
  });
});

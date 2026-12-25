import resource from '@logto/phrases-experience';
import { SignInIdentifier, SignInMode } from '@logto/schemas';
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
import { saveLastSignInMethod } from '@/utils/last-sign-in-method';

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

    it('does not mark a method on the first visit', () => {
      const { queryByText, container } = renderSignIn(enabled);
      expect(queryByText(description.last_used)).toBeNull();
      expect(queryByText(/Last signed in with/)).toBeNull();
      const field = container.querySelector('input[name="identifier"]');
      expect(field?.hasAttribute('aria-describedby')).toBe(false);
    });

    it('uses a short hint for a dedicated username field alongside social sign-in', () => {
      saveLastSignInMethod({ type: 'identifier', identifier: SignInIdentifier.Username });
      const { getByText, container } = renderSignIn({ ...enabled, signIn: identifierOnly.signIn });
      const badge = getByText(description.last_used);
      const field = container.querySelector('input[name="identifier"]');
      expect(field?.compareDocumentPosition(badge)).toBe(Node.DOCUMENT_POSITION_PRECEDING);
      expect(badge.id).toBeTruthy();
      expect(field?.getAttribute('aria-describedby')).toBe(badge.id);
    });

    it('hides a saved method by default', () => {
      saveLastSignInMethod(socialMethod);
      const { queryByText } = renderSignIn();
      expect(queryByText(description.last_used)).toBeNull();
    });

    it.each([
      [SignInIdentifier.Email, description.email],
      [SignInIdentifier.Phone, description.phone_number],
      [SignInIdentifier.Username, description.username],
    ] as const)('labels the shared input with the last identifier (%s)', (identifier, label) => {
      saveLastSignInMethod({ type: 'identifier', identifier });
      const { getByText, container } = renderSignIn(enabled);
      const badge = getByText(`Last signed in with ${label}`);
      const field = container.querySelector('input[name="identifier"]');
      expect(field?.compareDocumentPosition(badge)).toBe(Node.DOCUMENT_POSITION_PRECEDING);
      expect(badge.id).toBeTruthy();
      expect(field?.getAttribute('aria-describedby')).toBe(badge.id);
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
      const badge = getByText(description.last_used);
      const link = getByText(action.single_sign_on, { selector: 'a' });
      expect(badge.parentElement?.textContent).toContain(action.single_sign_on);
      expect(badge.id).toBeTruthy();
      expect(link.getAttribute('aria-describedby')).toBe(badge.id);
    });

    it('does not describe the SSO link when another method was used last', () => {
      saveLastSignInMethod({ type: 'identifier', identifier: SignInIdentifier.Username });
      const { getByText } = renderSignIn({
        ...enabled,
        ...identifierOnly,
        singleSignOnEnabled: true,
      });
      const link = getByText(action.single_sign_on, { selector: 'a' });
      expect(link.hasAttribute('aria-describedby')).toBe(false);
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

    it.each([true, false])(
      'counts passkeys through the identifier field without a button (autofill: %s)',
      (allowAutofill) => {
        saveLastSignInMethod({ type: 'passkey' });
        const { getByText, container } = renderSignIn({
          ...enabled,
          ...identifierOnly,
          passkeySignIn: { enabled: true, showPasskeyButton: false, allowAutofill },
        });
        const field = container.querySelector('input[name="identifier"]');
        expect(field?.getAttribute('autocomplete')).toBe(
          allowAutofill ? 'username webauthn' : 'username'
        );
        expect(getByText(`Last signed in with ${mfa.webauthn}`)).toBeTruthy();
      }
    );

    it('counts duplicate identifier settings as one sign-in option', () => {
      saveLastSignInMethod({ type: 'identifier', identifier: SignInIdentifier.Username });
      const { methods } = identifierOnly.signIn;
      const { queryByText } = renderSignIn({
        ...enabled,
        ...identifierOnly,
        signIn: { methods: [...methods, ...methods] },
      });
      expect(queryByText(/Last signed in with/)).toBeNull();
      expect(queryByText(description.last_used)).toBeNull();
    });

    it.each([true, false])(
      'counts passkeys without an identifier field only when the button is shown (%s)',
      (showPasskeyButton) => {
        saveLastSignInMethod(socialMethod);
        const { queryByText } = renderSignIn({
          ...enabled,
          signIn: { methods: [] },
          socialConnectors: [connector],
          singleSignOnEnabled: false,
          passkeySignIn: { enabled: true, showPasskeyButton },
        });
        expect(Boolean(queryByText(description.last_used))).toBe(showPasskeyButton);
      }
    );

    it('does not show a hint when only one option is available', () => {
      saveLastSignInMethod({ type: 'identifier', identifier: SignInIdentifier.Username });
      const first = renderSignIn({ ...enabled, ...identifierOnly });
      expect(first.queryByText(/Last signed in with/)).toBeNull();
      expect(first.queryByText(description.last_used)).toBeNull();
      first.unmount();

      saveLastSignInMethod(socialMethod);
      const { queryByText } = renderSignIn({
        ...enabled,
        signIn: { methods: [] },
        socialConnectors: [connector],
        singleSignOnEnabled: false,
      });
      expect(queryByText(description.last_used)).toBeNull();
    });

    it('hides the hint for a removed connector or a disabled identifier', () => {
      saveLastSignInMethod({ type: 'social', connectorId: 'removed' });
      const first = renderSignIn(enabled);
      expect(first.queryByText(description.last_used)).toBeNull();
      first.unmount();

      saveLastSignInMethod({ type: 'identifier', identifier: SignInIdentifier.Email });
      const { queryByText } = renderSignIn({ ...enabled, signIn: { methods: [] } });
      expect(queryByText(/Last signed in with/)).toBeNull();
    });
  });
});

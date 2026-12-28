import { SignInIdentifier } from '@logto/schemas';

import renderWithPageContext from '@/__mocks__/RenderWithPageContext';
import SettingsProvider from '@/__mocks__/RenderWithPageContext/SettingsProvider';
import { mockSignInExperienceSettings } from '@/__mocks__/logto';

import SwitchToVerificationMethodsLink from '.';

const mockedUseIdentifierSignInMethods = jest.fn();

function mockUseIdentifierSignInMethods() {
  return mockedUseIdentifierSignInMethods();
}

jest.mock('@/pages/IdentifierSignIn/use-identifier-sign-in-methods', () => ({
  __esModule: true,
  default: mockUseIdentifierSignInMethods,
}));

describe('SwitchToVerificationMethodsLink', () => {
  afterEach(() => {
    jest.clearAllMocks();
  });

  const renderLink = ({
    allowlist,
    hasPassword = false,
  }: {
    allowlist: string[];
    hasPassword?: boolean;
  }) =>
    renderWithPageContext(
      <SettingsProvider
        settings={{ ...mockSignInExperienceSettings, phoneCountryCodeAllowlist: allowlist }}
      >
        <SwitchToVerificationMethodsLink
          hasVerificationCode
          hasPassword={hasPassword}
          identifier={SignInIdentifier.Phone}
          value="14155550100"
        />
      </SettingsProvider>,
      { initialEntries: ['/sign-in/password'] }
    );

  it('keeps the passkey option and hides the verification code option for a disallowed phone', () => {
    mockedUseIdentifierSignInMethods.mockReturnValue({
      identifierHasBoundPasskey: true,
      isPasskeySignInEnabled: true,
    });

    const { queryByText } = renderLink({ allowlist: ['86'] });

    expect(queryByText('action.sign_in_via_passkey')).not.toBeNull();
    expect(queryByText('action.sign_in_via_passcode')).toBeNull();
  });

  it('shows the verification methods link when all methods are available for an allowed phone', () => {
    mockedUseIdentifierSignInMethods.mockReturnValue({
      identifierHasBoundPasskey: true,
      isPasskeySignInEnabled: true,
    });

    const { queryByText } = renderLink({ allowlist: ['1'], hasPassword: true });

    expect(queryByText('mfa.try_another_verification_method')).not.toBeNull();
    expect(queryByText('action.sign_in_via_passkey')).toBeNull();
  });

  it('shows the passkey entry directly when all methods are configured for a disallowed phone', () => {
    mockedUseIdentifierSignInMethods.mockReturnValue({
      identifierHasBoundPasskey: true,
      isPasskeySignInEnabled: true,
    });

    const { queryByText } = renderLink({ allowlist: ['86'], hasPassword: true });

    expect(queryByText('action.sign_in_via_passkey')).not.toBeNull();
    expect(queryByText('mfa.try_another_verification_method')).toBeNull();
    expect(queryByText('action.sign_in_via_passcode')).toBeNull();
  });

  it('keeps the verification code option for an allowed phone', () => {
    mockedUseIdentifierSignInMethods.mockReturnValue({
      identifierHasBoundPasskey: false,
      isPasskeySignInEnabled: false,
    });

    const { queryByText } = renderLink({ allowlist: ['1'] });

    expect(queryByText('action.sign_in_via_passcode')).not.toBeNull();
  });
});

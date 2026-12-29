/* eslint-disable max-lines -- sign-in method matrix and phone allowlist cases share the same mocks and render helper. */
import type { SignIn, SsoConnectorMetadata } from '@logto/schemas';
import { SignInIdentifier, experience } from '@logto/schemas';
import { assert } from '@silverhand/essentials';
import { fireEvent, act, waitFor, renderHook } from '@testing-library/react';
import { HTTPError } from 'ky';

import SingleSignOnFormModeContextProvider from '@/Providers/SingleSignOnFormModeContextProvider';
import UserInteractionContextProvider from '@/Providers/UserInteractionContextProvider';
import renderWithPageContext from '@/__mocks__/RenderWithPageContext';
import SettingsProvider from '@/__mocks__/RenderWithPageContext/SettingsProvider';
import {
  mockSignInMethodSettingsTestCases,
  mockSignInExperienceSettings,
  mockSsoConnectors,
} from '@/__mocks__/logto';
import { sendVerificationCodeApi } from '@/apis/utils';
import useSessionStorage, { StorageKeys } from '@/hooks/use-session-storages';
import { UserFlow } from '@/types';
import { getDefaultCountryCallingCode } from '@/utils/country-code';

import IdentifierSignInForm from './index';

jest.mock('i18next', () => ({
  ...jest.requireActual('i18next'),
  language: 'en',
  t: (key: string) => key,
}));

const mockedNavigate = jest.fn();
const getSingleSignOnConnectorsMock = jest.fn();
const mockedSetToast = jest.fn();
const mockedCreateIdentifierPasskeyAuthentication = jest.fn();

jest.mock('@/containers/CaptchaBox', () => () => <div data-testid="captcha-box" />);

jest.mock('@/apis/utils', () => ({
  sendVerificationCodeApi: jest.fn(),
}));

jest.mock('@/hooks/use-toast', () => ({
  __esModule: true,
  default: () => ({ toast: '', setToast: mockedSetToast }),
}));

jest.mock('react-router-dom', () => ({
  ...jest.requireActual('react-router-dom'),
  useNavigate: () => mockedNavigate,
}));

jest.mock('@/apis/experience', () => ({
  getSsoConnectors: (email: string) => getSingleSignOnConnectorsMock(email),
  createIdentifierPasskeyAuthentication: (...args: unknown[]) =>
    mockedCreateIdentifierPasskeyAuthentication(...args),
}));

const username = 'foo';
const email = 'foo@email.com';
const phone = '8573333333';

const createHttpError = (code: string) =>
  new HTTPError(
    {
      json: async () => ({ code, message: code }),
    } as Response,
    {} as Request,
    {} as never
  );

const renderForm = (
  signInMethods: SignIn['methods'],
  ssoConnectors: SsoConnectorMetadata[] = [],
  settings?: Partial<typeof mockSignInExperienceSettings>
) =>
  renderWithPageContext(
    <SettingsProvider
      settings={{
        ...mockSignInExperienceSettings,
        ssoConnectors,
        ...settings,
      }}
    >
      <UserInteractionContextProvider>
        <SingleSignOnFormModeContextProvider>
          <IdentifierSignInForm signInMethods={signInMethods} />
        </SingleSignOnFormModeContextProvider>
      </UserInteractionContextProvider>
    </SettingsProvider>
  );

const renderFormAndSubmitEmail = (signInMethods: SignIn['methods']) => {
  const { getByText, container } = renderForm(signInMethods);
  const inputField = container.querySelector('input[name="identifier"]');
  const submitButton = getByText('action.sign_in');

  assert(inputField, new Error('identifier input should exist'));

  act(() => {
    fireEvent.change(inputField, { target: { value: email } });
  });

  act(() => {
    fireEvent.submit(submitButton);
  });
};

describe('IdentifierSignInForm', () => {
  afterEach(() => {
    const { result } = renderHook(() => useSessionStorage());
    result.current.remove(StorageKeys.IdentifierInputValue);
    mockedCreateIdentifierPasskeyAuthentication.mockReset();
    jest.clearAllMocks();
  });

  test('should show required error message when input is empty', async () => {
    const { getByText } = renderForm(mockSignInMethodSettingsTestCases[0]!);
    const submitButton = getByText('action.sign_in');

    act(() => {
      fireEvent.submit(submitButton);
    });

    await waitFor(() => {
      expect(getByText('error.general_required')).not.toBeNull();
    });
  });

  test.each(['0foo', ' foo@', '85711'])(
    `should show error message when with invalid input %p`,
    async (input) => {
      const { getByText, container } = renderForm(mockSignInMethodSettingsTestCases[0]!);

      const inputField = container.querySelector('input[name="identifier"]');
      const submitButton = getByText('action.sign_in');

      if (inputField) {
        act(() => {
          fireEvent.change(inputField, { target: { value: input } });
        });
      }

      act(() => {
        fireEvent.submit(submitButton);
      });

      await waitFor(() => {
        expect(getByText('error.general_invalid')).not.toBeNull();
      });
    }
  );

  describe.each(mockSignInMethodSettingsTestCases)(
    'render IdentifierSignInForm with [%p, %p, %p]',
    (...signInMethods) => {
      test.each([
        [SignInIdentifier.Username, username],
        [SignInIdentifier.Email, email],
        [SignInIdentifier.Phone, phone],
      ])('sign in with %p', async (identifier, value) => {
        const { getByText, container } = renderForm(signInMethods);

        const inputField = container.querySelector('input[name="identifier"]');
        const submitButton = getByText('action.sign_in');

        if (inputField) {
          act(() => {
            fireEvent.change(inputField, { target: { value } });
          });
        }

        act(() => {
          fireEvent.submit(submitButton);
        });

        if (identifier === SignInIdentifier.Username) {
          await waitFor(() => {
            expect(sendVerificationCodeApi).not.toBeCalled();
            expect(mockedNavigate).toBeCalledWith({ pathname: '/sign-in/password' }, undefined);
          });

          return;
        }

        const signInMethod = signInMethods.find((method) => method.identifier === identifier);

        assert(signInMethod, new Error('invalid sign in method'));

        const { password, verificationCode, isPasswordPrimary } = signInMethod;

        if (password && (isPasswordPrimary || !verificationCode)) {
          await waitFor(() => {
            expect(sendVerificationCodeApi).not.toBeCalled();
            expect(mockedNavigate).toBeCalledWith({ pathname: '/sign-in/password' }, undefined);
          });

          return;
        }

        if (verificationCode) {
          await waitFor(() => {
            expect(sendVerificationCodeApi).toBeCalledWith(
              UserFlow.SignIn,
              {
                type: identifier,
                value:
                  identifier === SignInIdentifier.Phone
                    ? `${getDefaultCountryCallingCode()}${value}`
                    : value,
              },
              undefined,
              undefined
            );
            expect(mockedNavigate).not.toBeCalled();
          });
        }
      });
    }
  );

  describe('phone country code allowlist', () => {
    it('filters and rejects a disallowed phone for code-only sign-in', async () => {
      const { getByText, container, queryByText } = renderForm(
        [
          {
            identifier: SignInIdentifier.Phone,
            password: false,
            verificationCode: true,
            isPasswordPrimary: false,
          },
        ],
        [],
        { phoneCountryCodeAllowlist: ['86'] }
      );
      const inputField = container.querySelector('input[name="identifier"]');
      const submitButton = getByText('action.sign_in');

      assert(inputField, new Error('identifier input should exist'));
      expect(getByText('+86')).not.toBeNull();

      act(() => {
        fireEvent.change(inputField, { target: { value: '+14155550100' } });
      });

      act(() => {
        fireEvent.submit(submitButton);
      });

      await waitFor(() => {
        expect(queryByText('error.phone_number_not_allowed')).not.toBeNull();
        expect(sendVerificationCodeApi).not.toBeCalled();
      });
    });

    it('keeps the password page reachable for dual-method code-first sign-in', async () => {
      const { getByText, container } = renderForm(
        [
          {
            identifier: SignInIdentifier.Phone,
            password: true,
            verificationCode: true,
            isPasswordPrimary: false,
          },
        ],
        [],
        { phoneCountryCodeAllowlist: ['86'] }
      );
      const inputField = container.querySelector('input[name="identifier"]');
      const submitButton = getByText('action.sign_in');

      assert(inputField, new Error('identifier input should exist'));

      act(() => {
        fireEvent.change(inputField, { target: { value: '+14155550100' } });
      });

      act(() => {
        fireEvent.submit(submitButton);
      });

      await waitFor(() => {
        expect(mockedNavigate).toBeCalledWith({ pathname: '/sign-in/password' }, undefined);
        expect(sendVerificationCodeApi).not.toBeCalled();
      });
    });

    it('keeps password-first sign-in for a disallowed phone without a field error', async () => {
      const { getByText, container, queryByText } = renderForm(
        [
          {
            identifier: SignInIdentifier.Phone,
            password: true,
            verificationCode: true,
            isPasswordPrimary: true,
          },
        ],
        [],
        { phoneCountryCodeAllowlist: ['86'] }
      );
      const inputField = container.querySelector('input[name="identifier"]');
      const submitButton = getByText('action.sign_in');

      assert(inputField, new Error('identifier input should exist'));

      act(() => {
        fireEvent.change(inputField, { target: { value: '+14155550100' } });
      });

      act(() => {
        fireEvent.submit(submitButton);
      });

      await waitFor(() => {
        expect(mockedNavigate).toBeCalledWith({ pathname: '/sign-in/password' }, undefined);
        expect(sendVerificationCodeApi).not.toBeCalled();
      });
      expect(queryByText('error.phone_number_not_allowed')).toBeNull();
    });

    it('falls back to the password page when the server rejects a disallowed phone', async () => {
      (sendVerificationCodeApi as jest.Mock).mockRejectedValueOnce(
        createHttpError('verification_code.phone_number_not_allowed')
      );

      const { getByText, container, queryByText } = renderForm([
        {
          identifier: SignInIdentifier.Phone,
          password: true,
          verificationCode: true,
          isPasswordPrimary: false,
        },
      ]);
      const inputField = container.querySelector('input[name="identifier"]');
      const submitButton = getByText('action.sign_in');

      assert(inputField, new Error('identifier input should exist'));

      act(() => {
        fireEvent.change(inputField, { target: { value: '+14155550100' } });
      });

      act(() => {
        fireEvent.submit(submitButton);
      });

      await waitFor(() => {
        expect(sendVerificationCodeApi).toBeCalled();
        expect(mockedSetToast).toBeCalledWith('error.phone_number_not_allowed');
        expect(mockedNavigate).toBeCalledWith({ pathname: '/sign-in/password' }, undefined);
      });
      expect(queryByText('error.phone_number_not_allowed')).toBeNull();
    });

    it('attempts passkey sign-in for a disallowed phone when passkeys are enabled', async () => {
      const options = { challenge: 'passkey-challenge' };
      mockedCreateIdentifierPasskeyAuthentication.mockResolvedValueOnce({
        verificationId: 'passkey-verification-id',
        options,
      });

      const { getByText, container } = renderForm(
        [
          {
            identifier: SignInIdentifier.Phone,
            password: false,
            verificationCode: true,
            isPasswordPrimary: false,
          },
        ],
        [],
        {
          phoneCountryCodeAllowlist: ['86'],
          passkeySignIn: { enabled: true, showPasskeyButton: true },
        }
      );
      const inputField = container.querySelector('input[name="identifier"]');
      const submitButton = getByText('action.sign_in');

      assert(inputField, new Error('identifier input should exist'));

      act(() => {
        fireEvent.change(inputField, { target: { value: '+14155550100' } });
      });

      act(() => {
        fireEvent.submit(submitButton);
      });

      await waitFor(() => {
        expect(mockedCreateIdentifierPasskeyAuthentication).toBeCalledWith({
          type: SignInIdentifier.Phone,
          value: '14155550100',
        });
        expect(mockedNavigate).toBeCalledWith(
          { pathname: '/sign-in/passkey' },
          { state: { options } }
        );
        expect(sendVerificationCodeApi).not.toBeCalled();
      });
    });

    it('shows the allowlist error when passkey fails for a disallowed code-only phone', async () => {
      mockedCreateIdentifierPasskeyAuthentication.mockRejectedValueOnce(
        createHttpError('session.mfa.webauthn_verification_not_found')
      );

      const { getByText, container, queryByText } = renderForm(
        [
          {
            identifier: SignInIdentifier.Phone,
            password: false,
            verificationCode: true,
            isPasswordPrimary: false,
          },
        ],
        [],
        {
          phoneCountryCodeAllowlist: ['86'],
          passkeySignIn: { enabled: true, showPasskeyButton: true },
        }
      );
      const inputField = container.querySelector('input[name="identifier"]');
      const submitButton = getByText('action.sign_in');

      assert(inputField, new Error('identifier input should exist'));

      act(() => {
        fireEvent.change(inputField, { target: { value: '+14155550100' } });
      });

      act(() => {
        fireEvent.submit(submitButton);
      });

      await waitFor(() => {
        expect(mockedCreateIdentifierPasskeyAuthentication).toBeCalled();
        expect(queryByText('error.phone_number_not_allowed')).not.toBeNull();
        expect(sendVerificationCodeApi).not.toBeCalled();
      });
    });
  });

  describe('email single sign-on tests', () => {
    it('should not call check single sign-on connector when the identifier is not email', async () => {
      const { getByText, container, queryByText } = renderForm(
        mockSignInMethodSettingsTestCases[0]!,
        mockSsoConnectors
      );

      const inputField = container.querySelector('input[name="identifier"]');
      const submitButton = getByText('action.sign_in');

      if (inputField) {
        act(() => {
          fireEvent.change(inputField, { target: { value: username } });
        });
      }

      expect(queryByText('action.sign_in')).not.toBeNull();
      expect(queryByText('action.single_sign_on')).toBeNull();

      act(() => {
        fireEvent.submit(submitButton);
      });

      await waitFor(() => {
        expect(getSingleSignOnConnectorsMock).not.toBeCalled();
        expect(mockedNavigate).toBeCalledWith({ pathname: '/sign-in/password' }, undefined);
      });
    });

    it('should not call check single sign-on connector when no single sign-on connector is enabled', async () => {
      const { getByText, container, queryByText } = renderForm(
        mockSignInMethodSettingsTestCases[0]!
      );

      const inputField = container.querySelector('input[name="identifier"]');
      const submitButton = getByText('action.sign_in');

      if (inputField) {
        act(() => {
          fireEvent.change(inputField, { target: { value: email } });
        });
      }

      expect(queryByText('action.sign_in')).not.toBeNull();
      expect(queryByText('action.single_sign_on')).toBeNull();

      act(() => {
        fireEvent.submit(submitButton);
      });

      await waitFor(() => {
        expect(getSingleSignOnConnectorsMock).not.toBeCalled();
        expect(mockedNavigate).toBeCalledWith({ pathname: '/sign-in/password' }, undefined);
      });
    });

    it('should call check single sign-on connector when the identifier is email, but process to password sign-in if no sso connector is matched', async () => {
      getSingleSignOnConnectorsMock.mockResolvedValueOnce({ connectorIds: [] });

      const { getByText, container, queryByText } = renderForm(
        mockSignInMethodSettingsTestCases[0]!,
        mockSsoConnectors
      );

      const inputField = container.querySelector('input[name="identifier"]');

      if (inputField) {
        act(() => {
          fireEvent.change(inputField, { target: { value: email } });
        });
      }

      await waitFor(() => {
        expect(getSingleSignOnConnectorsMock).toBeCalledWith(email);
      });

      // Should not switch to the single sign-on mode
      expect(queryByText('action.single_sign_on')).toBeNull();

      const submitButton = getByText('action.sign_in');

      act(() => {
        fireEvent.submit(submitButton);
      });

      await waitFor(() => {
        expect(mockedNavigate).toBeCalledWith({ pathname: '/sign-in/password' }, undefined);
      });
    });

    it('should call check single sign-on connector when the identifier is email, and process to single sign-on if a sso connector is matched', async () => {
      getSingleSignOnConnectorsMock.mockResolvedValueOnce({
        connectorIds: mockSsoConnectors.map(({ id }) => id),
      });

      const { getByText, container, queryByText } = renderForm(
        mockSignInMethodSettingsTestCases[0]!,
        mockSsoConnectors
      );

      const inputField = container.querySelector('input[name="identifier"]');

      if (inputField) {
        act(() => {
          fireEvent.change(inputField, { target: { value: email } });
        });
      }

      await waitFor(() => {
        expect(getSingleSignOnConnectorsMock).toBeCalledWith(email);
      });

      await waitFor(() => {
        // Should switch to the single sign-on mode
        expect(queryByText('action.single_sign_on')).not.toBeNull();
        expect(queryByText('action.sign_in')).toBeNull();
      });

      act(() => {
        const submitButton = getByText('action.single_sign_on');
        fireEvent.submit(submitButton);
      });

      await waitFor(() => {
        expect(mockedNavigate).toBeCalledWith(
          { pathname: `/${experience.routes.sso}/connectors` },
          undefined
        );
      });
    });

    it('should use the branded connectors from the lookup response', async () => {
      const brandedConnector = {
        ...mockSsoConnectors[0]!,
        connectorName: 'Acme SSO',
        logo: 'https://acme.example.com/logo.png',
      };

      getSingleSignOnConnectorsMock.mockResolvedValueOnce({
        connectorIds: [],
        connectors: [brandedConnector],
      });

      // Leave the public catalog empty so only the lookup response can trigger single sign-on.
      const { container, queryByText } = renderForm(mockSignInMethodSettingsTestCases[0]!);
      const inputField = container.querySelector('input[name="identifier"]');

      if (inputField) {
        act(() => {
          fireEvent.change(inputField, { target: { value: email } });
        });
      }

      await waitFor(() => {
        expect(getSingleSignOnConnectorsMock).toBeCalledWith(email);
      });

      await waitFor(() => {
        expect(queryByText('action.single_sign_on')).not.toBeNull();
        expect(queryByText('action.sign_in')).toBeNull();
      });
    });
  });

  describe('email service usage cap fallback', () => {
    const usageLimitExceededError = new HTTPError(
      {
        json: async () => ({
          code: 'connector.usage_limit_exceeded',
          message: 'connector.usage_limit_exceeded',
        }),
      } as Response,
      {} as Request,
      {} as never
    );

    it('falls back to the password page when the cap is hit and password is configured', async () => {
      (sendVerificationCodeApi as jest.Mock).mockRejectedValueOnce(usageLimitExceededError);

      // Fixture [1]'s email method allows password + verification code (code primary), so the
      // password fallback is available.
      renderFormAndSubmitEmail(mockSignInMethodSettingsTestCases[1]!);

      await waitFor(() => {
        expect(sendVerificationCodeApi).toBeCalled();
        expect(mockedSetToast).toBeCalledWith('error.send_verification_code_failed_use_password');
        expect(mockedNavigate).toBeCalledWith({ pathname: '/sign-in/password' }, undefined);
      });
    });

    it('shows the generic error and stays put when the cap is hit but no password is configured', async () => {
      (sendVerificationCodeApi as jest.Mock).mockRejectedValueOnce(usageLimitExceededError);

      // Fixture [2]'s email method allows verification code only, so there is no password fallback.
      renderFormAndSubmitEmail(mockSignInMethodSettingsTestCases[2]!);

      await waitFor(() => {
        expect(sendVerificationCodeApi).toBeCalled();
        expect(mockedSetToast).toBeCalledWith('error.send_verification_code_failed');
      });

      expect(mockedNavigate).not.toBeCalled();
    });
  });

  describe('CAPTCHA box rendering', () => {
    it('does not mount the CAPTCHA box when all methods route to the password page first', () => {
      const { queryByTestId } = renderForm(mockSignInMethodSettingsTestCases[0]!);

      expect(queryByTestId('captcha-box')).toBeNull();
    });

    it.each([mockSignInMethodSettingsTestCases[1]!, mockSignInMethodSettingsTestCases[2]!])(
      'mounts the CAPTCHA box when a method sends a verification code directly (%#)',
      (...signInMethods) => {
        const { queryByTestId } = renderForm(signInMethods);

        expect(queryByTestId('captcha-box')).not.toBeNull();
      }
    );
  });
});
/* eslint-enable max-lines */

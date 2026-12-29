import { InteractionEvent, SignInIdentifier } from '@logto/schemas';
import { noop } from '@silverhand/essentials';
import { act, renderHook } from '@testing-library/react';
import { HTTPError, type NormalizedOptions } from 'ky';
import { type ReactNode } from 'react';
import { MemoryRouter } from 'react-router-dom';

import CaptchaContext, {
  type CaptchaContextType,
} from '@/Providers/CaptchaContextProvider/CaptchaContext';
import UserInteractionContext, {
  type UserInteractionContextType,
} from '@/Providers/UserInteractionContextProvider/UserInteractionContext';
import { sendVerificationCodeApi } from '@/apis/utils';
import { UserFlow } from '@/types';

import useSendVerificationCode from './use-send-verification-code';

const mockedNavigate = jest.fn();
const mockUsePhoneCountryCodeAllowlist = jest.fn();

jest.mock('@/apis/utils', () => ({
  sendVerificationCodeApi: jest.fn(),
}));

jest.mock('@/hooks/use-sie', () => ({
  usePhoneCountryCodeAllowlist: () => mockUsePhoneCountryCodeAllowlist(),
}));

jest.mock('./use-navigate-with-preserved-search-params', () => ({
  __esModule: true,
  default: () => mockedNavigate,
}));

jest.mock('./use-step-up-context', () => ({
  __esModule: true,
  default: () => ({ isPureStepUp: false }),
}));

const mockedSendVerificationCodeApi = sendVerificationCodeApi as jest.MockedFunction<
  typeof sendVerificationCodeApi
>;

const createHttpError = (code: string, message = code) =>
  new HTTPError(
    {
      status: 422,
      statusText: 'Unprocessable Entity',
      json: async () => ({ code, message }),
    } as unknown as Response,
    {} as Request,
    {} as NormalizedOptions
  );

const createUserInteractionValue = (): UserInteractionContextType => ({
  availableSsoConnectorsMap: new Map(),
  setSsoEmail: noop,
  ssoConnectors: [],
  setSsoConnectors: noop,
  setIdentifierInputValue: noop,
  setForgotPasswordIdentifierInputValue: noop,
  setVerificationId: jest.fn(),
  verificationIdsMap: {},
  hasBoundPasskey: false,
  setHasBoundPasskey: noop,
  hasEnteredPassword: () => false,
  setHasEnteredPassword: noop,
  clearInteractionContextSessionStorage: noop,
});

const renderSendVerificationCodeHook = (flow: UserFlow, executeCaptcha: jest.Mock) => {
  const captchaContextValue: CaptchaContextType = {
    isCaptchaRequired: true,
    captchaConfig: undefined,
    widgetRef: undefined,
    executeCaptcha,
  };

  return renderHook(() => useSendVerificationCode(flow), {
    wrapper: ({ children }: { readonly children: ReactNode }) => (
      <MemoryRouter>
        <CaptchaContext.Provider value={captchaContextValue}>
          <UserInteractionContext.Provider value={createUserInteractionValue()}>
            {children}
          </UserInteractionContext.Provider>
        </CaptchaContext.Provider>
      </MemoryRouter>
    ),
  });
};

describe('useSendVerificationCode', () => {
  beforeEach(() => {
    mockUsePhoneCountryCodeAllowlist.mockReturnValue([]);
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  it('skips executing CAPTCHA in the continue flow', async () => {
    const executeCaptcha = jest.fn().mockResolvedValue('mock-captcha-token');
    mockedSendVerificationCodeApi.mockResolvedValue({ verificationId: 'verification-id' });

    const { result } = renderSendVerificationCodeHook(UserFlow.Continue, executeCaptcha);

    await act(async () => {
      await result.current.onSubmit(
        { identifier: SignInIdentifier.Email, value: 'foo@logto.io' },
        InteractionEvent.Register
      );
    });

    expect(executeCaptcha).not.toHaveBeenCalled();
    expect(mockedSendVerificationCodeApi).toHaveBeenCalledWith(
      UserFlow.Continue,
      { type: SignInIdentifier.Email, value: 'foo@logto.io' },
      InteractionEvent.Register,
      undefined
    );
  });

  it('executes CAPTCHA and passes the token in the sign-in flow', async () => {
    const executeCaptcha = jest.fn().mockResolvedValue('mock-captcha-token');
    mockedSendVerificationCodeApi.mockResolvedValue({ verificationId: 'verification-id' });

    const { result } = renderSendVerificationCodeHook(UserFlow.SignIn, executeCaptcha);

    await act(async () => {
      await result.current.onSubmit({
        identifier: SignInIdentifier.Email,
        value: 'foo@logto.io',
      });
    });

    expect(executeCaptcha).toHaveBeenCalledTimes(1);
    expect(mockedSendVerificationCodeApi).toHaveBeenCalledWith(
      UserFlow.SignIn,
      { type: SignInIdentifier.Email, value: 'foo@logto.io' },
      undefined,
      'mock-captcha-token'
    );
  });

  it('rejects a disallowed phone before CAPTCHA and API calls', async () => {
    mockUsePhoneCountryCodeAllowlist.mockReturnValue(['86']);
    const executeCaptcha = jest.fn().mockResolvedValue('mock-captcha-token');

    const { result } = renderSendVerificationCodeHook(UserFlow.SignIn, executeCaptcha);

    await act(async () => {
      await result.current.onSubmit({
        identifier: SignInIdentifier.Phone,
        value: '14155550100',
      });
    });

    expect(executeCaptcha).not.toHaveBeenCalled();
    expect(mockedSendVerificationCodeApi).not.toHaveBeenCalled();
    expect(result.current.errorMessage).toBeTruthy();
  });

  it('maps the server phone-not-allowed error to the inline error message', async () => {
    mockUsePhoneCountryCodeAllowlist.mockReturnValue(['1']);
    const executeCaptcha = jest.fn().mockResolvedValue('mock-captcha-token');
    const message = 'This phone number is not allowed to receive verification codes.';
    mockedSendVerificationCodeApi.mockRejectedValueOnce(
      createHttpError('verification_code.phone_number_not_allowed', message)
    );

    const { result } = renderSendVerificationCodeHook(UserFlow.SignIn, executeCaptcha);

    await act(async () => {
      await result.current.onSubmit({
        identifier: SignInIdentifier.Phone,
        value: '14155550100',
      });
    });

    expect(mockedSendVerificationCodeApi).toHaveBeenCalledTimes(1);
    expect(result.current.errorMessage).toBe(message);
  });
});

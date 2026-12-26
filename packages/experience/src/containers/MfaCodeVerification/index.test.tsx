import resource from '@logto/phrases-experience';
import { SignInIdentifier } from '@logto/schemas';
import { assert } from '@silverhand/essentials';
import { act, fireEvent } from '@testing-library/react';
import { HTTPError } from 'ky';

import renderWithPageContext from '@/__mocks__/RenderWithPageContext';
import { setupI18nForTesting } from '@/jest.setup';

import MfaCodeVerification from '.';

const mockedSetToast = jest.fn();

jest.mock('@/hooks/use-toast', () => ({
  __esModule: true,
  default: () => ({ setToast: mockedSetToast }),
}));

const verificationError = (code: string, message: string) => {
  const response = { status: 400, json: async () => ({ code, message }) } as unknown as Response;
  return new HTTPError(response, {} as Request, {} as never);
};

describe('<MfaCodeVerification />', () => {
  beforeAll(async () => {
    await setupI18nForTesting(resource.en);
  });

  afterEach(() => {
    jest.useRealTimers();
    jest.clearAllMocks();
  });

  it.each([SignInIdentifier.Email, SignInIdentifier.Phone] as const)(
    'replaces the %s code mismatch with the attempt limit inline until resend',
    async (identifierType) => {
      jest.useFakeTimers();
      const mismatch = 'Invalid verification code.';
      const limit = 'Too many attempts. Please request a new verification code.';
      const verifyCode = jest
        .fn()
        .mockRejectedValueOnce(verificationError('verification_code.code_mismatch', mismatch))
        .mockRejectedValueOnce(verificationError('verification_code.exceed_max_try', limit));
      const resendCode = jest.fn().mockResolvedValue({ verificationId: 'resent-id' });
      const { getAllByRole, getByRole, queryByRole } = renderWithPageContext(
        <MfaCodeVerification
          identifierType={identifierType}
          verificationId="verification-id"
          verifyCode={verifyCode}
          resendCode={resendCode}
        />
      );
      const [firstInput] = getAllByRole('spinbutton');
      assert(firstInput, new Error('Verification code input not found'));

      await act(async () => {
        fireEvent.input(firstInput, { target: { value: '123456' } });
      });
      expect(verifyCode).toHaveBeenCalledWith('verification-id', '123456', identifierType);
      expect(getByRole('alert').textContent).toBe(mismatch);

      await act(async () => {
        fireEvent.input(firstInput, { target: { value: '654321' } });
      });
      act(() => {
        jest.advanceTimersByTime(60_000);
      });
      expect(getByRole('alert').textContent).toBe(limit);
      expect(mockedSetToast).not.toHaveBeenCalled();

      await act(async () => {
        fireEvent.click(getByRole('button', { name: 'Resend verification code' }));
      });
      expect(resendCode).toHaveBeenCalledWith(identifierType);
      expect(queryByRole('alert')).toBeNull();
    }
  );
});

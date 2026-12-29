import { SignInIdentifier } from '@logto/schemas';
import { assert } from '@silverhand/essentials';
import { fireEvent, waitFor } from '@testing-library/react';
import { HTTPError } from 'ky';

import renderWithPageContext from '@/__mocks__/RenderWithPageContext';
import { identifyWithVerificationCode } from '@/apis/experience';
import { UserFlow } from '@/types';

import VerificationCode from '.';

const mockedSetToast = jest.fn();

jest.mock('@/hooks/use-toast', () => ({
  __esModule: true,
  default: () => ({ setToast: mockedSetToast }),
}));

jest.mock('@/apis/experience', () => ({
  ...jest.requireActual('@/apis/experience'),
  identifyWithVerificationCode: jest.fn(),
}));

it.each([UserFlow.SignIn, UserFlow.ForgotPassword])(
  'shows only the latest verification error inline in %s',
  async (flow) => {
    mockedSetToast.mockClear();
    const { getAllByRole, getByRole } = renderWithPageContext(
      <VerificationCode
        flow={flow}
        identifier={{ type: SignInIdentifier.Phone, value: '12025550113' }}
        verificationId="verification-id"
      />
    );
    const [firstInput] = getAllByRole('spinbutton');
    assert(firstInput, new Error('Verification code input not found'));

    const submitCode = async (value: string, code: string, message: string, status = 400) => {
      const response = {
        status,
        json: async () => ({ code, message }),
      } as unknown as Response;
      jest
        .mocked(identifyWithVerificationCode)
        .mockRejectedValueOnce(new HTTPError(response, {} as Request, {} as never));

      fireEvent.input(firstInput, { target: { value } });

      await waitFor(() => {
        expect(getByRole('alert').textContent).toBe(message);
      });
      expect(mockedSetToast).not.toHaveBeenCalled();
    };

    await submitCode('123456', 'verification_code.code_mismatch', 'Invalid verification code.');
    await submitCode(
      '234567',
      'verification_code.provider_unavailable',
      'Unable to check the verification code right now. Please try again or request a new verification code.',
      502
    );
    await submitCode(
      '654321',
      'verification_code.exceed_max_try',
      'Please request a new verification code.'
    );
  }
);

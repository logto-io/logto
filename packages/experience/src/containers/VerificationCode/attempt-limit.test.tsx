import { SignInIdentifier } from '@logto/schemas';
import { assert } from '@silverhand/essentials';
import { fireEvent, waitFor } from '@testing-library/react';
import { HTTPError } from 'ky';

import renderWithPageContext from '@/__mocks__/RenderWithPageContext';
import { identifyWithVerificationCode } from '@/apis/experience';
import { UserFlow } from '@/types';

import VerificationCode from '.';

jest.mock('@/apis/experience', () => ({
  ...jest.requireActual('@/apis/experience'),
  identifyWithVerificationCode: jest.fn(),
}));

it.each([UserFlow.SignIn, UserFlow.ForgotPassword])(
  'replaces the inline mismatch message when the code reaches its attempt limit in %s',
  async (flow) => {
    const { getAllByRole, getByRole } = renderWithPageContext(
      <VerificationCode
        flow={flow}
        identifier={{ type: SignInIdentifier.Phone, value: '12025550113' }}
        verificationId="verification-id"
      />
    );
    const [firstInput] = getAllByRole('spinbutton');
    assert(firstInput, new Error('Verification code input not found'));

    const submitCode = async (value: string, code: string, message: string) => {
      const response = {
        status: 400,
        json: async () => ({ code, message }),
      } as unknown as Response;
      jest
        .mocked(identifyWithVerificationCode)
        .mockRejectedValueOnce(new HTTPError(response, {} as Request, {} as never));

      fireEvent.input(firstInput, { target: { value } });

      await waitFor(() => {
        expect(getByRole('alert').textContent).toBe(message);
      });
    };

    await submitCode('123456', 'verification_code.code_mismatch', 'Invalid verification code.');
    await submitCode(
      '654321',
      'verification_code.exceed_max_try',
      'Please request a new verification code.'
    );
  }
);

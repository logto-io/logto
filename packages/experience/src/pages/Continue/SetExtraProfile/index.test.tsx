import { InteractionEvent, MfaFactor } from '@logto/schemas';
import { fireEvent, waitFor } from '@testing-library/react';
import { HTTPError } from 'ky';

import renderWithPageContext from '@/__mocks__/RenderWithPageContext';
import SettingsProvider from '@/__mocks__/RenderWithPageContext/SettingsProvider';
import { fulfillProfile } from '@/apis/experience';

import SetExtraProfile from '.';

const mockedNavigate = jest.fn();

jest.mock('react-router-dom', () => ({
  ...jest.requireActual('react-router-dom'),
  useNavigate: () => mockedNavigate,
}));

jest.mock('@/apis/experience', () => ({
  ...jest.requireActual('@/apis/experience'),
  fulfillProfile: jest.fn(),
}));

describe('SetExtraProfile', () => {
  it('should replace itself in the history when continuing to MFA setup', async () => {
    const response = {
      status: 422,
      json: async () => ({
        code: 'user.missing_mfa',
        message: 'missing MFA',
        data: { availableFactors: [MfaFactor.TOTP, MfaFactor.WebAuthn] },
      }),
    } as unknown as Response;
    jest
      .mocked(fulfillProfile)
      .mockRejectedValueOnce(new HTTPError(response, {} as Request, {} as never));

    const { getByText } = renderWithPageContext(
      <SettingsProvider>
        <SetExtraProfile interactionEvent={InteractionEvent.Register} />
      </SettingsProvider>
    );

    fireEvent.click(getByText('action.continue'));

    await waitFor(() => {
      expect(mockedNavigate).toHaveBeenCalledWith(
        expect.objectContaining({ pathname: '/mfa-binding' }),
        expect.objectContaining({ replace: true })
      );
    });
  });
});

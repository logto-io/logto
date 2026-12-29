import { AgreeToTermsPolicy } from '@logto/schemas';
import { fireEvent, waitFor } from '@testing-library/react';
import { Route, Routes, useSearchParams } from 'react-router-dom';

import ConfirmModalProvider from '@/Providers/ConfirmModalProvider';
import UserInteractionContextProvider from '@/Providers/UserInteractionContextProvider';
import renderWithPageContext from '@/__mocks__/RenderWithPageContext';
import SettingsProvider from '@/__mocks__/RenderWithPageContext/SettingsProvider';
import { mockSignInExperienceSettings } from '@/__mocks__/logto';
import { socialConnectors } from '@/__mocks__/social-connectors';
import { identifyAndSubmitInteraction, verifySocialVerification } from '@/apis/experience';

import SocialCallback from '.';

jest.mock('i18next', () => ({
  ...jest.requireActual('i18next'),
  language: 'en',
}));

jest.mock('@/apis/experience', () => ({
  initInteraction: jest.fn().mockResolvedValue(undefined),
  verifySocialVerification: jest.fn().mockResolvedValue({ verificationId: 'foo' }),
  identifyAndSubmitInteraction: jest.fn().mockResolvedValue({ redirectTo: `/sign-in` }),
  getDirectSignIn: jest.fn().mockResolvedValue({}),
}));

jest.mock('@/hooks/use-global-redirect-to', () => ({
  __esModule: true,
  default: () => jest.fn(),
}));

jest.mock('react-router-dom', () => ({
  ...jest.requireActual('react-router-dom'),
  useSearchParams: jest.fn(),
}));

const mockUseSearchParameters = useSearchParams as jest.Mock;

describe('SocialCallbackPage — Google One Tap with the `Manual` terms policy', () => {
  const connectorId = socialConnectors[0]!.id;

  beforeEach(() => {
    jest.clearAllMocks();
  });

  const renderOneTapCallback = () => {
    mockUseSearchParameters.mockReturnValue([
      new URLSearchParams('google_one_tap_credential=foo'),
      jest.fn(),
    ]);

    return renderWithPageContext(
      <SettingsProvider
        settings={{
          ...mockSignInExperienceSettings,
          agreeToTermsPolicy: AgreeToTermsPolicy.Manual,
        }}
      >
        <ConfirmModalProvider>
          <UserInteractionContextProvider>
            <Routes>
              <Route path="/callback/social/:connectorId" element={<SocialCallback />} />
              <Route path="/sign-in" element={<div>Sign in page</div>} />
            </Routes>
          </UserInteractionContextProvider>
        </ConfirmModalProvider>
      </SettingsProvider>,
      { initialEntries: [`/callback/social/${connectorId}`] }
    );
  };

  it('should continue only after the user agrees to the terms', async () => {
    const { findByText } = renderOneTapCallback();
    const agreeButton = await findByText('Agree');

    expect(identifyAndSubmitInteraction).not.toBeCalled();

    fireEvent.click(agreeButton);

    await waitFor(() => {
      expect(identifyAndSubmitInteraction).toBeCalledWith({ verificationId: 'foo' });
    });
    expect(verifySocialVerification).toBeCalledTimes(1);
  });

  it('should verify the credential and hide the loading layer before asking for agreement', async () => {
    const { findByText, container } = renderOneTapCallback();

    expect(container.querySelector('.overlay')).not.toBeNull();

    await findByText('Agree');

    expect(verifySocialVerification).toBeCalledTimes(1);
    expect(container.querySelector('.overlay')).toBeNull();
  });

  it('should return to the sign-in page when the user declines the terms', async () => {
    const { findByText } = renderOneTapCallback();

    fireEvent.click(await findByText('action.cancel'));

    expect(await findByText('Sign in page')).not.toBeNull();
    expect(identifyAndSubmitInteraction).not.toBeCalled();
  });
});

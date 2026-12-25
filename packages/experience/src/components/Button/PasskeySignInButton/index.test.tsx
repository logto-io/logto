import { AgreeToTermsPolicy, type WebAuthnAuthenticationOptions } from '@logto/schemas';
import { act, fireEvent } from '@testing-library/react';

import WebAuthnContext, {
  type WebAuthnContextType,
} from '@/Providers/WebAuthnContextProvider/WebAuthnContext';
import renderWithPageContext from '@/__mocks__/RenderWithPageContext';

import PasskeySignInButton from '.';

const mockHandleVerifyPasskey = jest.fn();
const mockTermsValidation = jest.fn();
const mockUseTerms = jest.fn();

jest.mock('@simplewebauthn/browser', () => ({
  browserSupportsWebAuthn: () => true,
}));

jest.mock('@/hooks/use-passkey-sign-in', () => ({
  __esModule: true,
  default: () => ({ handleVerifyPasskey: mockHandleVerifyPasskey }),
}));

jest.mock('@/hooks/use-terms', () => ({
  __esModule: true,
  default: () => mockUseTerms(),
}));

const authenticationOptions: WebAuthnAuthenticationOptions = { challenge: 'challenge' };

const context: WebAuthnContextType = {
  authenticationOptions,
  isLoading: false,
  isPasskeyFlowProcessing: false,
  markAuthenticationOptionsConsumed: jest.fn(),
  setIsPasskeyFlowProcessing: jest.fn(),
  abortConditionalUI: jest.fn(),
  setConditionalUIAbortController: jest.fn(),
};

const clickButton = async (agreeToTermsPolicy: AgreeToTermsPolicy) => {
  mockUseTerms.mockReturnValue({ termsValidation: mockTermsValidation, agreeToTermsPolicy });

  const { getByRole } = renderWithPageContext(
    <WebAuthnContext.Provider value={context}>
      <PasskeySignInButton />
    </WebAuthnContext.Provider>
  );

  await act(async () => {
    fireEvent.click(getByRole('button'));
  });
};

describe('PasskeySignInButton', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('continues without a terms check when the policy is not `Manual`', async () => {
    await clickButton(AgreeToTermsPolicy.ManualRegistrationOnly);

    expect(mockTermsValidation).not.toBeCalled();
    expect(mockHandleVerifyPasskey).toBeCalledTimes(1);
  });

  it('continues after the user agrees to the terms', async () => {
    mockTermsValidation.mockResolvedValueOnce(true);
    await clickButton(AgreeToTermsPolicy.Manual);

    expect(mockHandleVerifyPasskey).toBeCalledTimes(1);
  });

  it('stops and keeps the autofill available when the user declines the terms', async () => {
    mockTermsValidation.mockResolvedValueOnce(false);
    await clickButton(AgreeToTermsPolicy.Manual);

    expect(mockHandleVerifyPasskey).not.toBeCalled();
    expect(context.abortConditionalUI).not.toBeCalled();
  });
});

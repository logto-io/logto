import { AgreeToTermsPolicy, type WebAuthnAuthenticationOptions } from '@logto/schemas';
import { act, renderHook, waitFor } from '@testing-library/react';
import { type ReactNode } from 'react';
import { MemoryRouter } from 'react-router-dom';

import WebAuthnContext, {
  type WebAuthnContextType,
} from '@/Providers/WebAuthnContextProvider/WebAuthnContext';
import { initInteraction, verifySignInPasskey } from '@/apis/experience';

import usePasskeyAutofillConditionalUI from './use-passkey-autofill-conditional-ui';

const mockUseTerms = jest.fn();

jest.mock('@simplewebauthn/browser', () => ({
  browserSupportsWebAuthnAutofill: async () => true,
}));

jest.mock('@/apis/experience', () => ({
  initInteraction: jest.fn(),
  verifySignInPasskey: jest.fn(),
}));

jest.mock('@/utils/webauthn', () => ({
  toPublicKeyRequest: jest.fn(),
  toAuthenticationResponseJSON: jest.fn().mockReturnValue({}),
}));

jest.mock('./use-sie', () => ({
  useSieMethods: () => ({ passkeySignIn: { enabled: true, allowAutofill: true } }),
}));

jest.mock('./use-submit-interaction-error-handler', () => {
  const handlers = {};

  return { __esModule: true, default: () => handlers };
});

jest.mock('./use-terms', () => ({
  __esModule: true,
  default: () => mockUseTerms(),
}));

class MockPublicKeyCredential {
  get type() {
    return 'public-key';
  }
}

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

const wrapper = ({ children }: { readonly children: ReactNode }) => (
  <MemoryRouter>
    <WebAuthnContext.Provider value={context}>{children}</WebAuthnContext.Provider>
  </MemoryRouter>
);

const getCredential = jest.fn();

const mockTerms = (isAgreed: boolean, agreeToTermsPolicy = AgreeToTermsPolicy.Manual) => {
  const termsValidation = jest.fn().mockResolvedValue(isAgreed);
  mockUseTerms.mockReturnValue({ termsValidation, agreeToTermsPolicy });

  return termsValidation;
};

/** Render the hook with a pending browser prompt, and return a function that picks a passkey. */
const renderPendingPrompt = async () => {
  const resolvers: Array<(credential: unknown) => void> = [];
  getCredential.mockImplementation(
    async () =>
      new Promise((resolve) => {
        // eslint-disable-next-line @silverhand/fp/no-mutating-methods -- expose the resolver to the test
        resolvers.push(resolve);
      })
  );

  const { rerender } = renderHook(() => usePasskeyAutofillConditionalUI(), { wrapper });
  await waitFor(() => {
    expect(getCredential).toBeCalledTimes(1);
  });

  return {
    rerender,
    pickPasskey: async () =>
      act(async () => {
        resolvers[0]?.(new MockPublicKeyCredential());
      }),
  };
};

describe('usePasskeyAutofillConditionalUI', () => {
  beforeAll(() => {
    // eslint-disable-next-line @silverhand/fp/no-mutating-methods -- not implemented in jsdom
    Object.defineProperty(window, 'PublicKeyCredential', { value: MockPublicKeyCredential });
    // eslint-disable-next-line @silverhand/fp/no-mutating-methods -- not implemented in jsdom
    Object.defineProperty(navigator, 'credentials', { value: { get: getCredential } });
  });

  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('signs in without a terms check when the policy is not `Manual`', async () => {
    const termsValidation = mockTerms(false, AgreeToTermsPolicy.ManualRegistrationOnly);
    const { pickPasskey } = await renderPendingPrompt();
    await pickPasskey();

    expect(termsValidation).not.toBeCalled();
    expect(verifySignInPasskey).toBeCalledTimes(1);
  });

  it('does not submit the passkey and renews the options when the user declines', async () => {
    mockTerms(false);
    const { pickPasskey } = await renderPendingPrompt();
    await pickPasskey();

    expect(initInteraction).not.toBeCalled();
    expect(verifySignInPasskey).not.toBeCalled();
    expect(context.markAuthenticationOptionsConsumed).toBeCalledTimes(1);
  });

  it('uses an agreement given while the prompt is pending, without restarting it', async () => {
    const staleValidation = mockTerms(false);
    const { pickPasskey, rerender } = await renderPendingPrompt();

    mockTerms(true);
    rerender();
    await pickPasskey();

    expect(getCredential).toBeCalledTimes(1);
    expect(staleValidation).not.toBeCalled();
    expect(verifySignInPasskey).toBeCalledTimes(1);
  });
});

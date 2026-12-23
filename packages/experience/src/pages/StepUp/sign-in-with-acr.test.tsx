import {
  type InteractionAuthenticationContext,
  InteractionEvent,
  LogtoAcr,
  MfaFactor,
  MissingProfile,
  type RequestErrorBody,
} from '@logto/schemas';
import { screen, waitFor } from '@testing-library/react';

import StepUpContext from '@/Providers/StepUpContextProvider/StepUpContext';
import renderWithPageContext from '@/__mocks__/RenderWithPageContext';
import { type ErrorHandlers } from '@/hooks/use-error-handler';

import StepUp from '.';

const mockedNavigate = jest.fn();
const mockedSubmitInteraction = jest.fn();
const mockedHandleError = jest.fn(async (error: RequestErrorBody, handlers?: ErrorHandlers) =>
  handlers?.[error.code]?.(error)
);

jest.mock('@/apis/experience', () => ({ submitInteraction: () => mockedSubmitInteraction() }));
jest.mock('@/hooks/use-error-handler', () => ({
  __esModule: true,
  default: () => mockedHandleError,
}));
jest.mock('@/hooks/use-navigate-with-preserved-search-params', () => ({
  __esModule: true,
  default: () => mockedNavigate,
}));

const stepUpContext = {
  isPureStepUp: false,
  isLoading: false,
  isLoaded: true,
  load: jest.fn(async () => true),
  refetch: jest.fn(),
};

const renderStepUp = (
  error: RequestErrorBody,
  overrides?: Partial<InteractionAuthenticationContext>
) => {
  mockedSubmitInteraction.mockRejectedValueOnce(error);
  const authenticationContext: InteractionAuthenticationContext = {
    requestedAcrValues: [LogtoAcr.FirstFactor],
    selectedAcr: LogtoAcr.FirstFactor,
    availableMethods: [],
    establishableMethods: [],
    enrollableFactors: [],
    subjectProofConnectors: [],
    maskedIdentifiers: {},
    ...overrides,
  };

  renderWithPageContext(
    <StepUpContext.Provider value={{ ...stepUpContext, authenticationContext }}>
      <StepUp />
    </StepUpContext.Provider>
  );
};

describe('StepUp in a sign-in with requested ACR', () => {
  afterEach(() => {
    jest.clearAllMocks();
  });

  it.each([
    {
      code: 'session.mfa.require_mfa_verification' as const,
      data: { availableFactors: [MfaFactor.TOTP] },
      pathname: '/mfa-verification/Totp',
      state: { availableFactors: [MfaFactor.TOTP] },
    },
    {
      code: 'user.missing_mfa' as const,
      data: { availableFactors: [MfaFactor.TOTP, MfaFactor.WebAuthn] },
      pathname: '/mfa-binding',
      state: { availableFactors: [MfaFactor.TOTP, MfaFactor.WebAuthn] },
    },
    {
      code: 'user.missing_profile' as const,
      data: { missingProfile: [MissingProfile.username] },
      pathname: '/continue/username',
      state: { interactionEvent: InteractionEvent.SignIn },
    },
    {
      code: 'session.trusted_device_suggest_opt_in' as const,
      data: { durationDays: 30 },
      pathname: '/trusted-device',
      state: { durationDays: 30, interactionEvent: InteractionEvent.SignIn },
    },
  ])('continues to $pathname on $code', async ({ code, data, pathname, state }) => {
    renderStepUp({ code, message: '', data });

    await waitFor(() => {
      expect(mockedNavigate).toHaveBeenCalledTimes(1);
    });
    expect(mockedNavigate).toHaveBeenCalledWith(expect.objectContaining({ pathname }), {
      replace: true,
      state,
    });
  });

  it('opens the enrollment page with the state from the submission error', async () => {
    const availableFactors = [MfaFactor.TOTP, MfaFactor.WebAuthn];
    renderStepUp(
      { code: 'user.missing_mfa', message: '', data: { availableFactors } },
      { enrollableFactors: availableFactors }
    );

    await waitFor(() => {
      expect(mockedNavigate).toHaveBeenCalledTimes(1);
    });
    expect(mockedNavigate).toHaveBeenCalledWith(
      { pathname: '/mfa-binding' },
      { replace: true, state: { availableFactors } }
    );
  });

  it('renders the no-method page when the requested ACR is not satisfied', async () => {
    renderStepUp({ code: 'session.step_up.acr_not_satisfied', message: '', data: undefined });

    expect(await screen.findByText('step_up.no_method_available')).not.toBeNull();
    expect(mockedNavigate).not.toHaveBeenCalled();
  });
});

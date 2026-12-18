import {
  AgreeToTermsPolicy,
  experience,
  InteractionEvent,
  MfaFactor,
  type RequestErrorBody,
  VerificationType,
} from '@logto/schemas';
import { renderHook, waitFor } from '@testing-library/react';
import { HTTPError } from 'ky';
import { Route, Routes, useLocation, useNavigationType } from 'react-router-dom';

import UserInteractionContextProvider from '@/Providers/UserInteractionContextProvider';
import renderWithPageContext from '@/__mocks__/RenderWithPageContext';
import SettingsProvider from '@/__mocks__/RenderWithPageContext/SettingsProvider';
import { mockSignInExperienceSettings, mockSsoConnectors } from '@/__mocks__/logto';
import { registerWithVerifiedIdentifier, signInWithSso } from '@/apis/experience';
import useSessionStorage, { StorageKeys } from '@/hooks/use-session-storages';
import { type SignInExperienceResponse, UserMfaFlow } from '@/types';
import { generateState, storeState } from '@/utils/social-connectors';

import SocialCallback from '.';

jest.mock('@/apis/experience', () => ({
  registerWithVerifiedIdentifier: jest.fn(),
  signInWithSso: jest.fn(),
  createBackupCode: jest.fn().mockResolvedValue({ verificationId: 'baz', codes: ['code'] }),
}));

const mockedRegisterWithVerifiedIdentifier = registerWithVerifiedIdentifier as jest.MockedFunction<
  typeof registerWithVerifiedIdentifier
>;
const mockedSignInWithSso = signInWithSso as jest.MockedFunction<typeof signInWithSso>;

const connectorId = mockSsoConnectors[0]!.id;

const sieSettings: SignInExperienceResponse = {
  ...mockSignInExperienceSettings,
  ssoConnectors: mockSsoConnectors,
  agreeToTermsPolicy: AgreeToTermsPolicy.Automatic,
};

const trackLocation = jest.fn();

const LocationTracker = () => {
  trackLocation(useLocation(), useNavigationType());

  return null;
};

const createRequestError = (body: RequestErrorBody) => {
  const response = {
    status: 400,
    statusText: 'Bad Request',
    json: async () => body,
  } as unknown as Response;

  return new HTTPError(response, {} as Request, {} as never);
};

describe.each([
  {
    flow: 'sign-in',
    interactionEvent: InteractionEvent.SignIn,
    rejectWith: (error: RequestErrorBody) => {
      mockedSignInWithSso.mockRejectedValueOnce(createRequestError(error));
    },
  },
  {
    flow: 'registration',
    interactionEvent: InteractionEvent.Register,
    rejectWith: (error: RequestErrorBody) => {
      mockedSignInWithSso.mockRejectedValueOnce(
        createRequestError({
          code: 'user.sso_identity_not_exist',
          message: 'SSO identity does not exist.',
          data: undefined,
        })
      );
      mockedRegisterWithVerifiedIdentifier.mockRejectedValueOnce(createRequestError(error));
    },
  },
])(
  'SocialCallbackPage — single sign-on MFA errors on $flow',
  ({ interactionEvent, rejectWith }) => {
    const { result } = renderHook(() => useSessionStorage());

    beforeAll(() => {
      result.current.set(StorageKeys.verificationIds, { [VerificationType.EnterpriseSso]: 'bar' });
    });

    beforeEach(() => {
      jest.clearAllMocks();
    });

    const renderCallback = (error: RequestErrorBody) => {
      const state = generateState();
      storeState(state, connectorId);

      rejectWith(error);

      renderWithPageContext(
        <SettingsProvider settings={sieSettings}>
          <UserInteractionContextProvider>
            <LocationTracker />
            <Routes>
              <Route path="/callback/social/:connectorId" element={<SocialCallback />} />
              <Route path="*" element={null} />
            </Routes>
          </UserInteractionContextProvider>
        </SettingsProvider>,
        { initialEntries: [`/callback/social/${connectorId}?state=${state}&code=foo`] }
      );
    };

    it.each([
      {
        code: 'session.mfa.require_mfa_verification',
        data: { availableFactors: [MfaFactor.TOTP] },
        pathname: `/${UserMfaFlow.MfaVerification}/${MfaFactor.TOTP}`,
      },
      {
        code: 'user.missing_mfa',
        data: { availableFactors: [MfaFactor.TOTP, MfaFactor.WebAuthn] },
        pathname: `/${UserMfaFlow.MfaBinding}`,
      },
      { code: 'user.suggest_mfa', data: undefined, pathname: '/mfa-onboarding' },
      {
        code: 'session.mfa.suggest_additional_mfa',
        data: { availableFactors: [MfaFactor.TOTP, MfaFactor.WebAuthn], suggestion: true },
        pathname: `/${UserMfaFlow.MfaBinding}`,
      },
      {
        code: 'session.mfa.backup_code_required',
        data: undefined,
        pathname: `/${UserMfaFlow.MfaBinding}/${MfaFactor.BackupCode}`,
      },
    ] as const)('should navigate to $pathname on $code', async ({ code, data, pathname }) => {
      renderCallback({ code, message: 'MFA is required.', data });

      await waitFor(() => {
        expect(trackLocation).toHaveBeenLastCalledWith(
          expect.objectContaining({ pathname }),
          'REPLACE'
        );
      });
    });

    it('should navigate to the trusted device page on session.trusted_device_suggest_opt_in', async () => {
      renderCallback({
        code: 'session.trusted_device_suggest_opt_in',
        message: 'Trust this device?',
        data: { durationDays: 30 },
      });

      await waitFor(() => {
        expect(trackLocation).toHaveBeenLastCalledWith(
          expect.objectContaining({
            pathname: `/${experience.routes.trustedDevice}`,
            state: { durationDays: 30, interactionEvent },
          }),
          'REPLACE'
        );
      });
    });
  }
);

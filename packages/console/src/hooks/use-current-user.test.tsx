import { useLogto } from '@logto/react';
import { type UserProfileResponse } from '@logto/schemas';
import { noop } from '@silverhand/essentials';
import { act, renderHook, waitFor } from '@testing-library/react';
import { type ReactNode } from 'react';
import { SWRConfig } from 'swr';

import useAccountApi from './use-account-api';
import useCurrentUser from './use-current-user';

const mockGet = jest.fn();
const mockPatch = jest.fn();
const mockSignOut = jest.fn();

jest.mock('@logto/react', () => ({ useLogto: jest.fn() }));
jest.mock('react-i18next', () => ({
  useTranslation: () => ({ t: (key: string) => key }),
}));
jest.mock('./use-api', () => ({
  RequestError: class RequestError extends Error {
    constructor(
      readonly status: number,
      readonly body?: unknown
    ) {
      super(`Request failed with status ${status}`);
    }
  },
}));
jest.mock('./use-account-api', () => ({
  __esModule: true,
  default: jest.fn(),
}));
jest.mock('./use-sign-out', () => ({
  __esModule: true,
  default: () => ({ signOut: mockSignOut }),
}));
jest.mock('./use-redirect-uri', () => ({
  __esModule: true,
  default: () => new URL('https://cloud.logto.io/'),
}));

const renderCurrentUser = () =>
  renderHook(() => useCurrentUser(), {
    wrapper: ({ children }: { readonly children: ReactNode }) => (
      <SWRConfig
        value={{ provider: () => new Map(), dedupingInterval: 0, shouldRetryOnError: false }}
      >
        {children}
      </SWRConfig>
    ),
  });

const mockUser = {
  id: 'user-1',
  customData: {},
} as unknown as UserProfileResponse;

describe('useCurrentUser', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    jest.mocked(useLogto).mockReturnValue({
      isAuthenticated: true,
    } as ReturnType<typeof useLogto>);
    jest.mocked(useAccountApi).mockReturnValue({
      get: mockGet,
      patch: mockPatch,
    } as unknown as ReturnType<typeof useAccountApi>);
  });

  it('stays loaded when a background refresh fails after initial load', async () => {
    const refreshError = new Error('Request timed out');
    const updatedUser: UserProfileResponse = {
      ...mockUser,
      customData: { theme: 'dark' },
    };

    mockGet
      .mockReturnValueOnce({ json: jest.fn().mockResolvedValue(mockUser) })
      .mockReturnValueOnce({ json: jest.fn().mockRejectedValue(refreshError) })
      .mockReturnValueOnce({ json: jest.fn().mockResolvedValue(updatedUser) });

    const { result } = renderCurrentUser();

    await waitFor(() => {
      expect(result.current.user).toEqual(mockUser);
    });
    expect(result.current.isLoaded).toBe(true);
    expect(result.current.error).toBeUndefined();

    await act(async () => {
      await result.current.reload().catch(noop);
    });

    await waitFor(() => {
      expect(result.current.error).toBe(refreshError);
    });
    expect(result.current.user).toEqual(mockUser);
    expect(result.current.isLoading).toBe(false);
    expect(result.current.isLoaded).toBe(true);

    await act(async () => {
      await result.current.reload();
    });

    await waitFor(() => {
      expect(result.current.user).toEqual(updatedUser);
    });
    expect(result.current.error).toBeUndefined();
    expect(result.current.isLoaded).toBe(true);
  });

  it('remains unloaded when the initial profile request fails', async () => {
    const initialError = new Error('Request timed out');
    mockGet.mockReturnValueOnce({ json: jest.fn().mockRejectedValue(initialError) });

    const { result } = renderCurrentUser();

    await waitFor(() => {
      expect(result.current.error).toBe(initialError);
    });
    expect(result.current.user).toBeUndefined();
    expect(result.current.isLoading).toBe(false);
    expect(result.current.isLoaded).toBe(false);
  });

  it('reports loaded without fetching when unauthenticated', () => {
    jest.mocked(useLogto).mockReturnValue({
      isAuthenticated: false,
    } as ReturnType<typeof useLogto>);

    const { result } = renderCurrentUser();

    expect(mockGet).not.toHaveBeenCalled();
    expect(result.current.user).toBeUndefined();
    expect(result.current.isLoading).toBe(false);
    expect(result.current.error).toBeUndefined();
    expect(result.current.isLoaded).toBe(true);
  });
});

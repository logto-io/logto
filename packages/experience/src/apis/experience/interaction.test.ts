import { SignInIdentifier } from '@logto/schemas';

import { searchKeys } from '@/shared/utils/search-parameters';
import { getLastSignInMethod, saveLastSignInMethod } from '@/utils/last-sign-in-method';

import api from '../api';

import { experienceApiRoutes } from './const';
import { setTrustedDeviceOptInDecision, submitInteraction } from './interaction';

jest.mock('../api', () => ({
  __esModule: true,
  default: {
    post: jest.fn(),
  },
}));

const mockedApiPost = api.post as jest.MockedFunction<typeof api.post>;

const mockSubmit = (response: unknown) => {
  const json = jest.fn().mockResolvedValue(response);
  mockedApiPost.mockReturnValueOnce({ json } as unknown as ReturnType<typeof api.post>);
};

describe('interaction experience APIs', () => {
  afterEach(() => {
    jest.clearAllMocks();
  });

  describe('last sign-in method', () => {
    beforeEach(() => {
      sessionStorage.setItem(searchKeys.appId, 'app-a');
    });

    afterEach(() => {
      jest.restoreAllMocks();
      sessionStorage.clear();
      localStorage.clear();
    });

    it('remembers only the method for the current application', async () => {
      const signInMethod = { type: 'social', connectorId: 'github' };
      mockSubmit({ redirectTo: '/callback', signInMethod });
      await submitInteraction();

      expect(JSON.parse(localStorage.getItem('logto:last-sign-in-method:app-a') ?? 'null')).toEqual(
        signInMethod
      );
      const later = Date.now() + 365 * 24 * 60 * 60 * 1000;
      jest.spyOn(Date, 'now').mockReturnValue(later);
      expect(getLastSignInMethod()).toEqual(signInMethod);
      sessionStorage.setItem(searchKeys.appId, 'app-b');
      expect(getLastSignInMethod()).toBeUndefined();
    });

    it('preserves the hint on failure or an unrelated redirect and clears it on null', async () => {
      const method = { type: 'identifier', identifier: SignInIdentifier.Email } as const;
      saveLastSignInMethod(method);
      const json = jest.fn().mockRejectedValue(new Error('MFA required'));
      mockedApiPost.mockReturnValueOnce({ json } as unknown as ReturnType<typeof api.post>);
      await expect(submitInteraction()).rejects.toThrow('MFA required');
      expect(getLastSignInMethod()).toEqual(method);

      mockSubmit({ redirectTo: '/callback' });
      await submitInteraction();
      expect(getLastSignInMethod()).toEqual(method);

      mockSubmit({ redirectTo: '/callback', signInMethod: null });
      await submitInteraction();
      expect(getLastSignInMethod()).toBeUndefined();
    });

    it('still redirects when storage is unavailable', async () => {
      jest.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
        throw new Error('Storage unavailable');
      });
      const response = {
        redirectTo: '/callback',
        signInMethod: { type: 'identifier', identifier: SignInIdentifier.Email },
      };
      mockSubmit(response);
      await expect(submitInteraction()).resolves.toEqual(response);
    });
  });

  it.each([true, false])(
    'records trusted-device decision %s before submitting the interaction',
    async (trusted) => {
      const response = { redirectTo: '/callback' };
      const json = jest.fn().mockResolvedValue(response);
      mockedApiPost
        .mockReturnValueOnce({} as ReturnType<typeof api.post>)
        .mockReturnValueOnce({ json } as unknown as ReturnType<typeof api.post>);

      await expect(setTrustedDeviceOptInDecision(trusted)).resolves.toEqual(response);

      expect(mockedApiPost).toHaveBeenNthCalledWith(
        1,
        `${experienceApiRoutes.profile}/trusted-device`,
        { json: { trusted } }
      );
      expect(mockedApiPost).toHaveBeenNthCalledWith(2, experienceApiRoutes.submit);
    }
  );

  it('does not submit when recording the trusted-device decision fails', async () => {
    const error = new Error('Failed to record trusted-device decision');
    mockedApiPost.mockRejectedValueOnce(error);

    await expect(setTrustedDeviceOptInDecision(true)).rejects.toBe(error);

    expect(mockedApiPost).toBeCalledTimes(1);
  });

  it('submits directly when trusted-device opt-in is not selected', async () => {
    const json = jest.fn().mockResolvedValue({ redirectTo: '/callback' });
    mockedApiPost.mockReturnValueOnce({ json } as unknown as ReturnType<typeof api.post>);

    await submitInteraction();

    expect(mockedApiPost).toBeCalledTimes(1);
    expect(mockedApiPost).toBeCalledWith(experienceApiRoutes.submit);
  });
});

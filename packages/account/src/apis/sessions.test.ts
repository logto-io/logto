/** @jest-environment node */
import ky, { HTTPError, type Options } from 'ky';

import { revokeApplicationAccess, revokeGrant } from './sessions';

const mockFetch = jest.fn();

jest.mock('@ac/constants/env', () => ({ isDevFeaturesEnabled: true }));

// Use Ky's real response handling and retries with an absolute URL for Node's fetch API.
jest.mock('./base-ky', () => ({
  createAuthenticatedKy: () => ({
    delete: async (path: string, options?: Options) =>
      ky.delete(new URL(path, 'https://example.com'), { ...options, fetch: mockFetch }),
  }),
}));

describe('Third-party app revocation', () => {
  beforeEach(() => {
    mockFetch.mockReset();
  });

  it.each([revokeApplicationAccess, revokeGrant])(
    'treats session cleanup failure as success without repeating %p',
    async (revoke) => {
      mockFetch.mockImplementation(async () =>
        Response.json({ code: 'oidc.failed_to_cleanup_session_authorization' }, { status: 500 })
      );
      await revoke('token', 'id');
      expect(mockFetch).toHaveBeenCalledTimes(1);
    }
  );

  it('preserves the server error if a grant could not be revoked', async () => {
    const failure = { code: 'oidc.failed_to_revoke_grant', message: 'Grant still active.' };
    mockFetch.mockImplementation(async () => Response.json(failure, { status: 500 }));
    const error: unknown = await revokeApplicationAccess('token', 'id').catch(
      (error: unknown) => error
    );
    expect(error).toBeInstanceOf(HTTPError);
    if (error instanceof HTTPError) {
      await expect(error.response.json()).resolves.toEqual(failure);
    }
  });
});

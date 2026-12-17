import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import {
  ClientCredentials,
  ClientCredentialsError,
  type ClientCredentialsOptions,
} from './client-credentials.js';

const mockFetch = vi.fn();

describe('ClientCredentials expectedScopes subset validation', () => {
  const defaultOptions: ClientCredentialsOptions = {
    clientId: 'test-client-id',
    clientSecret: 'test-client-secret',
    tokenEndpoint: 'https://example.com/token',
  };

  beforeEach(() => {
    vi.resetAllMocks();
    vi.stubGlobal('fetch', mockFetch);
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
    vi.useRealTimers();
  });

  it('should accept an exact match regardless of scope order without warning', async () => {
    // eslint-disable-next-line @typescript-eslint/no-empty-function -- Silence unexpected warnings if any.
    const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {});
    mockFetch.mockResolvedValueOnce({
      ok: true,
      json: vi.fn().mockResolvedValue({
        access_token: 'scoped-token',
        expires_in: 3600,
        scope: 'create:users read:users',
      }),
    });

    const credentials = new ClientCredentials({
      ...defaultOptions,
      expectedScopes: ['read:users', 'create:users'],
    });

    const first = await credentials.getAccessToken();
    const second = await credentials.getAccessToken();

    expect(first.value).toBe('scoped-token');
    expect(second.value).toBe('scoped-token');
    expect(mockFetch).toHaveBeenCalledTimes(1);
    expect(warnSpy).not.toHaveBeenCalled();
  });

  it('should cache and warn once per missing scope set on subset grant', async () => {
    // eslint-disable-next-line @typescript-eslint/no-empty-function -- Silence expected warnings in this test.
    const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {});
    mockFetch
      .mockResolvedValueOnce({
        ok: true,
        json: vi.fn().mockResolvedValue({
          access_token: 'subset-token-1',
          expires_in: 100,
          scope: '  read:users   create:users  read:users ',
        }),
      })
      .mockResolvedValueOnce({
        ok: true,
        json: vi.fn().mockResolvedValue({
          access_token: 'subset-token-2',
          expires_in: 100,
          scope: 'create:users read:users',
        }),
      })
      .mockResolvedValueOnce({
        ok: true,
        json: vi.fn().mockResolvedValue({
          access_token: 'subset-token-3',
          expires_in: 3600,
          scope: 'read:users',
        }),
      });

    const credentials = new ClientCredentials({
      ...defaultOptions,
      expectedScopes: ['read:users', 'create:users', 'update:users'],
    });

    // First fetch grants 2 of 3 scopes -> caches token and warns once for `update:users`.
    const first = await credentials.getAccessToken();
    const cached = await credentials.getAccessToken();
    expect(first.value).toBe('subset-token-1');
    expect(cached.value).toBe('subset-token-1');
    expect(mockFetch).toHaveBeenCalledTimes(1);
    expect(warnSpy).toHaveBeenCalledTimes(1);
    expect(warnSpy).toHaveBeenLastCalledWith(
      'The access token was granted a subset of requested scopes. Missing scopes: "update:users". Granted scopes: "read:users create:users". Requests requiring missing scopes may fail with 403.'
    );

    // Refresh returns the same subset in a different order -> should not warn again.
    vi.advanceTimersByTime(100 * 1000);
    const refreshedSameMissing = await credentials.getAccessToken();
    expect(refreshedSameMissing.value).toBe('subset-token-2');
    expect(mockFetch).toHaveBeenCalledTimes(2);
    expect(warnSpy).toHaveBeenCalledTimes(1);

    // Refresh returns a smaller subset -> warns once for the new missing scope set.
    vi.advanceTimersByTime(100 * 1000);
    const refreshedNewMissing = await credentials.getAccessToken();
    expect(refreshedNewMissing.value).toBe('subset-token-3');
    expect(mockFetch).toHaveBeenCalledTimes(3);
    expect(warnSpy).toHaveBeenCalledTimes(2);
    expect(warnSpy).toHaveBeenLastCalledWith(
      'The access token was granted a subset of requested scopes. Missing scopes: "create:users update:users". Granted scopes: "read:users". Requests requiring missing scopes may fail with 403.'
    );
  });

  it.each([undefined, '', '   ', 123])(
    'should throw without caching when returned scope is empty or invalid (%s)',
    async (returnedScope) => {
      // eslint-disable-next-line @typescript-eslint/no-empty-function -- Silence unexpected warnings if any.
      const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {});
      mockFetch
        .mockResolvedValueOnce({
          ok: true,
          json: vi.fn().mockResolvedValue({
            access_token: 'empty-scope-token',
            expires_in: 3600,
            ...(returnedScope === undefined ? {} : { scope: returnedScope }),
          }),
        })
        .mockResolvedValueOnce({
          ok: true,
          json: vi.fn().mockResolvedValue({
            access_token: 'valid-token',
            expires_in: 3600,
            scope: 'read:users',
          }),
        });

      const credentials = new ClientCredentials({
        ...defaultOptions,
        expectedScopes: ['read:users'],
      });

      await expect(credentials.getAccessToken()).rejects.toThrow(
        new ClientCredentialsError(
          'None of the requested scopes were granted to this application: read:users. Check its machine-to-machine roles, see https://a.logto.io/m2m-mapi.'
        )
      );
      expect(warnSpy).not.toHaveBeenCalled();

      // Since the rejected token was not cached, a subsequent call fetches again and succeeds.
      const recovered = await credentials.getAccessToken();
      expect(recovered.value).toBe('valid-token');
      expect(mockFetch).toHaveBeenCalledTimes(2);
    }
  );

  it.each(['read:users delete:users', 'all', 'delete:users'])(
    'should throw without caching when returned scope includes unexpected scopes (%s)',
    async (returnedScope) => {
      // eslint-disable-next-line @typescript-eslint/no-empty-function -- Silence unexpected warnings if any.
      const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {});
      mockFetch
        .mockResolvedValueOnce({
          ok: true,
          json: vi.fn().mockResolvedValue({
            access_token: 'unexpected-scope-token',
            expires_in: 3600,
            scope: returnedScope,
          }),
        })
        .mockResolvedValueOnce({
          ok: true,
          json: vi.fn().mockResolvedValue({
            access_token: 'valid-token',
            expires_in: 3600,
            scope: 'read:users',
          }),
        });

      const credentials = new ClientCredentials({
        ...defaultOptions,
        expectedScopes: ['read:users'],
      });

      await expect(credentials.getAccessToken()).rejects.toThrow(ClientCredentialsError);
      expect(warnSpy).not.toHaveBeenCalled();

      // Since the rejected token was not cached, a subsequent call fetches again and succeeds.
      const recovered = await credentials.getAccessToken();
      expect(recovered.value).toBe('valid-token');
      expect(mockFetch).toHaveBeenCalledTimes(2);
    }
  );
});

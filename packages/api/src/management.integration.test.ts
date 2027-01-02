import { afterEach, describe, expect, it, vi } from 'vitest';

import {
  ClientCredentialsError,
  createManagementApi,
  readonlyManagementApiScopes,
} from './management.js';
import { getAbortReason } from './timeout.js';

const jsonResponse = (body: unknown, status = 200, headers?: Record<string, string>) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json', ...headers },
  });

describe('Management API token recovery', () => {
  afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  it('should isolate token cancellation and reuse the successful token with deduplication disabled', async () => {
    const controller = new AbortController();
    const getTokenRequestSignal = vi
      .fn<() => AbortSignal>()
      .mockReturnValueOnce(new AbortController().signal)
      .mockReturnValueOnce(controller.signal);
    const mockFetch = vi
      .fn<typeof fetch>()
      .mockResolvedValueOnce(
        jsonResponse({ access_token: 'token', expires_in: 3600, scope: 'all' })
      )
      .mockResolvedValueOnce(
        jsonResponse({ access_token: 'cancelled-token', expires_in: 3600, scope: 'all' })
      )
      .mockResolvedValueOnce(jsonResponse([]))
      .mockResolvedValueOnce(jsonResponse([]));
    vi.stubGlobal('fetch', mockFetch);
    const { apiClient } = createManagementApi({
      tenantId: 'test-tenant',
      clientId: 'test-client-id',
      clientSecret: 'test-client-secret',
      deduplicateTokenRequests: false,
      getTokenRequestSignal,
    });

    const first = apiClient.get('/api/users' as never);
    const second = apiClient.get('/api/users' as never);
    expect(mockFetch).toHaveBeenCalledTimes(2);
    const abortError = new DOMException('Request cancelled', 'AbortError');
    controller.abort(abortError);

    await expect(second).rejects.toMatchObject({ cause: abortError });
    await expect(first).resolves.toHaveProperty('response.status', 200);
    const cached = await apiClient.get('/api/users' as never);
    expect(cached.response.status).toBe(200);
    expect(getTokenRequestSignal).toHaveBeenCalledTimes(2);
    expect(mockFetch).toHaveBeenCalledTimes(4);
  });

  it('should use a fresh token on the request after a 401', async () => {
    const mockFetch = vi
      .fn<typeof fetch>()
      .mockResolvedValueOnce(
        jsonResponse({ access_token: 'rejected-token', expires_in: 3600, scope: 'all' })
      )
      .mockResolvedValueOnce(jsonResponse({ error: 'Unauthorized' }, 401))
      .mockResolvedValueOnce(
        jsonResponse({ access_token: 'fresh-token', expires_in: 3600, scope: 'all' })
      )
      .mockResolvedValueOnce(jsonResponse([]));
    vi.stubGlobal('fetch', mockFetch);
    const { apiClient } = createManagementApi('test-tenant', {
      clientId: 'test-client-id',
      clientSecret: 'test-client-secret',
    });

    const firstResult = await apiClient.get('/api/users' as never);
    const secondResult = await apiClient.get('/api/users' as never);

    expect(firstResult.response.status).toBe(401);
    expect(secondResult.response.status).toBe(200);
    expect(mockFetch).toHaveBeenCalledTimes(4);

    const firstRequest = mockFetch.mock.calls[1]?.[0];
    const secondRequest = mockFetch.mock.calls[3]?.[0];
    expect(firstRequest).toBeInstanceOf(Request);
    expect(secondRequest).toBeInstanceOf(Request);

    if (!(firstRequest instanceof Request) || !(secondRequest instanceof Request)) {
      throw new TypeError('Expected Management API requests');
    }

    expect(firstRequest.headers.get('Authorization')).toBe('Bearer rejected-token');
    expect(secondRequest.headers.get('Authorization')).toBe('Bearer fresh-token');
  });

  it('should reuse the replacement token when the API keeps returning 401', async () => {
    const mockFetch = vi
      .fn<typeof fetch>()
      .mockResolvedValueOnce(
        jsonResponse({ access_token: 'first-token', expires_in: 3600, scope: 'all' })
      )
      .mockResolvedValueOnce(jsonResponse({ error: 'Unauthorized' }, 401))
      .mockResolvedValueOnce(
        jsonResponse({ access_token: 'replacement-token', expires_in: 3600, scope: 'all' })
      )
      .mockResolvedValueOnce(jsonResponse({ error: 'Unauthorized' }, 401))
      .mockResolvedValueOnce(jsonResponse({ error: 'Unauthorized' }, 401));
    vi.stubGlobal('fetch', mockFetch);
    const { apiClient } = createManagementApi('test-tenant', {
      clientId: 'test-client-id',
      clientSecret: 'test-client-secret',
    });

    const firstResult = await apiClient.get('/api/users' as never);
    const secondResult = await apiClient.get('/api/users' as never);
    const thirdResult = await apiClient.get('/api/users' as never);

    expect([firstResult, secondResult, thirdResult].map(({ response }) => response.status)).toEqual(
      [401, 401, 401]
    );
    expect(mockFetch).toHaveBeenCalledTimes(5);

    const apiRequests = [
      mockFetch.mock.calls[1]?.[0],
      mockFetch.mock.calls[3]?.[0],
      mockFetch.mock.calls[4]?.[0],
    ];
    expect(apiRequests.every((request) => request instanceof Request)).toBe(true);
    expect(
      apiRequests.map((request) =>
        request instanceof Request ? request.headers.get('Authorization') : undefined
      )
    ).toEqual(['Bearer first-token', 'Bearer replacement-token', 'Bearer replacement-token']);
  });

  it('should allow a later 401 to invalidate a replacement token after a non-401 response', async () => {
    const mockFetch = vi
      .fn<typeof fetch>()
      .mockResolvedValueOnce(
        jsonResponse({ access_token: 'first-token', expires_in: 3600, scope: 'all' })
      )
      .mockResolvedValueOnce(jsonResponse({ error: 'Unauthorized' }, 401))
      .mockResolvedValueOnce(
        jsonResponse({ access_token: 'replacement-token', expires_in: 3600, scope: 'all' })
      )
      .mockResolvedValueOnce(jsonResponse({ error: 'Forbidden' }, 403))
      .mockResolvedValueOnce(jsonResponse({ error: 'Unauthorized' }, 401))
      .mockResolvedValueOnce(
        jsonResponse({ access_token: 'third-token', expires_in: 3600, scope: 'all' })
      )
      .mockResolvedValueOnce(jsonResponse([]));
    vi.stubGlobal('fetch', mockFetch);
    const { apiClient } = createManagementApi('test-tenant', {
      clientId: 'test-client-id',
      clientSecret: 'test-client-secret',
    });

    const firstResult = await apiClient.get('/api/users' as never);
    const secondResult = await apiClient.get('/api/users' as never);
    const thirdResult = await apiClient.get('/api/users' as never);
    const fourthResult = await apiClient.get('/api/users' as never);

    expect(
      [firstResult, secondResult, thirdResult, fourthResult].map(({ response }) => response.status)
    ).toEqual([401, 403, 401, 200]);
    expect(mockFetch).toHaveBeenCalledTimes(7);

    const apiRequests = [
      mockFetch.mock.calls[1]?.[0],
      mockFetch.mock.calls[3]?.[0],
      mockFetch.mock.calls[4]?.[0],
      mockFetch.mock.calls[6]?.[0],
    ];
    expect(apiRequests.every((request) => request instanceof Request)).toBe(true);
    expect(
      apiRequests.map((request) =>
        request instanceof Request ? request.headers.get('Authorization') : undefined
      )
    ).toEqual([
      'Bearer first-token',
      'Bearer replacement-token',
      'Bearer replacement-token',
      'Bearer third-token',
    ]);
  });

  it('should apply the client request timeout to Management API calls', async () => {
    const timeoutController = new AbortController();
    const timeoutError = new DOMException('Request timed out', 'TimeoutError');
    const timeout = vi.spyOn(AbortSignal, 'timeout').mockReturnValue(timeoutController.signal);
    const mockFetch = vi
      .fn<typeof fetch>()
      .mockResolvedValueOnce(
        jsonResponse({ access_token: 'test-token', expires_in: 3600, scope: 'all' })
      )
      .mockImplementationOnce(
        async (_request, requestInit) =>
          new Promise<Response>((_resolve, reject) => {
            const signal = requestInit?.signal;

            if (!(signal instanceof AbortSignal)) {
              throw new TypeError('Expected a Management API request signal');
            }
            signal.addEventListener('abort', () => {
              reject(getAbortReason(signal, 'Management API request aborted'));
            });
          })
      );
    vi.stubGlobal('fetch', mockFetch);
    const { apiClient } = createManagementApi('test-tenant', {
      clientId: 'test-client-id',
      clientSecret: 'test-client-secret',
      requestTimeout: 20,
    });
    const result = apiClient.get('/api/users' as never);
    const rejection = expect(result).rejects.toBe(timeoutError);
    await vi.waitFor(() => {
      expect(mockFetch).toHaveBeenCalledTimes(2);
    });

    expect(timeout).toHaveBeenCalledWith(20_000);
    timeoutController.abort(timeoutError);
    await rejection;
  });

  it('should authenticate every paginated Management API request', async () => {
    const mockFetch = vi
      .fn<typeof fetch>()
      .mockResolvedValueOnce(
        jsonResponse({ access_token: 'test-token', expires_in: 3600, scope: 'all' })
      )
      .mockResolvedValueOnce(
        jsonResponse([{ id: 'user-1' }], 200, {
          Link: '<https://test-tenant.logto.app/api/users?page=2&page_size=1>; rel="next"',
        })
      )
      .mockResolvedValueOnce(jsonResponse([{ id: 'user-2' }]));
    vi.stubGlobal('fetch', mockFetch);
    const { apiClient } = createManagementApi('test-tenant', {
      clientId: 'test-client-id',
      clientSecret: 'test-client-secret',
    });

    const iterator = apiClient.paginate(
      '/api/users' as never,
      {
        params: { query: { page_size: 1 } },
      } as never
    );

    await expect(iterator.next()).resolves.toMatchObject({ done: false, value: { id: 'user-1' } });
    await expect(iterator.next()).resolves.toMatchObject({ done: false, value: { id: 'user-2' } });
    await expect(iterator.next()).resolves.toEqual({ done: true, value: undefined });

    expect(mockFetch).toHaveBeenCalledTimes(3);
    const firstRequest = mockFetch.mock.calls[1]?.[0];
    const secondRequest = mockFetch.mock.calls[2]?.[0];

    expect(firstRequest).toBeInstanceOf(Request);
    expect(secondRequest).toBeInstanceOf(Request);

    if (!(firstRequest instanceof Request) || !(secondRequest instanceof Request)) {
      throw new TypeError('Expected paginated Management API requests');
    }

    expect(firstRequest.headers.get('Authorization')).toBe('Bearer test-token');
    expect(secondRequest.headers.get('Authorization')).toBe('Bearer test-token');
    expect(Object.fromEntries(new URL(firstRequest.url).searchParams)).toEqual({
      page: '1',
      page_size: '1',
    });
    expect(Object.fromEntries(new URL(secondRequest.url).searchParams)).toEqual({
      page: '2',
      page_size: '1',
    });
  });
});

describe('Management API explicit scopes', () => {
  afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  it('should deduplicate scopes, accept reordered matches, and recover on 401', async () => {
    // eslint-disable-next-line @typescript-eslint/no-empty-function -- Silence unexpected warnings if any.
    const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const mockFetch = vi
      .fn<typeof fetch>()
      .mockResolvedValueOnce(
        jsonResponse({
          access_token: 'scoped-token-1',
          expires_in: 3600,
          scope: 'create:users read:users',
        })
      )
      .mockResolvedValueOnce(jsonResponse({ error: 'Unauthorized' }, 401))
      .mockResolvedValueOnce(
        jsonResponse({
          access_token: 'scoped-token-2',
          expires_in: 3600,
          scope: 'read:users create:users',
        })
      )
      .mockResolvedValueOnce(jsonResponse([]));
    vi.stubGlobal('fetch', mockFetch);

    const { apiClient } = createManagementApi('test-tenant', {
      clientId: 'test-client-id',
      clientSecret: 'test-client-secret',
      scopes: ['read:users', 'create:users', 'read:users'],
    });

    const first = await apiClient.get('/api/users' as never);
    const second = await apiClient.get('/api/users' as never);

    expect(first.response.status).toBe(401);
    expect(second.response.status).toBe(200);
    expect(warnSpy).not.toHaveBeenCalled();
    expect(mockFetch).toHaveBeenCalledTimes(4);

    const tokenRequestBody = new URLSearchParams(String(mockFetch.mock.calls[0]?.[1]?.body));
    expect(tokenRequestBody.get('scope')).toBe('read:users create:users');
    expect(tokenRequestBody.get('resource')).toBe('https://test-tenant.logto.app/api');
  });

  it('should proceed with a granted subset of readonlyManagementApiScopes and warn once', async () => {
    // eslint-disable-next-line @typescript-eslint/no-empty-function -- Silence expected warnings in this test.
    const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const grantedScopes = readonlyManagementApiScopes.slice(0, 12).join(' ');
    const mockFetch = vi
      .fn<typeof fetch>()
      .mockResolvedValueOnce(
        jsonResponse({
          access_token: 'readonly-subset-token',
          expires_in: 3600,
          scope: grantedScopes,
        })
      )
      .mockResolvedValueOnce(jsonResponse([]))
      .mockResolvedValueOnce(jsonResponse([]));
    vi.stubGlobal('fetch', mockFetch);

    const { apiClient } = createManagementApi({
      tenantId: 'test-tenant',
      clientId: 'test-client-id',
      clientSecret: 'test-client-secret',
      scopes: readonlyManagementApiScopes,
    });

    const first = await apiClient.get('/api/users' as never);
    const second = await apiClient.get('/api/roles' as never);

    expect(first.response.status).toBe(200);
    expect(second.response.status).toBe(200);
    expect(mockFetch).toHaveBeenCalledTimes(3);
    expect(warnSpy).toHaveBeenCalledTimes(1);
    expect(warnSpy.mock.calls[0]?.[0]).toContain(readonlyManagementApiScopes[12]);
    expect(warnSpy.mock.calls[0]?.[0]).toContain(readonlyManagementApiScopes[13]);
  });

  it('should throw without caching on empty or unexpected scopes and recover', async () => {
    const mockFetch = vi
      .fn<typeof fetch>()
      .mockResolvedValueOnce(jsonResponse({ access_token: 'empty-token', expires_in: 3600 }))
      .mockResolvedValueOnce(
        jsonResponse({ access_token: 'unexpected-token', expires_in: 3600, scope: 'all' })
      )
      .mockResolvedValueOnce(
        jsonResponse({
          access_token: 'subject-token-m2m',
          expires_in: 3600,
          scope: 'create:subject_tokens',
        })
      )
      .mockResolvedValueOnce(jsonResponse({ subjectToken: 'sub_123', expiresIn: 600 }, 201));
    vi.stubGlobal('fetch', mockFetch);

    const { apiClient } = createManagementApi('test-tenant', {
      clientId: 'test-client-id',
      clientSecret: 'test-client-secret',
      scopes: ['create:subject_tokens'],
    });

    await expect(apiClient.post('/api/subject-tokens' as never)).rejects.toBeInstanceOf(
      ClientCredentialsError
    );
    await expect(apiClient.post('/api/subject-tokens' as never)).rejects.toBeInstanceOf(
      ClientCredentialsError
    );

    const result = await apiClient.post('/api/subject-tokens' as never);
    expect(result.response.status).toBe(201);
    expect(mockFetch).toHaveBeenCalledTimes(4);
  });
});

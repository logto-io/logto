import { useLogto } from '@logto/react';
import { consoleUserPreferenceKey, Theme, type JsonObject } from '@logto/schemas';
import { act, renderHook, waitFor } from '@testing-library/react';

import { mockEnv, resetMockEnv, type EnvTestUtils } from '@/test-utils/env';

import useCurrentUser from './use-current-user';
import {
  getProductUpdatesStorageKey,
  getProductUpdatesUrl,
  useProductUpdates,
  type ProductUpdateFeedItem,
  type ProductUpdateItem,
  type UseProductUpdatesResult,
} from './use-product-updates';

jest.mock('@/consts/env', () => jest.requireActual<EnvTestUtils>('@/test-utils/env').mockEnvModule);
jest.mock('@/components/Region', () => ({ defaultRegionName: 'US' }));
jest.mock('@logto/react', () => ({ useLogto: jest.fn() }));
jest.mock('./use-current-user', () => ({ __esModule: true, default: jest.fn() }));

const nowIso = '2026-11-23T00:00:00.000Z';
const nowMs = Date.parse(nowIso);

const makeFeedItem = (
  id: string,
  publishedDate: string,
  overrides: Partial<ProductUpdateFeedItem> = {}
): ProductUpdateFeedItem => ({
  id,
  title: `Title ${id}`,
  summary: `Summary ${id}`,
  publishedDate,
  ...overrides,
});

const withUrl = (
  item: ProductUpdateFeedItem,
  language = 'en',
  baseUrl = 'https://logto.io'
): ProductUpdateItem => ({
  ...item,
  url: getProductUpdatesUrl(language, ['updates', encodeURIComponent(item.id)], baseUrl) ?? '',
});

describe('useProductUpdates', () => {
  const originalFetch = global.fetch;
  const mockFetch = jest.fn();
  const mockUpdateCustomData = jest.fn();

  const mockAuthenticatedUser = ({
    id = 'user-1',
    createdAt = Date.parse('2026-11-01T00:00:00.000Z'),
    customData = {},
    isLoaded = true,
    isAuthenticated = true,
  }: {
    id?: string;
    createdAt?: number;
    customData?: JsonObject;
    isLoaded?: boolean;
    isAuthenticated?: boolean;
  } = {}) => {
    const logtoValue = { isAuthenticated };
    jest.mocked(useLogto).mockReturnValue(logtoValue as ReturnType<typeof useLogto>);

    const userValue = { id, createdAt, customData };
    jest.mocked(useCurrentUser).mockReturnValue({
      user: isLoaded ? (userValue as ReturnType<typeof useCurrentUser>['user']) : undefined,
      isLoading: !isLoaded,
      isLoaded,
      error: undefined,
      reload: jest.fn(),
      customData,
      updateCustomData: mockUpdateCustomData,
    });
  };

  beforeEach(() => {
    jest.spyOn(Date, 'now').mockReturnValue(nowMs);
    jest.clearAllMocks();
    localStorage.clear();
    resetMockEnv();
    mockEnv({ isCloud: true, productUpdatesBaseUrl: 'https://logto.io' });
    mockUpdateCustomData.mockResolvedValue(undefined);
    // eslint-disable-next-line @silverhand/fp/no-mutation -- replace global fetch for unit testing
    global.fetch = mockFetch as unknown as typeof fetch;
    mockAuthenticatedUser();
  });

  afterEach(() => {
    localStorage.clear();
    jest.restoreAllMocks();
    // eslint-disable-next-line @silverhand/fp/no-mutation -- restore global fetch after unit test
    global.fetch = originalFetch;
  });

  it('makes zero network requests and returns empty items when !isCloud', () => {
    mockEnv({ isCloud: false });

    const { result } = renderHook<UseProductUpdatesResult, unknown>(() => useProductUpdates());

    expect(result.current.items).toEqual([]);
    expect(mockFetch).not.toHaveBeenCalled();
    expect(mockUpdateCustomData).not.toHaveBeenCalled();
  });

  it('waits until authenticated and user data are loaded, then derives English item URLs', async () => {
    mockAuthenticatedUser({ isAuthenticated: false, isLoaded: false });

    const { result, rerender } = renderHook(() => useProductUpdates());

    expect(mockFetch).not.toHaveBeenCalled();
    expect(result.current.items).toEqual([]);

    const feedItem = makeFeedItem('update-1', '2026-11-20T00:00:00.000Z');
    mockFetch.mockResolvedValue({ ok: true, json: async () => [feedItem] });

    mockAuthenticatedUser({ isAuthenticated: true, isLoaded: true });
    rerender();

    await waitFor(() => {
      expect(result.current.items).toEqual([withUrl(feedItem)]);
    });
    expect(mockFetch).toHaveBeenCalledTimes(1);
    expect(mockFetch).toHaveBeenCalledWith('https://logto.io/updates.json');
  });

  it('fetches localized feed URL and derives localized item URLs with custom base URL', async () => {
    mockEnv({ isCloud: true, productUpdatesBaseUrl: 'https://staging.logto.io/' });
    mockAuthenticatedUser({
      customData: {
        [consoleUserPreferenceKey]: { language: 'zh-CN', appearanceMode: Theme.Dark },
      },
    });
    const feedItem = makeFeedItem('zh-update', '2026-11-21T00:00:00.000Z');
    mockFetch.mockResolvedValue({ ok: true, json: async () => [feedItem] });

    const { result } = renderHook(() => useProductUpdates());

    await waitFor(() => {
      expect(result.current.items).toEqual([
        withUrl(feedItem, 'zh-CN', 'https://staging.logto.io'),
      ]);
    });
    expect(mockFetch).toHaveBeenCalledWith('https://staging.logto.io/zh-CN/updates.json');
  });

  it('switches locale feed cleanly without flashing stale-locale items', async () => {
    const enItem = makeFeedItem('update-en', '2026-11-21T00:00:00.000Z');
    const zhItem = makeFeedItem('update-zh', '2026-11-21T00:00:00.000Z');

    type DeferredResponse = { resolve: (value: unknown) => void };
    const pendingZh: DeferredResponse = {
      resolve: () => {
        // Replaced when the zh-CN fetch starts
      },
    };

    mockFetch.mockImplementation(async (url: string) => {
      if (url.includes('/zh-CN/')) {
        return new Promise((resolve) => {
          // eslint-disable-next-line @silverhand/fp/no-mutation -- control async resolution timing in test
          pendingZh.resolve = resolve;
        });
      }

      return { ok: true, json: async () => [enItem] };
    });

    const { result, rerender } = renderHook(() => useProductUpdates());

    await waitFor(() => {
      expect(result.current.items).toEqual([withUrl(enItem, 'en')]);
    });

    mockAuthenticatedUser({
      customData: {
        [consoleUserPreferenceKey]: { language: 'zh-CN', appearanceMode: Theme.Light },
      },
    });
    rerender();

    // While zh-CN feed is in flight, English items are not flashed with /zh-CN/ URLs
    expect(result.current.items).toEqual([]);

    await act(async () => {
      pendingZh.resolve({ ok: true, json: async () => [zhItem] });
    });

    await waitFor(() => {
      expect(result.current.items).toEqual([withUrl(zhItem, 'zh-CN')]);
    });
    expect(mockFetch).toHaveBeenLastCalledWith('https://logto.io/zh-CN/updates.json');
  });

  it.each([
    ['network error', () => mockFetch.mockRejectedValueOnce(new Error('Network down'))],
    ['non-200 response', () => mockFetch.mockResolvedValueOnce({ ok: false, status: 500 })],
    [
      'malformed JSON',
      () =>
        mockFetch.mockResolvedValueOnce({
          ok: true,
          json: async () => {
            throw new SyntaxError('Unexpected token');
          },
        }),
    ],
    [
      'invalid Zod schema',
      () => mockFetch.mockResolvedValueOnce({ ok: true, json: async () => [{ id: 'broken' }] }),
    ],
  ])('fails silently on %s and recovers on subsequent remount', async (_label, setupMock) => {
    setupMock();

    const firstMount = renderHook(() => useProductUpdates());
    await waitFor(() => {
      expect(mockFetch).toHaveBeenCalledTimes(1);
    });
    expect(firstMount.result.current.items).toEqual([]);
    expect(mockUpdateCustomData).not.toHaveBeenCalled();
    firstMount.unmount();

    const recovered = makeFeedItem('recovered', '2026-11-22T00:00:00.000Z');
    mockFetch.mockResolvedValueOnce({ ok: true, json: async () => [recovered] });

    const secondMount = renderHook(() => useProductUpdates());
    await waitFor(() => {
      expect(secondMount.result.current.items).toEqual([withUrl(recovered)]);
    });
  });

  it('persists intermediate dismissals in localStorage and writes lastReadUpdateAt only when the last card is dismissed', async () => {
    const existingPreferences = {
      language: 'en',
      appearanceMode: Theme.Dark,
      mfaUpsellNoticeAcknowledged: true,
    };
    const oldest = makeFeedItem('update-1', '2026-11-12T00:00:00.000Z');
    const middle = makeFeedItem('update-2', '2026-11-18T00:00:00.000Z');
    const newest = makeFeedItem('update-3', '2026-11-22T09:00:00.000Z');

    mockAuthenticatedUser({ customData: { [consoleUserPreferenceKey]: existingPreferences } });
    mockFetch.mockResolvedValue({ ok: true, json: async () => [oldest, newest, middle] });

    const firstMount = renderHook(() => useProductUpdates());

    await waitFor(() => {
      expect(firstMount.result.current.items.map(({ id }) => id)).toEqual([
        'update-3',
        'update-2',
        'update-1',
      ]);
    });

    // Dismiss card #1: stored in localStorage, server watermark NOT written yet
    act(() => {
      firstMount.result.current.dismissItem('update-3');
    });
    expect(firstMount.result.current.items.map(({ id }) => id)).toEqual(['update-2', 'update-1']);
    expect(mockUpdateCustomData).not.toHaveBeenCalled();

    // Unmount and remount (tenant switch or full page reload): remaining cards survive
    firstMount.unmount();
    const secondMount = renderHook(() => useProductUpdates());
    await waitFor(() => {
      expect(secondMount.result.current.items.map(({ id }) => id)).toEqual([
        'update-2',
        'update-1',
      ]);
    });

    // Dismiss card #2: still one card left, watermark still NOT written
    act(() => {
      secondMount.result.current.dismissItem('update-2');
    });
    expect(secondMount.result.current.items.map(({ id }) => id)).toEqual(['update-1']);
    expect(mockUpdateCustomData).not.toHaveBeenCalled();

    // Dismiss final card #3: writes watermark = newest (eligibleItems[0]) once, preserving other prefs
    act(() => {
      secondMount.result.current.dismissItem('update-1');
    });
    expect(secondMount.result.current.items).toEqual([]);
    expect(mockUpdateCustomData).toHaveBeenCalledTimes(1);
    expect(mockUpdateCustomData).toHaveBeenCalledWith({
      [consoleUserPreferenceKey]: {
        ...existingPreferences,
        lastReadUpdateAt: newest.publishedDate,
      },
    });
  });

  it('writes all dismissed IDs to localStorage and persists watermark once on dismissAll even if Account API fails', async () => {
    const itemA = makeFeedItem('update-a', '2026-11-19T00:00:00.000Z');
    const itemB = makeFeedItem('update-b', '2026-11-21T00:00:00.000Z');

    mockFetch.mockResolvedValue({ ok: true, json: async () => [itemA, itemB] });
    mockUpdateCustomData.mockRejectedValueOnce(new Error('Account API error'));

    const firstMount = renderHook(() => useProductUpdates());
    await waitFor(() => {
      expect(firstMount.result.current.items.map(({ id }) => id)).toEqual(['update-b', 'update-a']);
    });

    act(() => {
      firstMount.result.current.dismissAll();
    });
    expect(firstMount.result.current.items).toEqual([]);
    expect(mockUpdateCustomData).toHaveBeenCalledTimes(1);
    expect(mockUpdateCustomData.mock.calls[0]?.[0]).toMatchObject({
      [consoleUserPreferenceKey]: { lastReadUpdateAt: itemB.publishedDate },
    });

    // Even though PATCH failed, localStorage keeps both cards dismissed across remount
    firstMount.unmount();
    const secondMount = renderHook(() => useProductUpdates());
    await waitFor(() => {
      expect(mockFetch).toHaveBeenCalledTimes(2);
    });
    expect(secondMount.result.current.items).toEqual([]);
  });

  it('prunes stale IDs from localStorage when writing active updates and isolates state per user.id', async () => {
    const activeItem = makeFeedItem('update-new', '2026-11-21T00:00:00.000Z');
    mockFetch.mockResolvedValue({ ok: true, json: async () => [activeItem] });

    localStorage.setItem(
      getProductUpdatesStorageKey('user-1'),
      JSON.stringify({
        dismissedIds: ['expired-old-update'],
        shownIds: ['expired-old-update'],
      })
    );

    const { result, rerender } = renderHook(() => useProductUpdates());
    await waitFor(() => {
      expect(result.current.items.map(({ id }) => id)).toEqual(['update-new']);
    });

    expect(result.current.markItemShown('update-new')).toBe(true);
    expect(result.current.markItemShown('update-new')).toBe(false);

    expect(JSON.parse(localStorage.getItem(getProductUpdatesStorageKey('user-1')) ?? '{}')).toEqual(
      {
        dismissedIds: [],
        shownIds: ['update-new'],
      }
    );

    act(() => {
      result.current.dismissItem('update-new');
    });
    expect(result.current.items).toEqual([]);

    // Switching to user-2 isolates dismissedIds and shownIds cleanly
    mockAuthenticatedUser({ id: 'user-2' });
    rerender();
    expect(result.current.items.map(({ id }) => id)).toEqual(['update-new']);
    expect(result.current.markItemShown('update-new')).toBe(true);
    expect(result.current.markItemShown('update-new')).toBe(false);
  });

  it('degrades gracefully when localStorage contains corrupt JSON or throws', async () => {
    const item1 = makeFeedItem('update-1', '2026-11-18T00:00:00.000Z');
    const item2 = makeFeedItem('update-2', '2026-11-21T00:00:00.000Z');
    mockFetch.mockResolvedValue({ ok: true, json: async () => [item1, item2] });

    localStorage.setItem(getProductUpdatesStorageKey('user-1'), '{corrupt-json');

    const { result } = renderHook(() => useProductUpdates());
    await waitFor(() => {
      expect(result.current.items.map(({ id }) => id)).toEqual(['update-2', 'update-1']);
    });

    jest.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
      throw new Error('Storage blocked');
    });
    jest.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('Quota exceeded');
    });

    // In-memory fallbacks still deduplicate shown impressions and dismiss cards without crashing
    expect(result.current.markItemShown('update-2')).toBe(true);
    expect(result.current.markItemShown('update-2')).toBe(false);

    act(() => {
      result.current.dismissItem('update-2');
    });
    expect(result.current.items.map(({ id }) => id)).toEqual(['update-1']);
  });
});

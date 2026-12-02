/* eslint-disable max-lines -- Keep product updates hook regression tests together with their shared mocks. */
import { useLogto } from '@logto/react';
import { consoleUserPreferenceKey, Theme, type JsonObject } from '@logto/schemas';
import { act, renderHook, waitFor } from '@testing-library/react';

import { mockEnv, resetMockEnv, type EnvTestUtils } from '@/test-utils/env';

import useCurrentUser from './use-current-user';
import { useProductUpdates, type UseProductUpdatesResult } from './use-product-updates';
import {
  getProductUpdatesStorageKey,
  getProductUpdatesUrl,
  readInteractionState,
  type ProductUpdateFeedItem,
  type ProductUpdateItem,
} from './use-product-updates.utils';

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

  it('waits until authenticated and user data are loaded, then fetches with AbortSignal and derives English URLs', async () => {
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
    expect(mockFetch.mock.calls[0]?.[0]).toBe('https://logto.io/updates.json');
    expect((mockFetch.mock.calls[0]?.[1] as RequestInit | undefined)?.signal).toBeInstanceOf(
      AbortSignal
    );
  });

  it('aborts in-flight fetch when switching locale and never flashes stale-locale items', async () => {
    const enItem = makeFeedItem('update-en', '2026-11-21T00:00:00.000Z');
    const zhItem = makeFeedItem('update-zh', '2026-11-21T00:00:00.000Z');
    const signals = new Map<string, AbortSignal | undefined>();

    type DeferredResponse = { resolve: (value: unknown) => void };
    const pendingZh: DeferredResponse = {
      resolve: () => {
        // Replaced when the zh-CN fetch starts
      },
    };

    mockFetch.mockImplementation(async (url: string, options?: { signal?: AbortSignal }) => {
      signals.set(url, options?.signal);
      if (url.includes('/zh-CN/')) {
        return new Promise((resolve) => {
          // eslint-disable-next-line @silverhand/fp/no-mutation -- control async resolution timing in test
          pendingZh.resolve = resolve;
        });
      }

      return { ok: true, json: async () => [enItem] };
    });

    const { result, rerender, unmount } = renderHook(() => useProductUpdates());

    await waitFor(() => {
      expect(result.current.items).toEqual([withUrl(enItem, 'en')]);
    });

    mockAuthenticatedUser({
      customData: {
        [consoleUserPreferenceKey]: { language: 'zh-CN', appearanceMode: Theme.Light },
      },
    });
    rerender();

    expect(signals.get('https://logto.io/updates.json')?.aborted).toBe(true);
    expect(signals.get('https://logto.io/zh-CN/updates.json')?.aborted).toBe(false);
    expect(result.current.items).toEqual([]);

    await act(async () => {
      pendingZh.resolve({ ok: true, json: async () => [zhItem] });
    });

    await waitFor(() => {
      expect(result.current.items).toEqual([withUrl(zhItem, 'zh-CN')]);
    });
    expect(mockFetch.mock.calls[1]?.[0]).toBe('https://logto.io/zh-CN/updates.json');
    expect((mockFetch.mock.calls[1]?.[1] as RequestInit | undefined)?.signal).toBeInstanceOf(
      AbortSignal
    );

    unmount();
    expect(signals.get('https://logto.io/zh-CN/updates.json')?.aborted).toBe(true);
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

    // Dismiss final card #3: reconciles watermark = newest (eligibleItems[0]) once, preserving other prefs
    act(() => {
      secondMount.result.current.dismissItem('update-1');
    });
    expect(secondMount.result.current.items).toEqual([]);
    await waitFor(() => {
      expect(mockUpdateCustomData).toHaveBeenCalledTimes(1);
    });
    expect(mockUpdateCustomData).toHaveBeenCalledWith({
      [consoleUserPreferenceKey]: {
        ...existingPreferences,
        lastReadUpdateAt: newest.publishedDate,
      },
    });
  });

  it('retries failed watermark reconciliation on remount while keeping cleared cards hidden locally', async () => {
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
    await waitFor(() => {
      expect(mockUpdateCustomData).toHaveBeenCalledTimes(1);
    });

    // Re-rendering within the same mount does not spam retries after failure
    firstMount.rerender();
    expect(mockUpdateCustomData).toHaveBeenCalledTimes(1);
    firstMount.unmount();

    // After API recovers, remounting retries reconciliation automatically while cards stay hidden
    mockUpdateCustomData.mockResolvedValue(undefined);
    const secondMount = renderHook(() => useProductUpdates());
    await waitFor(() => {
      expect(mockUpdateCustomData).toHaveBeenCalledTimes(2);
    });
    expect(secondMount.result.current.items).toEqual([]);
    expect(mockUpdateCustomData.mock.calls[1]?.[0]).toMatchObject({
      [consoleUserPreferenceKey]: { lastReadUpdateAt: itemB.publishedDate },
    });
    secondMount.unmount();

    // Once server lastReadUpdateAt catches up, subsequent remounts make zero writes
    mockAuthenticatedUser({
      customData: {
        [consoleUserPreferenceKey]: { lastReadUpdateAt: itemB.publishedDate },
      },
    });
    const thirdMount = renderHook(() => useProductUpdates());
    await waitFor(() => {
      expect(mockFetch).toHaveBeenCalledTimes(3);
    });
    expect(thirdMount.result.current.items).toEqual([]);
    expect(mockUpdateCustomData).toHaveBeenCalledTimes(2);
  });

  it('preserves newer dismissals and shown impressions when a stale tab writes from an older feed snapshot', async () => {
    const itemA = makeFeedItem('update-a', '2026-11-16T00:00:00.000Z');
    const itemB = makeFeedItem('update-b', '2026-11-19T00:00:00.000Z');
    const itemC = makeFeedItem('update-c', '2026-11-22T00:00:00.000Z');

    // Older tab loads [A, B]
    mockFetch.mockResolvedValueOnce({ ok: true, json: async () => [itemA, itemB] });
    const olderTab = renderHook(() => useProductUpdates());
    await waitFor(() => {
      expect(olderTab.result.current.items.map(({ id }) => id)).toEqual(['update-b', 'update-a']);
    });

    // Newer tab loads [A, B, C], shows and dismisses C
    mockFetch.mockResolvedValueOnce({ ok: true, json: async () => [itemA, itemB, itemC] });
    const newerTab = renderHook(() => useProductUpdates());
    await waitFor(() => {
      expect(newerTab.result.current.items.map(({ id }) => id)).toEqual([
        'update-c',
        'update-b',
        'update-a',
      ]);
    });
    expect(newerTab.result.current.markItemShown('update-c')).toBe(true);
    act(() => {
      newerTab.result.current.dismissItem('update-c');
    });

    // Older tab (without C in its feed snapshot) dismisses B
    act(() => {
      olderTab.result.current.dismissItem('update-b');
    });
    olderTab.unmount();
    newerTab.unmount();

    // Reloading with [A, B, C] keeps C dismissed and shown-deduplicated; only A remains unread
    mockFetch.mockResolvedValueOnce({ ok: true, json: async () => [itemA, itemB, itemC] });
    const reloadedTab = renderHook(() => useProductUpdates());
    await waitFor(() => {
      expect(reloadedTab.result.current.items.map(({ id }) => id)).toEqual(['update-a']);
    });
    expect(reloadedTab.result.current.markItemShown('update-c')).toBe(false);
  });

  it('does not regress lastReadUpdateAt when a stale tab remounts after a newer tab cleared the stack', async () => {
    const t0 = '2026-11-10T00:00:00.000Z';
    const t1 = '2026-11-16T00:00:00.000Z';
    const t2 = '2026-11-22T00:00:00.000Z';
    const itemA = makeFeedItem('update-a', t1);
    const itemB = makeFeedItem('update-b', t1);
    const itemC = makeFeedItem('update-c', t2);

    mockAuthenticatedUser({
      customData: {
        [consoleUserPreferenceKey]: { lastReadUpdateAt: t0 },
      },
    });

    // Newer tab fetches [A(T1), B(T1), C(T2)] and clears all, syncing T2 and clearing pendingWatermark
    mockFetch.mockResolvedValueOnce({ ok: true, json: async () => [itemA, itemB, itemC] });
    const newerTab = renderHook(() => useProductUpdates());
    await waitFor(() => {
      expect(newerTab.result.current.items.map(({ id }) => id)).toEqual([
        'update-c',
        'update-a',
        'update-b',
      ]);
    });

    act(() => {
      newerTab.result.current.dismissAll();
    });
    await waitFor(() => {
      expect(mockUpdateCustomData).toHaveBeenCalledTimes(1);
      expect(readInteractionState('user-1').pendingWatermark).toBeUndefined();
    });
    expect(mockUpdateCustomData.mock.calls[0]?.[0]).toMatchObject({
      [consoleUserPreferenceKey]: { lastReadUpdateAt: t2 },
    });
    newerTab.unmount();

    // Older tab remounts with stale feed [A(T1), B(T1)] and stale userPreferences (T0)
    mockFetch.mockResolvedValueOnce({ ok: true, json: async () => [itemA, itemB] });
    const olderTab = renderHook(() => useProductUpdates());
    await waitFor(() => {
      expect(mockFetch).toHaveBeenCalledTimes(2);
    });

    expect(olderTab.result.current.items).toEqual([]);
    expect(mockUpdateCustomData).toHaveBeenCalledTimes(1);
  });

  it('retries a failed newer-tab watermark with T2 when a stale tab remounts and clears pendingWatermark on success', async () => {
    const t0 = '2026-11-10T00:00:00.000Z';
    const t1 = '2026-11-16T00:00:00.000Z';
    const t2 = '2026-11-22T00:00:00.000Z';
    const itemA = makeFeedItem('update-a', t1);
    const itemB = makeFeedItem('update-b', t1);
    const itemC = makeFeedItem('update-c', t2);

    mockAuthenticatedUser({
      customData: {
        [consoleUserPreferenceKey]: { lastReadUpdateAt: t0 },
      },
    });
    mockUpdateCustomData.mockRejectedValueOnce(new Error('Account API error'));

    // Newer tab clears [A(T1), B(T1), C(T2)] but PATCH(T2) fails, leaving pendingWatermark = T2
    mockFetch.mockResolvedValueOnce({ ok: true, json: async () => [itemA, itemB, itemC] });
    const newerTab = renderHook(() => useProductUpdates());
    await waitFor(() => {
      expect(newerTab.result.current.items).toHaveLength(3);
    });

    act(() => {
      newerTab.result.current.dismissAll();
    });
    await waitFor(() => {
      expect(mockUpdateCustomData).toHaveBeenCalledTimes(1);
    });
    expect(readInteractionState('user-1').pendingWatermark).toBe(t2);
    newerTab.unmount();

    // Older tab remounts with stale feed [A(T1), B(T1)] and stale userPreferences (T0);
    // it retries with T2 (never T1) and clears pendingWatermark once the write resolves.
    mockUpdateCustomData.mockResolvedValue(undefined);
    mockFetch.mockResolvedValueOnce({ ok: true, json: async () => [itemA, itemB] });
    const olderTab = renderHook(() => useProductUpdates());
    await waitFor(() => {
      expect(mockUpdateCustomData).toHaveBeenCalledTimes(2);
      expect(readInteractionState('user-1').pendingWatermark).toBeUndefined();
    });
    expect(olderTab.result.current.items).toEqual([]);
    expect(mockUpdateCustomData.mock.calls[1]?.[0]).toMatchObject({
      [consoleUserPreferenceKey]: { lastReadUpdateAt: t2 },
    });
    olderTab.unmount();

    // Subsequent stale remount makes zero writes once pendingWatermark is cleared
    mockFetch.mockResolvedValueOnce({ ok: true, json: async () => [itemA, itemB] });
    const thirdMount = renderHook(() => useProductUpdates());
    await waitFor(() => {
      expect(mockFetch).toHaveBeenCalledTimes(3);
    });
    expect(thirdMount.result.current.items).toEqual([]);
    expect(mockUpdateCustomData).toHaveBeenCalledTimes(2);
  });

  it('clears pendingWatermark without writing when server lastReadUpdateAt is already ahead and preserves newer concurrent pendingWatermark', async () => {
    const t1 = '2026-11-16T00:00:00.000Z';
    const t2 = '2026-11-22T00:00:00.000Z';
    const itemA = makeFeedItem('update-a', t1);

    // Server already at T2 >= pendingWatermark T1: clears pendingWatermark with zero PATCH calls
    localStorage.setItem(
      getProductUpdatesStorageKey('user-1'),
      JSON.stringify({ dismissedIds: [itemA.id], shownIds: [], pendingWatermark: t1 })
    );
    mockAuthenticatedUser({
      customData: {
        [consoleUserPreferenceKey]: { lastReadUpdateAt: t2 },
      },
    });
    mockFetch.mockResolvedValueOnce({ ok: true, json: async () => [itemA] });

    const caughtUpMount = renderHook(() => useProductUpdates());
    await waitFor(() => {
      expect(readInteractionState('user-1').pendingWatermark).toBeUndefined();
    });
    expect(mockUpdateCustomData).not.toHaveBeenCalled();
    caughtUpMount.unmount();

    // If a newer pendingWatermark (T2) is written while PATCH(T1) is still in flight,
    // resolving PATCH(T1) must not clear T2.
    localStorage.clear();
    mockAuthenticatedUser({
      customData: {
        [consoleUserPreferenceKey]: { lastReadUpdateAt: '2026-11-10T00:00:00.000Z' },
      },
    });
    mockFetch.mockResolvedValueOnce({ ok: true, json: async () => [itemA] });

    const deferredUpdate = {
      resolve: () => {
        // Replaced when mockUpdateCustomData is called
      },
    };
    mockUpdateCustomData.mockImplementationOnce(
      async () =>
        new Promise<void>((resolve) => {
          // eslint-disable-next-line @silverhand/fp/no-mutation -- control async resolution timing in test
          deferredUpdate.resolve = resolve;
        })
    );

    const mount = renderHook(() => useProductUpdates());
    await waitFor(() => {
      expect(mount.result.current.items.map(({ id }) => id)).toEqual([itemA.id]);
    });

    act(() => {
      mount.result.current.dismissAll();
    });
    await waitFor(() => {
      expect(mockUpdateCustomData).toHaveBeenCalledTimes(1);
    });

    // Simulate a newer tab writing pendingWatermark = T2 while PATCH(T1) is in flight
    localStorage.setItem(
      getProductUpdatesStorageKey('user-1'),
      JSON.stringify({ dismissedIds: [itemA.id, 'update-b'], shownIds: [], pendingWatermark: t2 })
    );

    await act(async () => {
      deferredUpdate.resolve();
    });

    expect(readInteractionState('user-1').pendingWatermark).toBe(t2);
  });

  it('evicts known obsolete IDs on write while isolating state per user.id and supporting >50 items', async () => {
    const expiredItem = makeFeedItem('update-expired', '2026-10-01T00:00:00.000Z');
    const coveredItem = makeFeedItem('update-covered', '2026-11-10T00:00:00.000Z');
    const newestItem = makeFeedItem('update-55', '2026-11-22T00:00:00.000Z');
    const activeItems = [
      ...Array.from({ length: 54 }, (_, index) =>
        makeFeedItem(
          `update-${index + 1}`,
          new Date(Date.parse('2026-11-15T00:00:00.000Z') + index * 60_000).toISOString()
        )
      ),
      newestItem,
    ];

    mockAuthenticatedUser({
      customData: {
        [consoleUserPreferenceKey]: { lastReadUpdateAt: coveredItem.publishedDate },
      },
    });
    mockFetch.mockResolvedValue({
      ok: true,
      json: async () => [expiredItem, coveredItem, ...activeItems],
    });

    localStorage.setItem(
      getProductUpdatesStorageKey('user-1'),
      JSON.stringify({
        dismissedIds: [expiredItem.id, coveredItem.id],
        shownIds: [expiredItem.id, coveredItem.id],
      })
    );

    const { result, rerender } = renderHook(() => useProductUpdates());
    await waitFor(() => {
      expect(result.current.items).toHaveLength(55);
    });

    // Showing the top card sweeps expired & watermark-covered IDs out of localStorage
    expect(result.current.markItemShown(newestItem.id)).toBe(true);
    expect(result.current.markItemShown(newestItem.id)).toBe(false);
    expect(JSON.parse(localStorage.getItem(getProductUpdatesStorageKey('user-1')) ?? '{}')).toEqual(
      {
        dismissedIds: [],
        shownIds: [newestItem.id],
      }
    );

    // Clear all dismisses all 55 cards with no truncation and writes the watermark once
    act(() => {
      result.current.dismissAll();
    });
    expect(result.current.items).toEqual([]);
    await waitFor(() => {
      expect(mockUpdateCustomData).toHaveBeenCalledTimes(1);
    });
    expect(mockUpdateCustomData.mock.calls[0]?.[0]).toMatchObject({
      [consoleUserPreferenceKey]: { lastReadUpdateAt: newestItem.publishedDate },
    });

    // Switching to user-2 isolates dismissed and shown state cleanly
    mockAuthenticatedUser({
      id: 'user-2',
      customData: {
        [consoleUserPreferenceKey]: { lastReadUpdateAt: coveredItem.publishedDate },
      },
    });
    rerender();
    expect(result.current.items).toHaveLength(55);
    expect(result.current.markItemShown(newestItem.id)).toBe(true);
    expect(result.current.markItemShown(newestItem.id)).toBe(false);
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

    expect(result.current.markItemShown('update-2')).toBe(true);
    expect(result.current.markItemShown('update-2')).toBe(false);

    act(() => {
      result.current.dismissItem('update-2');
    });
    expect(result.current.items.map(({ id }) => id)).toEqual(['update-1']);
  });
});
/* eslint-enable max-lines */

import {
  fetchProductUpdatesFeed,
  filterUnreadProductUpdates,
  getProductUpdatesStorageKey,
  getProductUpdatesUrl,
  mergeStoredIds,
  pickLaterIsoDate,
  productUpdateFeedItemGuard,
  productUpdatesFeedGuard,
  productUpdatesMaxAgeMs,
  readInteractionState,
  type FilterUnreadProductUpdatesOptions,
  type ProductUpdateFeedItem,
} from './use-product-updates.utils';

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

const filterIds = (
  items: readonly ProductUpdateFeedItem[],
  options: FilterUnreadProductUpdatesOptions
) => filterUnreadProductUpdates(items, options).map(({ id }) => id);

describe('getProductUpdatesStorageKey', () => {
  it('builds user-scoped admin console storage key', () => {
    expect(getProductUpdatesStorageKey('user-123')).toBe(
      'logto:admin_console:product_updates:user-123'
    );
  });
});

describe('getProductUpdatesUrl', () => {
  it.each([
    ['en', ['updates.json'], 'https://logto.io', 'https://logto.io/updates.json'],
    ['EN', ['updates.json'], 'https://logto.io', 'https://logto.io/updates.json'],
    ['', ['updates.json'], 'https://logto.io', 'https://logto.io/updates.json'],
    ['zh-CN', ['updates.json'], 'https://logto.io', 'https://logto.io/zh-CN/updates.json'],
    [
      'fa-IR',
      ['updates.json'],
      'https://staging.logto.io///',
      'https://staging.logto.io/fa-IR/updates.json',
    ],
    [
      'en',
      ['updates', 'custom-domain'],
      'https://logto.io',
      'https://logto.io/updates/custom-domain',
    ],
    [
      'zh-CN',
      ['updates', 'custom-domain'],
      'https://logto.io/',
      'https://logto.io/zh-CN/updates/custom-domain',
    ],
    [
      'en',
      ['updates', encodeURIComponent('a/b c')],
      'https://staging.logto.io/',
      'https://staging.logto.io/updates/a%2Fb%20c',
    ],
  ])('builds URL for locale "%s" and path %j', (language, pathnames, baseUrl, expected) => {
    expect(getProductUpdatesUrl(language, pathnames, baseUrl)).toBe(expected);
  });
});

describe('productUpdatesFeedGuard', () => {
  it('accepts valid raw feed items without url and rejects malformed payloads', () => {
    const validItem = makeFeedItem('item-1', '2026-11-20T08:00:00.000Z');

    expect(productUpdateFeedItemGuard.safeParse(validItem).success).toBe(true);
    expect(productUpdatesFeedGuard.safeParse([validItem]).success).toBe(true);
    expect(productUpdatesFeedGuard.safeParse({ items: [validItem] }).success).toBe(false);
    expect(productUpdateFeedItemGuard.safeParse({ ...validItem, id: '' }).success).toBe(false);
    expect(productUpdateFeedItemGuard.safeParse({ ...validItem, title: '' }).success).toBe(false);
    expect(productUpdateFeedItemGuard.safeParse({ ...validItem, publishedDate: '' }).success).toBe(
      false
    );
  });
});

describe('filterUnreadProductUpdates', () => {
  it('excludes items published at or before userCreatedAt', () => {
    const userCreatedAtIso = '2026-11-10T00:00:00.000Z';
    const items = [
      makeFeedItem('older', '2026-11-09T23:59:59.999Z'),
      makeFeedItem('exact', userCreatedAtIso),
      makeFeedItem('newer', '2026-11-10T00:00:00.001Z'),
    ];

    expect(filterIds(items, { userCreatedAt: Date.parse(userCreatedAtIso), now: nowMs })).toEqual([
      'newer',
    ]);
  });

  it('excludes items published at or before max(userCreatedAt, lastReadUpdateAt)', () => {
    const items = [
      makeFeedItem('before-read', '2026-11-14T00:00:00.000Z'),
      makeFeedItem('at-read', '2026-11-15T12:00:00.000Z'),
      makeFeedItem('after-read', '2026-11-16T00:00:00.000Z'),
    ];

    expect(
      filterIds(items, {
        userCreatedAt: Date.parse('2026-11-01T00:00:00.000Z'),
        lastReadUpdateAt: '2026-11-15T12:00:00.000Z',
        now: nowMs,
      })
    ).toEqual(['after-read']);

    expect(
      filterIds(items, {
        userCreatedAt: Date.parse('2026-11-15T12:00:00.000Z'),
        lastReadUpdateAt: '2026-11-01T00:00:00.000Z',
        now: nowMs,
      })
    ).toEqual(['after-read']);
  });

  it('enforces the 30-day cutoff boundary', () => {
    const items = [
      makeFeedItem('expired', new Date(nowMs - productUpdatesMaxAgeMs - 1).toISOString()),
      makeFeedItem('boundary', new Date(nowMs - productUpdatesMaxAgeMs).toISOString()),
      makeFeedItem('recent', new Date(nowMs - 1000).toISOString()),
    ];

    expect(
      filterIds(items, { userCreatedAt: Date.parse('2026-01-01T00:00:00.000Z'), now: nowMs })
    ).toEqual(['recent', 'boundary']);
  });

  it('excludes invalid dates and safely ignores corrupted lastReadUpdateAt', () => {
    const items = [
      makeFeedItem('invalid-date', 'not-a-date'),
      makeFeedItem('valid', '2026-11-20T00:00:00.000Z'),
    ];

    expect(
      filterIds(items, {
        userCreatedAt: Date.parse('2026-11-01T00:00:00.000Z'),
        lastReadUpdateAt: 'invalid-watermark',
        now: nowMs,
      })
    ).toEqual(['valid']);
    expect(filterIds(items, { userCreatedAt: Number.NaN, now: nowMs })).toEqual([]);
  });

  it('sorts unread items descending by publishedDate without mutating input', () => {
    const items = [
      makeFeedItem('middle', '2026-11-15T00:00:00.000Z'),
      makeFeedItem('newest', '2026-11-22T00:00:00.000Z'),
      makeFeedItem('oldest', '2026-11-10T00:00:00.000Z'),
    ];
    const snapshot = [...items];

    expect(
      filterIds(items, { userCreatedAt: Date.parse('2026-11-01T00:00:00.000Z'), now: nowMs })
    ).toEqual(['newest', 'middle', 'oldest']);
    expect(items).toEqual(snapshot);
  });
});

describe('mergeStoredIds', () => {
  it('deduplicates, removes known obsolete IDs, and preserves unknown IDs', () => {
    expect(
      mergeStoredIds([
        ['a', 'b'],
        ['b', 'c'],
      ])
    ).toEqual(['a', 'b', 'c']);
    expect(mergeStoredIds([['old', 'a', 'from-newer-tab'], ['b']], new Set(['old']))).toEqual([
      'a',
      'from-newer-tab',
      'b',
    ]);
  });
});

describe('pickLaterIsoDate', () => {
  it('keeps the monotonically later valid ISO date and ignores missing or invalid values', () => {
    const earlier = '2026-11-16T00:00:00.000Z';
    const later = '2026-11-22T00:00:00.000Z';

    expect(pickLaterIsoDate()).toBeUndefined();
    expect(pickLaterIsoDate('not-a-date', 'still-invalid')).toBeUndefined();
    expect(pickLaterIsoDate(earlier)).toBe(earlier);
    expect(pickLaterIsoDate(undefined, later)).toBe(later);
    expect(pickLaterIsoDate('not-a-date', later)).toBe(later);
    expect(pickLaterIsoDate(earlier, 'not-a-date')).toBe(earlier);
    expect(pickLaterIsoDate(earlier, later)).toBe(later);
    expect(pickLaterIsoDate(later, earlier)).toBe(later);
    expect(pickLaterIsoDate(later, later)).toBe(later);
  });
});

describe('readInteractionState', () => {
  afterEach(() => {
    localStorage.clear();
  });

  it('parses interaction state both with and without optional pendingWatermark', () => {
    localStorage.setItem(
      getProductUpdatesStorageKey('user-1'),
      JSON.stringify({ dismissedIds: ['a'], shownIds: ['a'] })
    );
    expect(readInteractionState('user-1')).toEqual({
      dismissedIds: ['a'],
      shownIds: ['a'],
    });

    localStorage.setItem(
      getProductUpdatesStorageKey('user-1'),
      JSON.stringify({
        dismissedIds: ['a'],
        shownIds: ['a'],
        pendingWatermark: '2026-11-22T00:00:00.000Z',
      })
    );
    expect(readInteractionState('user-1')).toEqual({
      dismissedIds: ['a'],
      shownIds: ['a'],
      pendingWatermark: '2026-11-22T00:00:00.000Z',
    });
  });
});

describe('fetchProductUpdatesFeed', () => {
  const originalFetch = global.fetch;

  afterEach(() => {
    // eslint-disable-next-line @silverhand/fp/no-mutation -- restore global fetch after unit test
    global.fetch = originalFetch;
  });

  it('forwards AbortSignal to fetch and returns empty list on abort', async () => {
    const controller = new AbortController();
    const mockFetch = jest.fn().mockRejectedValue(new Error('Aborted'));
    // eslint-disable-next-line @silverhand/fp/no-mutation -- replace global fetch for unit test
    global.fetch = mockFetch as unknown as typeof fetch;

    const result = await fetchProductUpdatesFeed(
      'https://logto.io/updates.json',
      controller.signal
    );

    expect(result).toEqual([]);
    expect(mockFetch).toHaveBeenCalledWith('https://logto.io/updates.json', {
      signal: controller.signal,
    });
  });
});

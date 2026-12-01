import { appendPath, condString, trySafe } from '@silverhand/essentials';
import { z } from 'zod';

import { storageKeys } from '@/consts/storage';

export type ProductUpdateFeedItem = {
  id: string;
  title: string;
  summary: string;
  publishedDate: string;
};

export type ProductUpdateItem = ProductUpdateFeedItem & {
  url: string;
};

export type FilterUnreadProductUpdatesOptions = {
  userCreatedAt: number;
  lastReadUpdateAt?: string;
  now?: number;
};

export type ProductUpdatesInteractionState = {
  readonly dismissed: Readonly<Record<string, number>>;
  readonly shown: Readonly<Record<string, number>>;
};

export type PruneInteractionStateOptions = {
  userCreatedAt?: number;
  lastReadUpdateAt?: string;
  now?: number;
};

export const productUpdatesMaxAgeMs = 30 * 24 * 60 * 60 * 1000;

export const productUpdateFeedItemGuard = z.object({
  id: z.string().min(1),
  title: z.string().min(1),
  summary: z.string(),
  publishedDate: z.string().min(1),
}) satisfies z.ZodType<ProductUpdateFeedItem>;

export const productUpdatesFeedGuard = z.array(productUpdateFeedItemGuard);

const productUpdatesInteractionStateGuard = z.object({
  dismissed: z.record(z.string(), z.number().finite()),
  shown: z.record(z.string(), z.number().finite()),
}) satisfies z.ZodType<ProductUpdatesInteractionState>;

export const emptyProductUpdatesInteractionState: ProductUpdatesInteractionState = {
  dismissed: {},
  shown: {},
};

export const getProductUpdatesStorageKey = (userId: string) =>
  `${storageKeys.productUpdates}:${userId}`;

export const getProductUpdatesUrl = (
  language: string,
  pathnames: readonly string[],
  baseUrl: string
): string | undefined => {
  const trimmedLanguage = language.trim();
  const localePrefix = condString(
    trimmedLanguage && trimmedLanguage.toLowerCase() !== 'en' && encodeURIComponent(trimmedLanguage)
  );

  return trySafe(() => appendPath(new URL(baseUrl), localePrefix, ...pathnames).href);
};

const getProductUpdatesWatermark = ({
  userCreatedAt,
  lastReadUpdateAt,
}: Pick<FilterUnreadProductUpdatesOptions, 'userCreatedAt' | 'lastReadUpdateAt'>): number => {
  const lastReadAt = lastReadUpdateAt ? Date.parse(lastReadUpdateAt) : Number.NaN;
  return Number.isNaN(lastReadAt) ? userCreatedAt : Math.max(userCreatedAt, lastReadAt);
};

export const filterUnreadProductUpdates = <T extends Pick<ProductUpdateFeedItem, 'publishedDate'>>(
  items: readonly T[],
  { userCreatedAt, lastReadUpdateAt, now = Date.now() }: FilterUnreadProductUpdatesOptions
): T[] => {
  const watermark = getProductUpdatesWatermark({ userCreatedAt, lastReadUpdateAt });
  const cutoff = now - productUpdatesMaxAgeMs;

  return items
    .filter(({ publishedDate }) => {
      const publishedAt = Date.parse(publishedDate);
      return publishedAt > watermark && publishedAt >= cutoff;
    })
    .slice()
    .sort((first, second) => Date.parse(second.publishedDate) - Date.parse(first.publishedDate));
};

export const resolveProductUpdateTimestamp = (publishedDate?: string, now = Date.now()): number => {
  const parsed = publishedDate ? Date.parse(publishedDate) : Number.NaN;
  return Number.isNaN(parsed) ? now : parsed;
};

const mergeTimestampRecords = (
  first: Readonly<Record<string, number>>,
  second: Readonly<Record<string, number>>
): Record<string, number> => ({
  ...first,
  ...Object.fromEntries(
    Object.entries(second).map(([id, timestamp]): [string, number] => [
      id,
      Math.max(first[id] ?? Number.NEGATIVE_INFINITY, timestamp),
    ])
  ),
});

export const mergeInteractionState = (
  first: ProductUpdatesInteractionState,
  second: ProductUpdatesInteractionState
): ProductUpdatesInteractionState => ({
  dismissed: mergeTimestampRecords(first.dismissed, second.dismissed),
  shown: mergeTimestampRecords(first.shown, second.shown),
});

const pruneTimestampRecord = (
  record: Readonly<Record<string, number>>,
  { userCreatedAt, lastReadUpdateAt, now = Date.now() }: PruneInteractionStateOptions
): Record<string, number> => {
  const cutoff = now - productUpdatesMaxAgeMs;
  const watermark =
    userCreatedAt === undefined
      ? Number.NEGATIVE_INFINITY
      : getProductUpdatesWatermark({ userCreatedAt, lastReadUpdateAt });

  return Object.fromEntries(
    Object.entries(record).filter(
      ([, timestamp]) =>
        Number.isFinite(timestamp) &&
        timestamp >= cutoff &&
        (Number.isNaN(watermark) || timestamp > watermark)
    )
  );
};

export const pruneInteractionState = (
  state: ProductUpdatesInteractionState,
  options: PruneInteractionStateOptions
): ProductUpdatesInteractionState => ({
  dismissed: pruneTimestampRecord(state.dismissed, options),
  shown: pruneTimestampRecord(state.shown, options),
});

export const readProductUpdatesInteractionState = (
  userId?: string
): ProductUpdatesInteractionState => {
  if (!userId) {
    return emptyProductUpdatesInteractionState;
  }

  const raw = trySafe(() => localStorage.getItem(getProductUpdatesStorageKey(userId)));
  if (!raw) {
    return emptyProductUpdatesInteractionState;
  }

  const parsed = trySafe(() => productUpdatesInteractionStateGuard.safeParse(JSON.parse(raw)));
  return parsed?.success ? parsed.data : emptyProductUpdatesInteractionState;
};

export const writeProductUpdatesInteractionState = (
  userId: string,
  state: ProductUpdatesInteractionState
): void => {
  trySafe(() => {
    localStorage.setItem(getProductUpdatesStorageKey(userId), JSON.stringify(state));
  });
};

export const fetchProductUpdatesFeed = async (
  url: string,
  signal?: AbortSignal
): Promise<readonly ProductUpdateFeedItem[]> => {
  try {
    const response = await fetch(url, { signal });

    if (!response.ok) {
      return [];
    }

    const payload: unknown = await response.json();
    const parsed = productUpdatesFeedGuard.safeParse(payload);

    return parsed.success ? parsed.data : [];
  } catch {
    return [];
  }
};

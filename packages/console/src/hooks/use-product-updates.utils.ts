import { appendPath, condString, deduplicate, trySafe } from '@silverhand/essentials';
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
  readonly dismissedIds: readonly string[];
  readonly shownIds: readonly string[];
  readonly pendingWatermark?: string;
};

export const productUpdatesMaxAgeMs = 30 * 24 * 60 * 60 * 1000;

export const productUpdateFeedItemGuard = z.object({
  id: z.string().min(1),
  title: z.string().min(1),
  summary: z.string(),
  publishedDate: z.string().min(1),
}) satisfies z.ZodType<ProductUpdateFeedItem>;

export const productUpdatesFeedGuard = z.array(productUpdateFeedItemGuard);

const interactionStateGuard = z.object({
  dismissedIds: z.array(z.string()),
  shownIds: z.array(z.string()),
  pendingWatermark: z.string().optional(),
}) satisfies z.ZodType<ProductUpdatesInteractionState>;

export const emptyInteractionState: ProductUpdatesInteractionState = {
  dismissedIds: [],
  shownIds: [],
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

export const filterUnreadProductUpdates = <T extends Pick<ProductUpdateFeedItem, 'publishedDate'>>(
  items: readonly T[],
  { userCreatedAt, lastReadUpdateAt, now = Date.now() }: FilterUnreadProductUpdatesOptions
): T[] => {
  const lastReadAt = lastReadUpdateAt ? Date.parse(lastReadUpdateAt) : Number.NaN;
  const watermark = Number.isNaN(lastReadAt) ? userCreatedAt : Math.max(userCreatedAt, lastReadAt);
  const cutoff = now - productUpdatesMaxAgeMs;

  return items
    .filter(({ publishedDate }) => {
      const publishedAt = Date.parse(publishedDate);
      return publishedAt > watermark && publishedAt >= cutoff;
    })
    .slice()
    .sort((first, second) => Date.parse(second.publishedDate) - Date.parse(first.publishedDate));
};

export const mergeStoredIds = (
  lists: ReadonlyArray<readonly string[]>,
  obsoleteIds?: ReadonlySet<string>
): string[] => {
  const merged = deduplicate(lists.flat());
  return obsoleteIds && obsoleteIds.size > 0 ? merged.filter((id) => !obsoleteIds.has(id)) : merged;
};

export const pickLaterIsoDate = (first?: string, second?: string): string | undefined => {
  const firstTime = first ? Date.parse(first) : Number.NaN;
  const secondTime = second ? Date.parse(second) : Number.NaN;

  if (Number.isNaN(firstTime)) {
    return Number.isNaN(secondTime) ? undefined : second;
  }

  if (Number.isNaN(secondTime)) {
    return first;
  }

  return secondTime > firstTime ? second : first;
};

export const readInteractionState = (userId?: string): ProductUpdatesInteractionState => {
  if (!userId) {
    return emptyInteractionState;
  }

  const raw = trySafe(() => localStorage.getItem(getProductUpdatesStorageKey(userId)));
  if (!raw) {
    return emptyInteractionState;
  }

  const parsed = trySafe(() => interactionStateGuard.safeParse(JSON.parse(raw)));
  return parsed?.success ? parsed.data : emptyInteractionState;
};

export const writeInteractionState = (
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

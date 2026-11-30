import { useLogto } from '@logto/react';
import { appendPath, condString, trySafe } from '@silverhand/essentials';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { z } from 'zod';

import { isCloud, productUpdatesBaseUrl } from '@/consts/env';
import { storageKeys } from '@/consts/storage';

import useCurrentUser from './use-current-user';
import useUserPreferences from './use-user-preferences';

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

export type UseProductUpdatesResult = {
  readonly items: readonly ProductUpdateItem[];
  readonly dismissItem: (id: string) => void;
  readonly dismissAll: () => void;
  readonly markItemShown: (id: string) => boolean;
};

type StoredProductUpdatesState = {
  dismissedIds: string[];
  shownIds: string[];
};

type FeedState = {
  readonly url: string;
  readonly items: readonly ProductUpdateFeedItem[];
};

type DismissedState = {
  readonly userId?: string;
  readonly ids: readonly string[];
};

export const productUpdatesMaxAgeMs = 30 * 24 * 60 * 60 * 1000;

export const productUpdateFeedItemGuard = z.object({
  id: z.string().min(1),
  title: z.string().min(1),
  summary: z.string(),
  publishedDate: z.string().min(1),
}) satisfies z.ZodType<ProductUpdateFeedItem>;

export const productUpdatesFeedGuard = z.array(productUpdateFeedItemGuard);

const storedProductUpdatesStateGuard = z.object({
  dismissedIds: z.array(z.string()),
  shownIds: z.array(z.string()),
}) satisfies z.ZodType<StoredProductUpdatesState>;

const emptyStoredState: StoredProductUpdatesState = {
  dismissedIds: [],
  shownIds: [],
};

export const getProductUpdatesStorageKey = (userId: string) =>
  `${storageKeys.productUpdates}:${userId}`;

const readStoredState = (userId?: string): StoredProductUpdatesState => {
  if (!userId) {
    return emptyStoredState;
  }

  const raw = trySafe(() => localStorage.getItem(getProductUpdatesStorageKey(userId)));
  if (!raw) {
    return emptyStoredState;
  }

  const parsed = trySafe(() => storedProductUpdatesStateGuard.safeParse(JSON.parse(raw)));
  return parsed?.success ? parsed.data : emptyStoredState;
};

const pruneIds = (ids: readonly string[], eligibleIds: ReadonlySet<string>): string[] => {
  const unique = [...new Set(ids)];
  return eligibleIds.size > 0 ? unique.filter((id) => eligibleIds.has(id)) : unique;
};

const writeStoredState = (
  userId: string,
  state: StoredProductUpdatesState,
  eligibleIds: ReadonlySet<string>
): void => {
  const nextState: StoredProductUpdatesState = {
    dismissedIds: pruneIds(state.dismissedIds, eligibleIds),
    shownIds: pruneIds(state.shownIds, eligibleIds),
  };

  trySafe(() => {
    localStorage.setItem(getProductUpdatesStorageKey(userId), JSON.stringify(nextState));
  });
};

export const getProductUpdatesUrl = (
  language: string,
  pathnames: readonly string[],
  baseUrl: string = productUpdatesBaseUrl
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

const fetchProductUpdatesFeed = async (url: string): Promise<readonly ProductUpdateFeedItem[]> => {
  try {
    const response = await fetch(url);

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

export const useProductUpdates = (): UseProductUpdatesResult => {
  const { isAuthenticated } = useLogto();
  const { user, isLoaded: isUserLoaded } = useCurrentUser();
  const {
    data: userPreferences,
    isLoaded: isPreferencesLoaded,
    update: updateUserPreferences,
  } = useUserPreferences();

  const isReady =
    isCloud && isAuthenticated && isUserLoaded && Boolean(user) && isPreferencesLoaded;
  const activeUserId = isAuthenticated && isUserLoaded ? user?.id : undefined;
  const feedUrl = isReady
    ? getProductUpdatesUrl(userPreferences.language, ['updates.json'])
    : undefined;

  const [feedState, setFeedState] = useState<FeedState>();
  const [dismissedState, setDismissedState] = useState<DismissedState>(() => ({
    userId: activeUserId,
    ids: readStoredState(activeUserId).dismissedIds,
  }));

  const dismissedIdsByUserRef = useRef(new Map<string, Set<string>>());
  const shownIdsByUserRef = useRef(new Map<string, Set<string>>());
  const persistedWatermarkByUserRef = useRef(new Map<string, string>());

  useEffect(() => {
    if (!feedUrl) {
      return;
    }

    const controller = new AbortController();

    void (async () => {
      const items = await fetchProductUpdatesFeed(feedUrl);

      if (!controller.signal.aborted) {
        setFeedState({ url: feedUrl, items });
      }
    })();

    return () => {
      controller.abort();
    };
  }, [feedUrl]);

  const feedItems = feedUrl && feedState?.url === feedUrl ? feedState.items : undefined;

  const eligibleItems = useMemo(() => {
    if (!isReady || !user || !feedItems) {
      return [];
    }

    return filterUnreadProductUpdates(feedItems, {
      userCreatedAt: user.createdAt,
      lastReadUpdateAt: userPreferences.lastReadUpdateAt,
    }).flatMap((item): ProductUpdateItem[] => {
      const url = getProductUpdatesUrl(userPreferences.language, [
        'updates',
        encodeURIComponent(item.id),
      ]);

      return url ? [{ ...item, url }] : [];
    });
  }, [feedItems, isReady, user, userPreferences.language, userPreferences.lastReadUpdateAt]);

  const eligibleItemIds = useMemo(
    () => new Set(eligibleItems.map(({ id }) => id)),
    [eligibleItems]
  );

  const activeDismissedIds = useMemo(
    () =>
      dismissedState.userId === activeUserId
        ? dismissedState.ids
        : readStoredState(activeUserId).dismissedIds,
    [activeUserId, dismissedState]
  );

  const items = useMemo(
    () => eligibleItems.filter(({ id }) => !activeDismissedIds.includes(id)),
    [activeDismissedIds, eligibleItems]
  );

  const persistWatermark = useCallback(() => {
    const latestPublishedDate = eligibleItems[0]?.publishedDate;
    if (!activeUserId || !latestPublishedDate) {
      return;
    }

    if (persistedWatermarkByUserRef.current.get(activeUserId) === latestPublishedDate) {
      return;
    }

    persistedWatermarkByUserRef.current.set(activeUserId, latestPublishedDate);
    void trySafe(async () => {
      await updateUserPreferences({ lastReadUpdateAt: latestPublishedDate });
    });
  }, [activeUserId, eligibleItems, updateUserPreferences]);

  const applyDismissal = useCallback(
    (idsToDismiss: readonly string[]) => {
      if (!activeUserId || idsToDismiss.length === 0) {
        return;
      }

      const inMemorySet = dismissedIdsByUserRef.current.get(activeUserId) ?? new Set<string>();
      dismissedIdsByUserRef.current.set(activeUserId, inMemorySet);

      const stored = readStoredState(activeUserId);
      const nextDismissedIds = [
        ...new Set([
          ...activeDismissedIds,
          ...stored.dismissedIds,
          ...inMemorySet,
          ...idsToDismiss,
        ]),
      ];

      for (const dismissedId of nextDismissedIds) {
        inMemorySet.add(dismissedId);
      }

      writeStoredState(
        activeUserId,
        { ...stored, dismissedIds: nextDismissedIds },
        eligibleItemIds
      );
      setDismissedState({ userId: activeUserId, ids: nextDismissedIds });

      const nextDismissedSet = new Set(nextDismissedIds);
      if (eligibleItems.every(({ id }) => nextDismissedSet.has(id))) {
        persistWatermark();
      }
    },
    [activeDismissedIds, activeUserId, eligibleItemIds, eligibleItems, persistWatermark]
  );

  const dismissItem = useCallback(
    (id: string) => {
      applyDismissal([id]);
    },
    [applyDismissal]
  );

  const dismissAll = useCallback(() => {
    applyDismissal(eligibleItems.map(({ id }) => id));
  }, [applyDismissal, eligibleItems]);

  const markItemShown = useCallback(
    (id: string): boolean => {
      if (!activeUserId) {
        return false;
      }

      const inMemorySet = shownIdsByUserRef.current.get(activeUserId) ?? new Set<string>();
      shownIdsByUserRef.current.set(activeUserId, inMemorySet);

      const stored = readStoredState(activeUserId);
      if (inMemorySet.has(id) || stored.shownIds.includes(id)) {
        inMemorySet.add(id);
        return false;
      }

      inMemorySet.add(id);
      writeStoredState(
        activeUserId,
        { ...stored, shownIds: [...stored.shownIds, id] },
        eligibleItemIds
      );
      return true;
    },
    [activeUserId, eligibleItemIds]
  );

  return {
    items,
    dismissItem,
    dismissAll,
    markItemShown,
  };
};

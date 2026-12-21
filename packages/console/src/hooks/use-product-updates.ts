import { useLogto } from '@logto/react';
import { trySafe } from '@silverhand/essentials';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';

import { isCloud, productUpdatesBaseUrl } from '@/consts/env';

import useCurrentUser from './use-current-user';
import {
  emptyInteractionState,
  fetchProductUpdatesFeed,
  filterUnreadProductUpdates,
  getProductUpdatesUrl,
  mergeStoredIds,
  pickLaterIsoDate,
  readInteractionState,
  writeInteractionState,
  type ProductUpdateFeedItem,
  type ProductUpdateItem,
  type ProductUpdatesInteractionState,
} from './use-product-updates.utils';
import useUserPreferences from './use-user-preferences';

export type { ProductUpdateFeedItem, ProductUpdateItem } from './use-product-updates.utils';

export type UseProductUpdatesResult = {
  readonly userId?: string;
  readonly language: string;
  readonly allUpdatesUrl?: string;
  readonly items: readonly ProductUpdateItem[];
  readonly markRead: (ids: readonly string[]) => void;
};

type FeedState = {
  readonly url: string;
  readonly items: readonly ProductUpdateFeedItem[];
};

type UserInteractionSnapshot = {
  readonly userId?: string;
  readonly state: ProductUpdatesInteractionState;
};

const mergeInteractionStates = (
  first: ProductUpdatesInteractionState,
  second: ProductUpdatesInteractionState
): ProductUpdatesInteractionState => {
  const pendingWatermark = pickLaterIsoDate(first.pendingWatermark, second.pendingWatermark);

  return {
    dismissedIds: mergeStoredIds([first.dismissedIds, second.dismissedIds]),
    ...(pendingWatermark ? { pendingWatermark } : {}),
  };
};

const useProductUpdatesInteractionState = (
  userId: string | undefined,
  eligibleItems: readonly ProductUpdateItem[],
  obsoleteIds: ReadonlySet<string>
) => {
  const fallbackByUserRef = useRef(new Map<string, ProductUpdatesInteractionState>());

  const readLatest = useCallback((targetUserId?: string): ProductUpdatesInteractionState => {
    if (!targetUserId) {
      return emptyInteractionState;
    }

    const fallback = fallbackByUserRef.current.get(targetUserId) ?? emptyInteractionState;
    return mergeInteractionStates(fallback, readInteractionState(targetUserId));
  }, []);

  const [snapshot, setSnapshot] = useState<UserInteractionSnapshot>(() => ({
    userId,
    state: readLatest(userId),
  }));

  const currentState = useMemo(
    () => (snapshot.userId === userId ? snapshot.state : readLatest(userId)),
    [readLatest, snapshot, userId]
  );

  const markRead = useCallback(
    (ids: readonly string[]) => {
      if (!userId || ids.length === 0) {
        return;
      }

      const latest = mergeInteractionStates(currentState, readLatest(userId));
      const dismissedIds = mergeStoredIds([latest.dismissedIds, ids], obsoleteIds);
      const readIds = new Set(dismissedIds);
      // A single timestamp cannot represent gaps when updates are opened out of order.
      const pendingWatermark = pickLaterIsoDate(
        latest.pendingWatermark,
        eligibleItems.every(({ id }) => readIds.has(id))
          ? eligibleItems[0]?.publishedDate
          : undefined
      );
      const next: ProductUpdatesInteractionState = {
        dismissedIds,
        ...(pendingWatermark ? { pendingWatermark } : {}),
      };

      fallbackByUserRef.current.set(userId, next);
      writeInteractionState(userId, next);
      setSnapshot({ userId, state: next });
    },
    [currentState, eligibleItems, obsoleteIds, readLatest, userId]
  );

  const clearPendingWatermark = useCallback(
    (targetUserId: string, watermark: string) => {
      const latest = readLatest(targetUserId);

      if (latest.pendingWatermark !== watermark) {
        return;
      }

      const next: ProductUpdatesInteractionState = {
        dismissedIds: latest.dismissedIds,
      };

      fallbackByUserRef.current.set(targetUserId, next);
      writeInteractionState(targetUserId, next);
      setSnapshot({ userId: targetUserId, state: next });
    },
    [readLatest]
  );

  return {
    state: currentState,
    markRead,
    clearPendingWatermark,
  };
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
    ? getProductUpdatesUrl(userPreferences.language, ['updates.json'], productUpdatesBaseUrl)
    : undefined;

  const [feedState, setFeedState] = useState<FeedState>();
  const attemptedWatermarkByUserRef = useRef(new Map<string, string>());

  useEffect(() => {
    if (!feedUrl) {
      return;
    }

    const controller = new AbortController();

    void (async () => {
      const items = await fetchProductUpdatesFeed(feedUrl, controller.signal);

      if (!controller.signal.aborted) {
        setFeedState({ url: feedUrl, items });
      }
    })();

    return () => {
      controller.abort();
    };
  }, [feedUrl]);

  const feedItems = feedUrl && feedState?.url === feedUrl ? feedState.items : undefined;

  const unreadFeedItems = useMemo(() => {
    if (!isReady || !user || !feedItems) {
      return [];
    }

    return filterUnreadProductUpdates(feedItems, {
      userCreatedAt: user.createdAt,
      lastReadUpdateAt: userPreferences.lastReadUpdateAt,
    });
  }, [feedItems, isReady, user, userPreferences.lastReadUpdateAt]);

  const eligibleItems = useMemo(
    () =>
      unreadFeedItems.flatMap((item): ProductUpdateItem[] => {
        const url = getProductUpdatesUrl(
          userPreferences.language,
          ['updates', encodeURIComponent(item.id)],
          productUpdatesBaseUrl
        );

        return url ? [{ ...item, url }] : [];
      }),
    [unreadFeedItems, userPreferences.language]
  );

  // Only IDs known in the current feed to be expired or already covered by `lastReadUpdateAt`
  // are evicted on write—so unseen IDs written by a newer tab are always preserved.
  const obsoleteItemIds = useMemo(() => {
    if (!isReady || !user || !feedItems) {
      return new Set<string>();
    }

    const unreadIdSet = new Set(unreadFeedItems.map(({ id }) => id));
    return new Set(feedItems.map(({ id }) => id).filter((id) => !unreadIdSet.has(id)));
  }, [feedItems, isReady, unreadFeedItems, user]);

  const {
    state: interactionState,
    markRead,
    clearPendingWatermark,
  } = useProductUpdatesInteractionState(activeUserId, eligibleItems, obsoleteItemIds);

  const items = useMemo(() => {
    const readIds = new Set(interactionState.dismissedIds);
    return eligibleItems.filter(({ id }) => !readIds.has(id));
  }, [eligibleItems, interactionState.dismissedIds]);

  const { pendingWatermark } = interactionState;

  // Reconcile a pending watermark once all updates are read (both immediately and on
  // subsequent remounts after a transient write failure) without letting stale tabs regress it.
  useEffect(() => {
    if (!isReady || !activeUserId || !pendingWatermark) {
      return;
    }

    const lastReadTime = userPreferences.lastReadUpdateAt
      ? Date.parse(userPreferences.lastReadUpdateAt)
      : Number.NaN;

    if (!Number.isNaN(lastReadTime) && lastReadTime >= Date.parse(pendingWatermark)) {
      clearPendingWatermark(activeUserId, pendingWatermark);
      return;
    }

    if (attemptedWatermarkByUserRef.current.get(activeUserId) === pendingWatermark) {
      return;
    }

    attemptedWatermarkByUserRef.current.set(activeUserId, pendingWatermark);
    void trySafe(async () => {
      await updateUserPreferences({ lastReadUpdateAt: pendingWatermark });
      clearPendingWatermark(activeUserId, pendingWatermark);
    });
  }, [
    activeUserId,
    clearPendingWatermark,
    isReady,
    pendingWatermark,
    updateUserPreferences,
    userPreferences.lastReadUpdateAt,
  ]);

  return {
    userId: activeUserId,
    language: userPreferences.language,
    allUpdatesUrl: getProductUpdatesUrl(
      userPreferences.language,
      ['updates'],
      productUpdatesBaseUrl
    ),
    items,
    markRead,
  };
};

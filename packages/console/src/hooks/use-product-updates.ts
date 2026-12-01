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
  readInteractionState,
  writeInteractionState,
  type ProductUpdateFeedItem,
  type ProductUpdateItem,
  type ProductUpdatesInteractionState,
} from './use-product-updates.utils';
import useUserPreferences from './use-user-preferences';

export type { ProductUpdateFeedItem, ProductUpdateItem } from './use-product-updates.utils';

export type UseProductUpdatesResult = {
  readonly items: readonly ProductUpdateItem[];
  readonly dismissItem: (id: string) => void;
  readonly dismissAll: () => void;
  readonly markItemShown: (id: string) => boolean;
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
  second: ProductUpdatesInteractionState,
  obsoleteIds?: ReadonlySet<string>
): ProductUpdatesInteractionState => ({
  dismissedIds: mergeStoredIds([first.dismissedIds, second.dismissedIds], obsoleteIds),
  shownIds: mergeStoredIds([first.shownIds, second.shownIds], obsoleteIds),
});

const useProductUpdatesInteractionState = (
  userId: string | undefined,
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

  const appendIds = useCallback(
    (field: keyof ProductUpdatesInteractionState, ids: readonly string[]) => {
      if (!userId || ids.length === 0) {
        return;
      }

      const latest = mergeInteractionStates(currentState, readLatest(userId), obsoleteIds);
      const next: ProductUpdatesInteractionState = {
        ...latest,
        [field]: mergeStoredIds([latest[field], ids], obsoleteIds),
      };

      fallbackByUserRef.current.set(userId, next);
      writeInteractionState(userId, next);

      if (field === 'dismissedIds') {
        setSnapshot({ userId, state: next });
      }
    },
    [currentState, obsoleteIds, readLatest, userId]
  );

  return {
    state: currentState,
    readLatest,
    appendIds,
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
    readLatest,
    appendIds,
  } = useProductUpdatesInteractionState(activeUserId, obsoleteItemIds);

  const items = useMemo(
    () => eligibleItems.filter(({ id }) => !interactionState.dismissedIds.includes(id)),
    [eligibleItems, interactionState.dismissedIds]
  );

  const latestEligiblePublishedDate = eligibleItems[0]?.publishedDate;
  const shouldReconcileWatermark =
    isReady && Boolean(activeUserId) && Boolean(latestEligiblePublishedDate) && items.length === 0;

  // Reconcile the server watermark whenever every eligible card is locally dismissed
  // (both on immediate clear and on subsequent remount/reload after a transient write failure).
  useEffect(() => {
    if (!shouldReconcileWatermark || !activeUserId || !latestEligiblePublishedDate) {
      return;
    }

    if (attemptedWatermarkByUserRef.current.get(activeUserId) === latestEligiblePublishedDate) {
      return;
    }

    attemptedWatermarkByUserRef.current.set(activeUserId, latestEligiblePublishedDate);
    void trySafe(async () => {
      await updateUserPreferences({ lastReadUpdateAt: latestEligiblePublishedDate });
    });
  }, [activeUserId, latestEligiblePublishedDate, shouldReconcileWatermark, updateUserPreferences]);

  const dismissItem = useCallback(
    (id: string) => {
      appendIds('dismissedIds', [id]);
    },
    [appendIds]
  );

  const dismissAll = useCallback(() => {
    appendIds(
      'dismissedIds',
      eligibleItems.map(({ id }) => id)
    );
  }, [appendIds, eligibleItems]);

  const markItemShown = useCallback(
    (id: string): boolean => {
      if (!activeUserId || readLatest(activeUserId).shownIds.includes(id)) {
        return false;
      }

      appendIds('shownIds', [id]);
      return true;
    },
    [activeUserId, appendIds, readLatest]
  );

  return {
    items,
    dismissItem,
    dismissAll,
    markItemShown,
  };
};

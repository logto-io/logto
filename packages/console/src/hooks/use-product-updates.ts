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

type InteractionIdField = 'dismissedIds' | 'shownIds';

const mergeInteractionStates = (
  first: ProductUpdatesInteractionState,
  second: ProductUpdatesInteractionState,
  obsoleteIds?: ReadonlySet<string>
): ProductUpdatesInteractionState => {
  const pendingWatermark = pickLaterIsoDate(first.pendingWatermark, second.pendingWatermark);

  return {
    dismissedIds: mergeStoredIds([first.dismissedIds, second.dismissedIds], obsoleteIds),
    shownIds: mergeStoredIds([first.shownIds, second.shownIds], obsoleteIds),
    ...(pendingWatermark ? { pendingWatermark } : {}),
  };
};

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
    (
      field: InteractionIdField,
      ids: readonly string[],
      getPendingWatermark?: (nextIds: readonly string[]) => string | undefined
    ) => {
      if (!userId || ids.length === 0) {
        return;
      }

      const latest = mergeInteractionStates(currentState, readLatest(userId), obsoleteIds);
      const nextFieldIds = mergeStoredIds([latest[field], ids], obsoleteIds);
      const pendingWatermark = pickLaterIsoDate(
        latest.pendingWatermark,
        getPendingWatermark?.(nextFieldIds)
      );
      const next: ProductUpdatesInteractionState = {
        ...latest,
        [field]: nextFieldIds,
        ...(pendingWatermark ? { pendingWatermark } : {}),
      };

      fallbackByUserRef.current.set(userId, next);
      writeInteractionState(userId, next);

      if (field === 'dismissedIds') {
        setSnapshot({ userId, state: next });
      }
    },
    [currentState, obsoleteIds, readLatest, userId]
  );

  const clearPendingWatermark = useCallback(
    (targetUserId: string, watermark: string) => {
      const latest = readLatest(targetUserId);

      if (latest.pendingWatermark !== watermark) {
        return;
      }

      const next: ProductUpdatesInteractionState = {
        dismissedIds: latest.dismissedIds,
        shownIds: latest.shownIds,
      };

      fallbackByUserRef.current.set(targetUserId, next);
      writeInteractionState(targetUserId, next);
      setSnapshot({ userId: targetUserId, state: next });
    },
    [readLatest]
  );

  return {
    state: currentState,
    readLatest,
    appendIds,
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
    readLatest,
    appendIds,
    clearPendingWatermark,
  } = useProductUpdatesInteractionState(activeUserId, obsoleteItemIds);

  const items = useMemo(
    () => eligibleItems.filter(({ id }) => !interactionState.dismissedIds.includes(id)),
    [eligibleItems, interactionState.dismissedIds]
  );

  const { pendingWatermark } = interactionState;

  // Reconcile a pending watermark recorded by an explicit stack clear (both immediately and on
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

  const getPendingWatermarkIfCleared = useCallback(
    (nextDismissedIds: readonly string[]) => {
      if (eligibleItems.length === 0) {
        return;
      }

      const dismissedIdSet = new Set(nextDismissedIds);
      return eligibleItems.every(({ id }) => dismissedIdSet.has(id))
        ? eligibleItems[0]?.publishedDate
        : undefined;
    },
    [eligibleItems]
  );

  const dismissItem = useCallback(
    (id: string) => {
      appendIds('dismissedIds', [id], getPendingWatermarkIfCleared);
    },
    [appendIds, getPendingWatermarkIfCleared]
  );

  const dismissAll = useCallback(() => {
    appendIds(
      'dismissedIds',
      eligibleItems.map(({ id }) => id),
      getPendingWatermarkIfCleared
    );
  }, [appendIds, eligibleItems, getPendingWatermarkIfCleared]);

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

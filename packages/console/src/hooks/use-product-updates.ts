import { useLogto } from '@logto/react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';

import { isCloud, productUpdatesBaseUrl } from '@/consts/env';

import useCurrentUser from './use-current-user';
import {
  emptyProductUpdatesInteractionState,
  fetchProductUpdatesFeed,
  filterUnreadProductUpdates,
  getProductUpdatesUrl,
  mergeInteractionState,
  pruneInteractionState,
  readProductUpdatesInteractionState,
  resolveProductUpdateTimestamp,
  writeProductUpdatesInteractionState,
  type ProductUpdateFeedItem,
  type ProductUpdateItem,
  type ProductUpdatesInteractionState,
  type PruneInteractionStateOptions,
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

type WatermarkSyncEntry = {
  readonly date: string;
  readonly status: 'in_flight' | 'reconciled' | 'failed';
};

const useProductUpdatesInteractionState = (
  userId: string | undefined,
  pruneOptions: PruneInteractionStateOptions
) => {
  const fallbackByUserRef = useRef(new Map<string, ProductUpdatesInteractionState>());

  const readLatest = useCallback((targetUserId?: string): ProductUpdatesInteractionState => {
    if (!targetUserId) {
      return emptyProductUpdatesInteractionState;
    }

    const stored = readProductUpdatesInteractionState(targetUserId);
    const fallback =
      fallbackByUserRef.current.get(targetUserId) ?? emptyProductUpdatesInteractionState;
    return mergeInteractionState(fallback, stored);
  }, []);

  const [snapshot, setSnapshot] = useState<UserInteractionSnapshot>(() => ({
    userId,
    state: readLatest(userId),
  }));

  const currentState = useMemo(
    () => (snapshot.userId === userId ? snapshot.state : readLatest(userId)),
    [readLatest, snapshot, userId]
  );

  const commit = useCallback(
    (
      updater: (current: ProductUpdatesInteractionState) => ProductUpdatesInteractionState,
      { updateReactState }: { updateReactState: boolean }
    ) => {
      if (!userId) {
        return;
      }

      const latest = mergeInteractionState(currentState, readLatest(userId));
      const next = pruneInteractionState(updater(latest), pruneOptions);
      fallbackByUserRef.current.set(userId, next);
      writeProductUpdatesInteractionState(userId, next);

      if (updateReactState) {
        setSnapshot({ userId, state: next });
      }
    },
    [currentState, pruneOptions, readLatest, userId]
  );

  return {
    state: currentState,
    readLatest,
    commit,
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
  const watermarkSyncByUserRef = useRef(new Map<string, WatermarkSyncEntry>());

  const pruneOptions = useMemo(
    (): PruneInteractionStateOptions => ({
      userCreatedAt: user?.createdAt,
      lastReadUpdateAt: userPreferences.lastReadUpdateAt,
    }),
    [user?.createdAt, userPreferences.lastReadUpdateAt]
  );

  const {
    state: interactionState,
    readLatest,
    commit,
  } = useProductUpdatesInteractionState(activeUserId, pruneOptions);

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

  const eligibleItems = useMemo(() => {
    if (!isReady || !user || !feedItems) {
      return [];
    }

    return filterUnreadProductUpdates(feedItems, {
      userCreatedAt: user.createdAt,
      lastReadUpdateAt: userPreferences.lastReadUpdateAt,
    }).flatMap((item): ProductUpdateItem[] => {
      const url = getProductUpdatesUrl(
        userPreferences.language,
        ['updates', encodeURIComponent(item.id)],
        productUpdatesBaseUrl
      );

      return url ? [{ ...item, url }] : [];
    });
  }, [feedItems, isReady, user, userPreferences.language, userPreferences.lastReadUpdateAt]);

  const eligibleItemById = useMemo(
    () => new Map(eligibleItems.map((item) => [item.id, item])),
    [eligibleItems]
  );

  const items = useMemo(
    () => eligibleItems.filter(({ id }) => !(id in interactionState.dismissed)),
    [eligibleItems, interactionState.dismissed]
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

    const syncEntry = watermarkSyncByUserRef.current.get(activeUserId);
    if (syncEntry?.date === latestEligiblePublishedDate) {
      return;
    }

    watermarkSyncByUserRef.current.set(activeUserId, {
      date: latestEligiblePublishedDate,
      status: 'in_flight',
    });

    void (async () => {
      try {
        await updateUserPreferences({ lastReadUpdateAt: latestEligiblePublishedDate });
        watermarkSyncByUserRef.current.set(activeUserId, {
          date: latestEligiblePublishedDate,
          status: 'reconciled',
        });
      } catch {
        watermarkSyncByUserRef.current.set(activeUserId, {
          date: latestEligiblePublishedDate,
          status: 'failed',
        });
      }
    })();
  }, [activeUserId, latestEligiblePublishedDate, shouldReconcileWatermark, updateUserPreferences]);

  const dismissItems = useCallback(
    (itemsToDismiss: ReadonlyArray<Pick<ProductUpdateFeedItem, 'id' | 'publishedDate'>>) => {
      if (!activeUserId || itemsToDismiss.length === 0) {
        return;
      }

      const entries = Object.fromEntries(
        itemsToDismiss.map(({ id, publishedDate }) => [
          id,
          resolveProductUpdateTimestamp(publishedDate),
        ])
      );

      commit(
        (current) => ({
          ...current,
          dismissed: { ...current.dismissed, ...entries },
        }),
        { updateReactState: true }
      );
    },
    [activeUserId, commit]
  );

  const dismissItem = useCallback(
    (id: string) => {
      const item = eligibleItemById.get(id);
      dismissItems([{ id, publishedDate: item?.publishedDate ?? '' }]);
    },
    [dismissItems, eligibleItemById]
  );

  const dismissAll = useCallback(() => {
    dismissItems(eligibleItems);
  }, [dismissItems, eligibleItems]);

  const markItemShown = useCallback(
    (id: string): boolean => {
      if (!activeUserId) {
        return false;
      }

      const latest = readLatest(activeUserId);
      if (id in latest.shown) {
        return false;
      }

      const timestamp = resolveProductUpdateTimestamp(eligibleItemById.get(id)?.publishedDate);
      commit(
        (current) => ({
          ...current,
          shown: { ...current.shown, [id]: timestamp },
        }),
        { updateReactState: false }
      );
      return true;
    },
    [activeUserId, commit, eligibleItemById, readLatest]
  );

  return {
    items,
    dismissItem,
    dismissAll,
    markItemShown,
  };
};

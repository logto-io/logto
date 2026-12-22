import { usePostHog } from 'posthog-js/react';
import { useEffect, useRef } from 'react';

import { useProductUpdates } from '@/hooks/use-product-updates';

import ProductUpdatesPopover from '.';

type Props = {
  readonly isHidden?: boolean;
};

export default function ProductUpdatesContainer({ isHidden = false }: Props) {
  const { userId, language, items, allUpdatesUrl, markRead } = useProductUpdates();
  const postHog = usePostHog();
  const visibleUserId = !isHidden && items.length > 0 ? userId : undefined;
  const shownTo = useRef<string>();

  useEffect(() => {
    if (visibleUserId && visibleUserId !== shownTo.current) {
      postHog.capture('console:update_popover_shown', {
        unread_count: items.length,
        update_ids: items.map(({ id }) => id),
        language,
      });
    }
    // eslint-disable-next-line @silverhand/fp/no-mutation -- Track visibility across renders without triggering another render.
    shownTo.current = visibleUserId;
  }, [items, language, postHog, visibleUserId]);

  if (!visibleUserId) {
    return null;
  }

  const unreadIds = items.map(({ id }) => id);
  const unreadProperties = { update_ids: unreadIds, count: unreadIds.length, language };

  return (
    <ProductUpdatesPopover
      key={visibleUserId}
      unreadItems={items}
      allUpdatesUrl={allUpdatesUrl}
      onOpen={(id, position) => {
        postHog.capture('console:update_card_clicked', { update_id: id, position, language });
        if (unreadIds.includes(id)) {
          markRead([id]);
        }
      }}
      onOpenAll={() => {
        postHog.capture('console:update_all_clicked', unreadProperties);
      }}
      onDismiss={() => {
        postHog.capture('console:update_popover_dismissed', unreadProperties);
        markRead(unreadIds);
      }}
    />
  );
}

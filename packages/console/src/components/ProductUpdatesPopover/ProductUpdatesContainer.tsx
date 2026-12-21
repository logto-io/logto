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

  return (
    <ProductUpdatesPopover
      key={visibleUserId}
      unreadItems={items}
      allUpdatesUrl={allUpdatesUrl}
      onOpen={(id, position) => {
        postHog.capture('console:update_card_clicked', { update_id: id, position, language });
        if (items.some((item) => item.id === id)) {
          markRead([id]);
        }
      }}
      onClose={(reason) => {
        const ids = items.map(({ id }) => id);
        postHog.capture(
          reason === 'all_updates'
            ? 'console:update_all_clicked'
            : 'console:update_popover_dismissed',
          { update_ids: ids, count: ids.length, language }
        );
        markRead(ids);
      }}
    />
  );
}

import { usePostHog } from 'posthog-js/react';
import { useCallback } from 'react';

import { useProductUpdates } from '@/hooks/use-product-updates';
import useUserPreferences from '@/hooks/use-user-preferences';

import { ProductUpdatesCardStack, type ProductUpdateItem } from '.';

type Props = {
  readonly isHidden?: boolean;
};

function ProductUpdatesContainer({ isHidden = false }: Props) {
  const { items, dismissItem, dismissAll, markItemShown } = useProductUpdates();
  const {
    data: { language },
  } = useUserPreferences();
  const postHog = usePostHog();

  const handleActiveItemChange = useCallback(
    (item: ProductUpdateItem) => {
      if (!markItemShown(item.id)) {
        return;
      }

      postHog.capture('console:update_card_shown', {
        update_id: item.id,
        language,
      });
    },
    [language, markItemShown, postHog]
  );

  const handleOpen = useCallback(
    (item: ProductUpdateItem) => {
      postHog.capture('console:update_card_clicked', {
        update_id: item.id,
        language,
      });
      dismissItem(item.id);
    },
    [dismissItem, language, postHog]
  );

  const handleDismiss = useCallback(
    (item: ProductUpdateItem) => {
      postHog.capture('console:update_card_dismissed', {
        update_id: item.id,
        language,
      });
      dismissItem(item.id);
    },
    [dismissItem, language, postHog]
  );

  const handleDismissAll = useCallback(() => {
    postHog.capture('console:update_dismiss_all', {
      count: items.length,
      update_ids: items.map(({ id }) => id),
      language,
    });
    dismissAll();
  }, [dismissAll, items, language, postHog]);

  if (isHidden || items.length === 0) {
    return null;
  }

  return (
    <ProductUpdatesCardStack
      items={items}
      onOpen={handleOpen}
      onDismiss={handleDismiss}
      onDismissAll={handleDismissAll}
      onActiveItemChange={handleActiveItemChange}
    />
  );
}

export default ProductUpdatesContainer;

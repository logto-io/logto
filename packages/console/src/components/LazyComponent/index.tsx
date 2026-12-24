import { once, trySafe } from '@silverhand/essentials';
import {
  type Attributes,
  type ComponentType,
  type PropsWithoutRef,
  type ReactNode,
  Suspense,
} from 'react';
import { useTranslation } from 'react-i18next';
import { safeLazy } from 'react-safe-lazy';

import Card from '@/ds-components/Card';
import FormFieldSkeleton from '@/ds-components/FormField/Skeleton';

export function PanelSkeleton() {
  const { t } = useTranslation(undefined, { keyPrefix: 'admin_console' });

  return (
    <div role="status" aria-label={t('general.loading')}>
      <Card>
        <FormFieldSkeleton formFieldCount={3} />
      </Card>
    </div>
  );
}

type LazyComponentProps<Props> = Attributes & PropsWithoutRef<Props>;

/**
 * Create lazy components at module scope. Each owns its Suspense boundary so switching
 * components unmounts the previous one and releases its navigation blockers immediately.
 */
export const createLazyComponent =
  (fallback: ReactNode) =>
  <Props,>(load: () => Promise<{ default: ComponentType<Props> }>) => {
    // Vite skips CSS it has already requested, even if it is still loading or failed.
    // Share the original promise so navigation waits for CSS and sees any failure.
    const loadOnce = once(load);
    // eslint-disable-next-line @silverhand/fp/no-mutation -- react-safe-lazy keys reload attempts by the loader's source.
    loadOnce.toString = () => load.toString();
    const Component = safeLazy(loadOnce);

    function LazyComponent(props: LazyComponentProps<Props>) {
      return (
        <Suspense fallback={fallback}>
          <Component {...props} />
        </Suspense>
      );
    }

    // Let safeLazy handle retries and reloads only when the user navigates.
    // eslint-disable-next-line @silverhand/fp/no-mutation -- This is a static method on a new component.
    LazyComponent.preload = () => {
      void trySafe(loadOnce);
    };

    return LazyComponent;
  };

export const lazyPanel = createLazyComponent(<PanelSkeleton />);

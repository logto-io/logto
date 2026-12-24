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
    const Component = safeLazy(load);

    function LazyComponent(props: LazyComponentProps<Props>) {
      return (
        <Suspense fallback={fallback}>
          <Component {...props} />
        </Suspense>
      );
    }

    return LazyComponent;
  };

export const lazyPanel = createLazyComponent(<PanelSkeleton />);

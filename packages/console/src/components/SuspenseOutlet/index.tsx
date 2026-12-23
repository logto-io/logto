import { Suspense } from 'react';
import { useTranslation } from 'react-i18next';
import { Outlet, type OutletProps } from 'react-router-dom';

import Card from '@/ds-components/Card';
import FormFieldSkeleton from '@/ds-components/FormField/Skeleton';

function PanelSkeleton() {
  const { t } = useTranslation(undefined, { keyPrefix: 'admin_console' });

  return (
    <div role="status" aria-label={t('general.loading')}>
      <Card>
        <FormFieldSkeleton formFieldCount={3} />
      </Card>
    </div>
  );
}

function SuspenseOutlet({ context }: Readonly<OutletProps>) {
  return (
    <Suspense fallback={<PanelSkeleton />}>
      <Outlet context={context} />
    </Suspense>
  );
}

export default SuspenseOutlet;

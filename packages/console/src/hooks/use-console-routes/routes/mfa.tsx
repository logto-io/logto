import { FormCardsSkeleton } from '@/components/FormCard/Skeleton';
import { createLazyComponent } from '@/components/LazyComponent';
import PageWrapper from '@/pages/Mfa/PageWrapper';

import type { ConsoleRoute } from '../types';

const Mfa = createLazyComponent(
  <PageWrapper>
    <FormCardsSkeleton fieldCounts={[1, 1]} />
  </PageWrapper>
)(async () => import('@/pages/Mfa'));

export const mfa: ConsoleRoute = { path: 'mfa', preload: Mfa.preload, element: <Mfa /> };

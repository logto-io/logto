import { createLazyComponent } from '@/components/LazyComponent';
import PageWrapper from '@/pages/Mfa/PageWrapper';
import Skeleton from '@/pages/Mfa/Skeleton';

import type { ConsoleRoute } from '../types';

const Mfa = createLazyComponent(
  <PageWrapper>
    <Skeleton />
  </PageWrapper>
)(async () => import('@/pages/Mfa'));

export const mfa: ConsoleRoute = { path: 'mfa', preload: Mfa.preload, element: <Mfa /> };

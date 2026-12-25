import { type RouteObject } from 'react-router-dom';

import { createLazyComponent } from '@/components/LazyComponent';
import PageWrapper from '@/pages/Mfa/PageWrapper';
import Skeleton from '@/pages/Mfa/Skeleton';

const Mfa = createLazyComponent(
  <PageWrapper>
    <Skeleton />
  </PageWrapper>
)(async () => import('@/pages/Mfa'));

export const mfa: RouteObject = { path: 'mfa', element: <Mfa /> };

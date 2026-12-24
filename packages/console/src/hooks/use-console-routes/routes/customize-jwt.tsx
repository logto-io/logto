import { safeLazy } from 'react-safe-lazy';

import FormCardSkeleton from '@/components/FormCard/Skeleton';
import { createLazyComponent } from '@/components/LazyComponent';
import PageSkeleton from '@/components/PageSkeleton';

import type { ConsoleRoute } from '../types';

const CustomizeJwt = createLazyComponent(
  <PageSkeleton title="jwt_claims.title" subtitle="jwt_claims.description">
    <FormCardSkeleton formFieldCount={2} />
    <FormCardSkeleton formFieldCount={1} />
  </PageSkeleton>
)(async () => import('@/pages/CustomizeJwt'));
const CustomizeJwtDetails = safeLazy(async () => import('@/pages/CustomizeJwtDetails'));

export const customizeJwt: ConsoleRoute = {
  path: 'customize-jwt',
  preload: CustomizeJwt.preload,
  children: [
    { index: true, element: <CustomizeJwt /> },
    { path: ':tokenType/:action', element: <CustomizeJwtDetails /> },
  ],
};

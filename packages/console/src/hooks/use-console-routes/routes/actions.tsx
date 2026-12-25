import { type RouteObject } from 'react-router-dom';
import { safeLazy } from 'react-safe-lazy';

import { createLazyComponent } from '@/components/LazyComponent';
import PageSkeleton from '@/components/PageSkeleton';
import Skeleton from '@/pages/Actions/Skeleton';

const Actions = createLazyComponent(
  <PageSkeleton title="actions.title" subtitle="actions.subtitle">
    <Skeleton />
  </PageSkeleton>
)(async () => import('@/pages/Actions'));
const ActionDetails = safeLazy(async () => import('@/pages/Actions/ActionDetails'));

export const actions: RouteObject = {
  path: 'actions',
  children: [
    { index: true, element: <Actions /> },
    { path: ':actionType/:mode', element: <ActionDetails /> },
  ],
};

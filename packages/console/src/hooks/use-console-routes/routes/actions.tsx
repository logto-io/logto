import { safeLazy } from 'react-safe-lazy';

import { createLazyComponent } from '@/components/LazyComponent';
import PageSkeleton from '@/components/PageSkeleton';
import Skeleton from '@/pages/Actions/Skeleton';

import type { ConsoleRoute } from '../types';

const Actions = createLazyComponent(
  <PageSkeleton title="actions.title" subtitle="actions.subtitle">
    <Skeleton />
  </PageSkeleton>
)(async () => import('@/pages/Actions'));
const ActionDetails = safeLazy(async () => import('@/pages/Actions/ActionDetails'));

export const actions: ConsoleRoute = {
  path: 'actions',
  preload: Actions.preload,
  children: [
    { index: true, element: <Actions /> },
    { path: ':actionType/:mode', element: <ActionDetails /> },
  ],
};

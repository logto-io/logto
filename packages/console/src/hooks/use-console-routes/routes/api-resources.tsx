import { Navigate } from 'react-router-dom';
import { safeLazy } from 'react-safe-lazy';

import { createLazyComponent, lazyPanel } from '@/components/LazyComponent';
import { TablePageSkeleton } from '@/components/PageSkeleton';
import { ApiResourceDetailsTabs } from '@/consts';

import type { ConsoleRoute } from '../types';

const ApiResources = createLazyComponent(
  <TablePageSkeleton
    title="api_resources.title"
    subtitle="api_resources.subtitle"
    columnSpans={[6, 10]}
  />
)(async () => import('@/pages/ApiResources'));
const ApiResourceDetails = safeLazy(async () => import('@/pages/ApiResourceDetails'));
const ApiResourcePermissions = lazyPanel(
  async () => import('@/pages/ApiResourceDetails/ApiResourcePermissions')
);
const ApiResourceSettings = lazyPanel(
  async () => import('@/pages/ApiResourceDetails/ApiResourceSettings')
);

export const apiResources: ConsoleRoute = {
  path: 'api-resources',
  preload: ApiResources.preload,
  children: [
    { index: true, element: <ApiResources /> },
    { path: 'create', element: <ApiResources /> },
    { path: ':id/guide/:guideId', element: <ApiResourceDetails /> },
    {
      path: ':id/*',
      element: <ApiResourceDetails />,
      children: [
        { index: true, element: <Navigate replace to={ApiResourceDetailsTabs.Permissions} /> },
        { path: ApiResourceDetailsTabs.Permissions, element: <ApiResourcePermissions /> },
        { path: ApiResourceDetailsTabs.General, element: <ApiResourceSettings /> },
      ],
    },
  ],
};

import { Navigate } from 'react-router-dom';
import { safeLazy } from 'react-safe-lazy';

import { createLazyComponent } from '@/components/LazyComponent';
import { TablePageSkeleton } from '@/components/PageSkeleton';
import { EnterpriseSsoDetailsTabs } from '@/consts/page-tabs';

import type { ConsoleRoute } from '../types';

const EnterpriseSso = createLazyComponent(
  <TablePageSkeleton
    title="enterprise_sso.title"
    subtitle="enterprise_sso.subtitle"
    columnSpans={[5, 4, 7]}
  />
)(async () => import('@/pages/EnterpriseSso'));
const EnterpriseSsoDetails = safeLazy(async () => import('@/pages/EnterpriseSsoDetails'));

export const enterpriseSso: ConsoleRoute = {
  path: 'enterprise-sso',
  preload: EnterpriseSso.preload,
  children: [
    { index: true, element: <EnterpriseSso /> },
    { path: 'create', element: <EnterpriseSso /> },
    {
      path: ':ssoConnectorId',
      children: [
        {
          index: true,
          element: <Navigate replace to={EnterpriseSsoDetailsTabs.Connection} />,
        },
        { path: ':tab', element: <EnterpriseSsoDetails /> },
      ],
    },
  ],
};

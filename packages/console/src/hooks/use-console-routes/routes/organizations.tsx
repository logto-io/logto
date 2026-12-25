import { condArray } from '@silverhand/essentials';
import { Navigate } from 'react-router-dom';
import { safeLazy } from 'react-safe-lazy';

import { createLazyComponent, lazyPanel } from '@/components/LazyComponent';
import { TablePageSkeleton } from '@/components/PageSkeleton';
import { OrganizationDetailsTabs } from '@/pages/OrganizationDetails/types';

import type { ConsoleRoute } from '../types';

const Organizations = createLazyComponent(
  <TablePageSkeleton
    hasFilter
    title="organizations.title"
    subtitle="organizations.subtitle"
    columnSpans={[1, 1, 1]}
  />
)(async () => import('@/pages/Organizations'));
const OrganizationDetails = safeLazy(async () => import('@/pages/OrganizationDetails'));
const MachineToMachine = lazyPanel(
  async () => import('@/pages/OrganizationDetails/MachineToMachine')
);
const Members = lazyPanel(async () => import('@/pages/OrganizationDetails/Members'));
const Settings = lazyPanel(async () => import('@/pages/OrganizationDetails/Settings'));
const Branding = lazyPanel(async () => import('@/pages/OrganizationDetails/Branding'));

export const organizations: ConsoleRoute = {
  path: 'organizations',
  preload: Organizations.preload,
  children: condArray(
    { index: true, element: <Organizations /> },
    { path: 'create', element: <Organizations /> },
    {
      path: ':id/*',
      element: <OrganizationDetails />,
      children: [
        { index: true, element: <Navigate replace to={OrganizationDetailsTabs.Settings} /> },
        { path: OrganizationDetailsTabs.Settings, element: <Settings /> },
        { path: OrganizationDetailsTabs.Members, element: <Members /> },
        {
          path: OrganizationDetailsTabs.MachineToMachine,
          element: <MachineToMachine />,
        },
        {
          path: OrganizationDetailsTabs.Branding,
          element: <Branding />,
        },
      ],
    }
  ),
};

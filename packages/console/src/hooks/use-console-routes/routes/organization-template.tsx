import { Navigate } from 'react-router-dom';
import { safeLazy } from 'react-safe-lazy';

import { createLazyComponent, lazyPanel } from '@/components/LazyComponent';
import { TablePageSkeleton } from '@/components/PageSkeleton';
import { OrganizationRoleDetailsTabs, OrganizationTemplateTabs } from '@/consts';

import type { ConsoleRoute } from '../types';

const OrganizationTemplate = createLazyComponent(
  <TablePageSkeleton
    hasTabs
    title="organization_template.title"
    subtitle="organization_template.subtitle"
    columnSpans={[4, 4, 12]}
  />
)(async () => import('@/pages/OrganizationTemplate'));
const OrganizationRoles = lazyPanel(
  async () => import('@/pages/OrganizationTemplate/OrganizationRoles')
);
const OrganizationPermissions = lazyPanel(
  async () => import('@/pages/OrganizationTemplate/OrganizationPermissions')
);
const OrganizationRoleDetails = safeLazy(async () => import('@/pages/OrganizationRoleDetails'));
const Permissions = lazyPanel(async () => import('@/pages/OrganizationRoleDetails/Permissions'));
const Settings = lazyPanel(async () => import('@/pages/OrganizationRoleDetails/Settings'));

const preloadOrganizationTemplate = () => {
  OrganizationTemplate.preload();
  OrganizationRoles.preload();
};

export const getOrganizationTemplateRoutes = (isOrganizationsDisabled: boolean): ConsoleRoute[] => [
  {
    path: 'organization-template',
    preload: isOrganizationsDisabled ? OrganizationTemplate.preload : preloadOrganizationTemplate,
    element: <OrganizationTemplate />,
    children: [
      {
        index: true,
        element: <Navigate replace to={OrganizationTemplateTabs.OrganizationRoles} />,
      },
      { path: OrganizationTemplateTabs.OrganizationRoles, element: <OrganizationRoles /> },
      {
        path: OrganizationTemplateTabs.OrganizationPermissions,
        element: <OrganizationPermissions />,
      },
    ],
  },
  {
    path: `organization-template/${OrganizationTemplateTabs.OrganizationRoles}/:id/*`,
    element: <OrganizationRoleDetails />,
    children: [
      {
        index: true,
        element: <Navigate replace to={OrganizationRoleDetailsTabs.Permissions} />,
      },
      { path: OrganizationRoleDetailsTabs.Permissions, element: <Permissions /> },
      { path: OrganizationRoleDetailsTabs.General, element: <Settings /> },
    ],
  },
];

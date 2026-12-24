import { Navigate } from 'react-router-dom';
import { safeLazy } from 'react-safe-lazy';

import { createLazyComponent, lazyPanel } from '@/components/LazyComponent';
import { TablePageSkeleton } from '@/components/PageSkeleton';
import { RoleDetailsTabs } from '@/consts/page-tabs';

import type { ConsoleRoute } from '../types';

const Roles = createLazyComponent(
  <TablePageSkeleton
    hasFilter
    title="roles.title"
    subtitle="roles.subtitle"
    columnSpans={[5, 4, 6, 5]}
  />
)(async () => import('@/pages/Roles'));
const RoleDetails = safeLazy(async () => import('@/pages/RoleDetails'));
const RolePermissions = lazyPanel(async () => import('@/pages/RoleDetails/RolePermissions'));
const RoleSettings = lazyPanel(async () => import('@/pages/RoleDetails/RoleSettings'));
const RoleUsers = lazyPanel(async () => import('@/pages/RoleDetails/RoleUsers'));
const RoleApplications = lazyPanel(async () => import('@/pages/RoleDetails/RoleApplications'));

export const roles: ConsoleRoute = {
  path: 'roles',
  preload: Roles.preload,
  children: [
    { index: true, element: <Roles /> },
    { path: 'create', element: <Roles /> },
    {
      path: ':id',
      element: <RoleDetails />,
      children: [
        { index: true, element: <Navigate replace to={RoleDetailsTabs.Permissions} /> },
        { path: RoleDetailsTabs.Permissions, element: <RolePermissions /> },
        { path: RoleDetailsTabs.Users, element: <RoleUsers /> },
        { path: RoleDetailsTabs.M2mApps, element: <RoleApplications /> },
        { path: RoleDetailsTabs.General, element: <RoleSettings /> },
      ],
    },
  ],
};

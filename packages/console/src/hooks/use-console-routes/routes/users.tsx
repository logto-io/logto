import { Navigate } from 'react-router-dom';
import { safeLazy } from 'react-safe-lazy';

import { createLazyComponent, lazyPanel } from '@/components/LazyComponent';
import { TablePageSkeleton } from '@/components/PageSkeleton';
import { UserDetailsTabs } from '@/consts/page-tabs';

import type { ConsoleRoute } from '../types';

const AuditLogDetails = safeLazy(async () => import('@/pages/AuditLogDetails'));
const UserDetails = safeLazy(async () => import('@/pages/UserDetails'));
const UserLogs = lazyPanel(async () => import('@/pages/UserDetails/UserLogs'));
const UserOrganizations = lazyPanel(async () => import('@/pages/UserDetails/UserOrganizations'));
const UserRoles = lazyPanel(async () => import('@/pages/UserDetails/UserRoles'));
const UserSettings = lazyPanel(async () => import('@/pages/UserDetails/UserSettings'));
const Users = createLazyComponent(
  <TablePageSkeleton
    hasFilter
    title="users.title"
    subtitle="users.subtitle"
    columnSpans={[6, 5, 5]}
  />
)(async () => import('@/pages/Users'));
const SocialIdentityDetails = safeLazy(
  async () => import('@/pages/UserIdentityDetails/SocialIdentityDetails')
);
const SsoIdentityDetails = safeLazy(
  async () => import('@/pages/UserIdentityDetails/SsoIdentityDetails')
);
const UserSessionDetails = safeLazy(async () => import('@/pages/UserSessionDetails'));

export const users: ConsoleRoute = {
  path: 'users',
  preload: Users.preload,
  children: [
    { index: true, element: <Users /> },
    { path: 'create', element: <Users /> },
    {
      path: ':id',
      element: <UserDetails />,
      children: [
        { index: true, element: <Navigate replace to={UserDetailsTabs.Settings} /> },
        { path: UserDetailsTabs.Settings, element: <UserSettings /> },
        { path: UserDetailsTabs.Roles, element: <UserRoles /> },
        { path: UserDetailsTabs.Logs, element: <UserLogs /> },
        { path: UserDetailsTabs.Organizations, element: <UserOrganizations /> },
      ],
    },
    { path: `:userId/${UserDetailsTabs.Logs}/:logId`, element: <AuditLogDetails /> },
    { path: ':userId/social-identities/:target', element: <SocialIdentityDetails /> },
    { path: ':userId/sso-identities/:connectorId', element: <SsoIdentityDetails /> },
    { path: ':userId/sessions/:sessionId', element: <UserSessionDetails /> },
  ],
};

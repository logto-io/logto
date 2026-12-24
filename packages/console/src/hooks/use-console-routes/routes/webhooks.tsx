import { Navigate, type RouteObject } from 'react-router-dom';
import { safeLazy } from 'react-safe-lazy';

import { createLazyComponent, lazyPanel } from '@/components/LazyComponent';
import { TablePageSkeleton } from '@/components/PageSkeleton';
import { WebhookDetailsTabs } from '@/consts';

const WebhookDetails = safeLazy(async () => import('@/pages/WebhookDetails'));
const AuditLogDetails = safeLazy(async () => import('@/pages/AuditLogDetails'));
const WebhookSettings = lazyPanel(async () => import('@/pages/WebhookDetails/WebhookSettings'));
const WebhookLogs = lazyPanel(async () => import('@/pages/WebhookDetails/WebhookLogs'));
const Webhooks = createLazyComponent(
  <TablePageSkeleton
    title="webhooks.title"
    subtitle="webhooks.subtitle"
    columnSpans={[4, 6, 3, 3]}
  />
)(async () => import('@/pages/Webhooks'));

export const webhooks: RouteObject = {
  path: 'webhooks',
  children: [
    { index: true, element: <Webhooks /> },
    { path: 'create', element: <Webhooks /> },
    {
      path: ':id',
      element: <WebhookDetails />,
      children: [
        { index: true, element: <Navigate replace to={WebhookDetailsTabs.Settings} /> },
        { path: WebhookDetailsTabs.Settings, element: <WebhookSettings /> },
        { path: WebhookDetailsTabs.RecentRequests, element: <WebhookLogs /> },
      ],
    },
    {
      path: `:hookId/${WebhookDetailsTabs.RecentRequests}/:logId`,
      element: <AuditLogDetails />,
    },
  ],
};

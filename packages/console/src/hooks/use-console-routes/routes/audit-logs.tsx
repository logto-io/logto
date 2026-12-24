import { type RouteObject } from 'react-router-dom';
import { safeLazy } from 'react-safe-lazy';

import { createLazyComponent } from '@/components/LazyComponent';
import { TablePageSkeleton } from '@/components/PageSkeleton';

const AuditLogs = createLazyComponent(
  <TablePageSkeleton
    hasFilter
    title="logs.title"
    subtitle="logs.subtitle"
    columnSpans={[5, 4, 4, 3]}
  />
)(async () => import('@/pages/AuditLogs'));
const AuditLogDetails = safeLazy(async () => import('@/pages/AuditLogDetails'));

export const auditLogs: RouteObject = {
  path: 'audit-logs',
  children: [
    { index: true, element: <AuditLogs /> },
    { path: ':logId', element: <AuditLogDetails /> },
  ],
};

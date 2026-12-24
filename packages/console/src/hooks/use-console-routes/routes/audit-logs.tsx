import { safeLazy } from 'react-safe-lazy';

import { createLazyComponent } from '@/components/LazyComponent';
import { TablePageSkeleton } from '@/components/PageSkeleton';

import type { ConsoleRoute } from '../types';

const AuditLogs = createLazyComponent(
  <TablePageSkeleton
    hasFilter
    title="logs.title"
    subtitle="logs.subtitle"
    columnSpans={[5, 4, 4, 3]}
  />
)(async () => import('@/pages/AuditLogs'));
const AuditLogDetails = safeLazy(async () => import('@/pages/AuditLogDetails'));

export const auditLogs: ConsoleRoute = {
  path: 'audit-logs',
  preload: AuditLogs.preload,
  children: [
    { index: true, element: <AuditLogs /> },
    { path: ':logId', element: <AuditLogDetails /> },
  ],
};

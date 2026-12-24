import { condArray, joinPath } from '@silverhand/essentials';
import { useMemo } from 'react';
import { Navigate, useParams, type RouteObject } from 'react-router-dom';

import { createLazyComponent } from '@/components/LazyComponent';
import PageSkeleton from '@/components/PageSkeleton';
import Card from '@/ds-components/Card';
import FormFieldSkeleton from '@/ds-components/FormField/Skeleton';
import useIsActionsEnabled from '@/hooks/use-is-actions-enabled';
import DashboardSkeleton from '@/pages/Dashboard/components/Skeleton';
import NotFound from '@/pages/NotFound';

import { actions } from './routes/actions';
import { apiResources } from './routes/api-resources';
import { applications } from './routes/applications';
import { auditLogs } from './routes/audit-logs';
import { connectors } from './routes/connectors';
import { customizeJwt } from './routes/customize-jwt';
import { enterpriseSso } from './routes/enterprise-sso';
import { mfa } from './routes/mfa';
import { organizationTemplate } from './routes/organization-template';
import { organizations } from './routes/organizations';
import { roles } from './routes/roles';
import { security } from './routes/security';
import { signInExperience } from './routes/sign-in-experience';
import { useTenantSettings } from './routes/tenant-settings';
import { users } from './routes/users';
import { webhooks } from './routes/webhooks';

const Dashboard = createLazyComponent(
  <PageSkeleton title="dashboard.title" subtitle="dashboard.description">
    <DashboardSkeleton />
  </PageSkeleton>
)(async () => import('@/pages/Dashboard'));
const GetStarted = createLazyComponent(
  <PageSkeleton title="get_started.title" subtitle="get_started.subtitle">
    <Card>
      <FormFieldSkeleton formFieldCount={3} />
    </Card>
    <Card>
      <FormFieldSkeleton formFieldCount={2} />
    </Card>
  </PageSkeleton>
)(async () => import('@/pages/GetStarted'));

export const useConsoleRoutes = () => {
  const tenantSettings = useTenantSettings();
  const isActionsEnabled = useIsActionsEnabled();
  const { tenantId } = useParams();

  const routeObjects: RouteObject[] = useMemo(
    () =>
      condArray<RouteObject | RouteObject[]>(
        { path: '*', element: <NotFound /> },
        { path: 'get-started', element: <GetStarted /> },
        { path: 'dashboard', element: <Dashboard /> },
        applications,
        apiResources,
        signInExperience,
        mfa,
        connectors,
        enterpriseSso,
        security,
        webhooks,
        ...(isActionsEnabled ? [actions] : []),
        users,
        auditLogs,
        roles,
        organizationTemplate,
        organizations,
        {
          path: 'signing-keys',
          // Deprecated page, redirect to oidc-configs in the tenant settings page.
          element: (
            <Navigate
              replace
              to={tenantId ? joinPath(tenantId, 'tenant-settings/oidc-configs') : '/'}
            />
          ),
        },
        tenantSettings,
        customizeJwt
      ),
    [isActionsEnabled, tenantId, tenantSettings]
  );

  return routeObjects;
};

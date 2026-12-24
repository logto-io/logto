import { condArray } from '@silverhand/essentials';
import { useContext, useMemo } from 'react';
import { Navigate } from 'react-router-dom';

import { lazyPanel, PanelSkeleton } from '@/components/LazyComponent';
import { TenantSettingsTabs } from '@/consts';
import { isCloud, isDevFeaturesEnabled } from '@/consts/env';
import { SubscriptionDataContext } from '@/contexts/SubscriptionDataProvider';
import { TenantsContext } from '@/contexts/TenantsProvider';
import useCurrentTenantScopes from '@/hooks/use-current-tenant-scopes';
import NotFound from '@/pages/NotFound';
import OssTenantSettings from '@/pages/OssTenantSettings';
import TenantSettings from '@/pages/TenantSettings';

import type { ConsoleRoute } from '../types';

const OssTenantLicense = lazyPanel(async () => import('@/pages/OssTenantSettings/License'));
const OssTenantBasicSettings = lazyPanel(async () => import('@/pages/OssTenantSettings/Settings'));
const TenantBasicSettings = lazyPanel(
  async () => import('@/pages/TenantSettings/TenantBasicSettings')
);
const TenantDomainSettings = lazyPanel(
  async () => import('@/pages/TenantSettings/TenantDomainSettings')
);
const TenantMembers = lazyPanel(async () => import('@/pages/TenantSettings/TenantMembers'));
const Invitations = lazyPanel(
  async () => import('@/pages/TenantSettings/TenantMembers/Invitations')
);
const Members = lazyPanel(async () => import('@/pages/TenantSettings/TenantMembers/Members'));
const BillingHistory = lazyPanel(async () => import('@/pages/TenantSettings/BillingHistory'));
const Subscription = lazyPanel(async () => import('@/pages/TenantSettings/Subscription'));
const Messaging = lazyPanel(async () => import('@/pages/TenantSettings/Messaging'));
const OidcConfigs = lazyPanel(async () => import('@/components/OidcConfigs'));

const preloadTenantMembers = () => {
  TenantMembers.preload();
  Members.preload();
};

const useCloudTenantSettings = () => {
  const { isDevTenant } = useContext(TenantsContext);
  const {
    currentSubscription: { quotaScope },
  } = useContext(SubscriptionDataContext);
  const {
    scopes,
    isLoading,
    access: { canInviteMember, canManageTenant },
  } = useCurrentTenantScopes();

  const preload = scopes && (canManageTenant ? TenantBasicSettings.preload : preloadTenantMembers);

  const tenantSettings: ConsoleRoute = useMemo(
    () => ({
      path: 'tenant-settings',
      element: <TenantSettings />,
      preload,
      children: condArray(
        {
          index: true,
          element: isLoading ? (
            <PanelSkeleton />
          ) : (
            <Navigate
              replace
              to={canManageTenant ? TenantSettingsTabs.Settings : TenantSettingsTabs.Members}
            />
          ),
        },
        { path: TenantSettingsTabs.Settings, element: <TenantBasicSettings /> },
        {
          path: `${TenantSettingsTabs.Members}/*`,
          element: <TenantMembers />,
          children: [
            { path: '*', element: <NotFound /> },
            { index: true, element: <Members /> },
            ...condArray(canInviteMember && [{ path: 'invitations', element: <Invitations /> }]),
          ],
        },
        { path: TenantSettingsTabs.Domains, element: <TenantDomainSettings /> },
        { path: TenantSettingsTabs.OidcConfigs, element: <OidcConfigs /> },
        // Built-in SMS and prepaid messaging billing; write controls check ManageTenant.
        isDevFeaturesEnabled && { path: TenantSettingsTabs.Messaging, element: <Messaging /> },
        !isDevTenant &&
          canManageTenant && [
            { path: TenantSettingsTabs.Subscription, element: <Subscription /> },
            ...condArray(
              // Hide the billing history page if the tenant is associated with a shared enterprise subscription
              quotaScope !== 'shared' && [
                { path: TenantSettingsTabs.BillingHistory, element: <BillingHistory /> },
              ]
            ),
          ]
      ),
    }),
    [canInviteMember, canManageTenant, isDevTenant, isLoading, preload, quotaScope]
  );

  return tenantSettings;
};

const useOssTenantSettings = (): ConsoleRoute => {
  const {
    access: { canRemoveMember },
  } = useCurrentTenantScopes();

  return useMemo(() => {
    return {
      path: 'tenant-settings',
      element: <OssTenantSettings />,
      preload: OidcConfigs.preload,
      children: [
        {
          index: true,
          element: <Navigate replace to={TenantSettingsTabs.OidcConfigs} />,
        },
        // The route does not follow the async entitlement and requirement state,
        // which only decide the tab link, so the page never turns into NotFound while in use.
        {
          path: TenantSettingsTabs.Settings,
          element: <OssTenantBasicSettings />,
        },
        {
          path: TenantSettingsTabs.OidcConfigs,
          element: <OidcConfigs />,
        },
        {
          path: `${TenantSettingsTabs.Members}/*`,
          element: <TenantMembers />,
          // Existing invitations remain manageable after the collaboration entitlement lapses.
          children: [
            { path: '*', element: <NotFound /> },
            { index: true, element: <Members /> },
            ...condArray(canRemoveMember && [{ path: 'invitations', element: <Invitations /> }]),
          ],
        },
        {
          path: TenantSettingsTabs.License,
          element: <OssTenantLicense />,
        },
      ],
    };
  }, [canRemoveMember]);
};

export const useTenantSettings = isCloud ? useCloudTenantSettings : useOssTenantSettings;

import { Fragment, Suspense, useContext, useLayoutEffect } from 'react';
import { useMatch, useOutletContext, useRoutes } from 'react-router-dom';
import { safeLazy } from 'react-safe-lazy';

import BuildIntegrityBanner from '@/components/BuildIntegrityBanner';
import DelayedSuspenseFallback from '@/components/DelayedSuspenseFallback';
import HostedEmailCapBanner from '@/components/HostedEmailCapBanner';
import LicenseUsageBanner from '@/components/LicenseUsageBanner';
import OssLicenseBanner from '@/components/OssLicenseBanner';
import OssTenantMfaBanner from '@/components/OssTenantMfaBanner';
import ReadOnlyAccessNotification from '@/components/ReadOnlyAccessNotification';
import { isDevFeaturesEnabled } from '@/consts/env';
import { TenantsContext } from '@/contexts/TenantsProvider';
import OverlayScrollbar from '@/ds-components/OverlayScrollbar';
import Tag from '@/ds-components/Tag';
import { useConsoleRoutes } from '@/hooks/use-console-routes';
import { usePlausiblePageview } from '@/hooks/use-plausible-pageview';

import type { AppContentOutletContext } from '../AppContent/types';

import { SidebarSkeleton } from './Sidebar';
import useTenantScopeListener from './hooks';
import styles from './index.module.scss';

const Sidebar = safeLazy(async () => import('./Sidebar'));

function ConsoleContent() {
  const { scrollableContent } = useOutletContext<AppContentOutletContext>();
  const { currentTenantId } = useContext(TenantsContext);
  const destination = useMatch('/:tenantId/:destination/*')?.params.destination;
  const routeObjects = useConsoleRoutes();
  const routes = useRoutes(routeObjects);

  // The scrollbar persists across pages. Keep the position for tabs and filters within a page.
  useLayoutEffect(() => {
    scrollableContent.current?.scrollIntoView({ block: 'start', inline: 'nearest' });
  }, [destination, scrollableContent]);

  usePlausiblePageview(routeObjects, ':tenantId');
  // Use this hook here to make sure console listens to user tenant scope changes.
  useTenantScopeListener();

  return (
    <div className={styles.content}>
      <Suspense fallback={<SidebarSkeleton />}>
        <Sidebar routes={routeObjects} />
      </Suspense>
      <OverlayScrollbar className={styles.overlayScrollbarWrapper}>
        <div ref={scrollableContent} className={styles.main}>
          {/* Key by tenant so the banners' per-session dismissal state resets on tenant switch. */}
          <Fragment key={currentTenantId}>
            <HostedEmailCapBanner />
            <ReadOnlyAccessNotification />
          </Fragment>
          <OssTenantMfaBanner />
          <OssLicenseBanner />
          <LicenseUsageBanner />
          <BuildIntegrityBanner />
          <Suspense fallback={<DelayedSuspenseFallback />}>{routes}</Suspense>
        </div>
      </OverlayScrollbar>
      {isDevFeaturesEnabled && (
        <Tag type="state" status="success" variant="plain" className={styles.devStatus}>
          Dev features enabled
        </Tag>
      )}
    </div>
  );
}

export default ConsoleContent;

import { BuildIntegrityStatus } from '@logto/schemas';
import { useContext, useState } from 'react';

import { TenantSettingsTabs, storageKeys } from '@/consts';
import { isCloud, isDevFeaturesEnabled } from '@/consts/env';
import { selfHostedTermsLink } from '@/consts/external-links';
import { SubscriptionDataContext } from '@/contexts/SubscriptionDataProvider';
import DynamicT from '@/ds-components/DynamicT';
import InlineNotification from '@/ds-components/InlineNotification';
import useTenantPathname from '@/hooks/use-tenant-pathname';

import {
  buildIntegrityBannerDismissDuration,
  buildIntegrityDescriptionPhraseKeys,
  parseBuildIntegrityBannerDismissedUntil,
  shouldShowBuildIntegrityBanner,
} from './build-integrity-banner';
import styles from './index.module.scss';

const licensePage = `/tenant-settings/${TenantSettingsTabs.License}`;

/**
 * Show a dismissible reminder in Console when a licensed self-hosted deployment is not running an
 * official Logto release build. Never blocks or degrades licensed entitlements.
 */
function BuildIntegrityBanner() {
  const { license } = useContext(SubscriptionDataContext);
  const { match } = useTenantPathname();
  const [dismissedUntil, setDismissedUntil] = useState(() =>
    parseBuildIntegrityBannerDismissedUntil(
      localStorage.getItem(storageKeys.buildIntegrityBannerDismissedUntil)
    )
  );

  // Self-hosted build integrity notice
  if (
    !shouldShowBuildIntegrityBanner({
      isCloud,
      isDevFeaturesEnabled,
      hasLicense: Boolean(license),
      buildIntegrity: license?.buildIntegrity,
      isOnLicensePage: match(licensePage),
      dismissedUntil,
      now: Date.now(),
    })
  ) {
    return null;
  }

  const integrity = license?.buildIntegrity;
  if (
    integrity !== BuildIntegrityStatus.Unofficial &&
    integrity !== BuildIntegrityStatus.Modified
  ) {
    return null;
  }

  const onDismiss = () => {
    const nextDismissedUntil = Date.now() + buildIntegrityBannerDismissDuration;

    localStorage.setItem(
      storageKeys.buildIntegrityBannerDismissedUntil,
      String(nextDismissedUntil)
    );
    setDismissedUntil(nextDismissedUntil);
  };

  return (
    <div className={styles.container}>
      <InlineNotification
        severity="alert"
        action="tenants.license.build_integrity_terms_action"
        href={selfHostedTermsLink}
        hrefTargetBlank="noopener"
        onDismiss={onDismiss}
      >
        <DynamicT forKey={buildIntegrityDescriptionPhraseKeys[integrity]} />
      </InlineNotification>
    </div>
  );
}

export default BuildIntegrityBanner;

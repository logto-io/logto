import { useContext } from 'react';
import { Trans, useTranslation } from 'react-i18next';

import { isCloud, isTenantLinkingEnabled } from '@/consts/env';
import { logtoCloudDevTenantDataRetention } from '@/consts/external-links';
import { TenantsContext } from '@/contexts/TenantsProvider';
import InlineNotification from '@/ds-components/InlineNotification';
import TextLink from '@/ds-components/TextLink';
import useAvailableRegions from '@/hooks/use-available-regions';
import useDocumentationUrl from '@/hooks/use-documentation-url';

import styles from './index.module.scss';

function DevTenantDataRetentionNoticeContent() {
  const { currentTenant } = useContext(TenantsContext);
  const { getRegionByName } = useAvailableRegions();
  const { t } = useTranslation(undefined, { keyPrefix: 'admin_console' });
  const { getDocumentationUrl } = useDocumentationUrl();

  if (!currentTenant || getRegionByName(currentTenant.regionName)?.isPrivate !== false) {
    return null;
  }

  const notice = currentTenant.linkedTenant
    ? 'users.retention.linked_notice'
    : 'users.retention.unlinked_notice';

  return (
    <InlineNotification className={styles.notice}>
      <Trans
        components={{
          a: (
            <TextLink
              href={getDocumentationUrl(logtoCloudDevTenantDataRetention)}
              targetBlank="noopener"
            />
          ),
        }}
      >
        {t(isTenantLinkingEnabled ? notice : 'users.dev_tenant_data_retention_notice', {
          field: t('tenants.linked_tenant.development'),
        })}
      </Trans>
    </InlineNotification>
  );
}

function DevTenantDataRetentionNotice() {
  const { isDevTenant } = useContext(TenantsContext);

  if (!isCloud || !isDevTenant) {
    return null;
  }

  return <DevTenantDataRetentionNoticeContent />;
}

export default DevTenantDataRetentionNotice;

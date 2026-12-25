import { ReservedPlanId } from '@logto/schemas';
import { diff } from 'deep-object-diff';
import { useContext, useMemo } from 'react';
import { Trans, useTranslation } from 'react-i18next';

import { type LogtoSkuResponse } from '@/cloud/types/router';
import SkuName from '@/components/SkuName';
import { isTenantLinkingEnabled } from '@/consts/env';
import { comingSoonSkuQuotaKeys, hiddenQuotaDiffUsageKeys } from '@/consts/plan-quotas';
import { TenantsContext } from '@/contexts/TenantsProvider';
import InlineNotification from '@/ds-components/InlineNotification';
import { type LogtoSkuQuota, type LogtoSkuQuotaEntries } from '@/types/skus';
import { formatMicroUsd } from '@/utils/messaging';

import PlanQuotaDiffCard from './PlanQuotaDiffCard';
import styles from './index.module.scss';

type Props = {
  readonly currentSku: LogtoSkuResponse;
  readonly targetSku: LogtoSkuResponse;
  readonly balanceMicroUsd?: number;
};

/**
 * Exclude the quota items that are hidden in the downgrade plan notification modal.
 * - Coming soon features
 * - Add-on/legacy features whose quotas vary based on the current plan
 */
const excludeHiddenUsages = (quotaDiff: Partial<LogtoSkuQuota>): Partial<LogtoSkuQuota> => {
  // eslint-disable-next-line no-restricted-syntax
  const entries = Object.entries(quotaDiff) as LogtoSkuQuotaEntries;
  return Object.fromEntries(
    entries.filter(
      ([key]) => !comingSoonSkuQuotaKeys.includes(key) && !hiddenQuotaDiffUsageKeys.includes(key)
    )
  );
};

function DowngradeConfirmModalContent({ currentSku, targetSku, balanceMicroUsd }: Props) {
  const { t } = useTranslation(undefined, { keyPrefix: 'admin_console' });
  const { currentTenant } = useContext(TenantsContext);

  const currentSkuQuotaDiff = useMemo(
    () => excludeHiddenUsages(diff(targetSku.quota, currentSku.quota)),
    [targetSku.quota, currentSku.quota]
  );

  const targetSkuQuotaDiff = useMemo(
    () => excludeHiddenUsages(diff(currentSku.quota, targetSku.quota)),
    [targetSku.quota, currentSku.quota]
  );

  return (
    <div className={styles.container}>
      <div className={styles.description}>
        <Trans
          components={{
            targetName: <SkuName skuId={targetSku.id} />,
            currentName: <SkuName skuId={currentSku.id} />,
          }}
        >
          {t('subscription.downgrade_modal.description')}
        </Trans>
      </div>
      {isTenantLinkingEnabled &&
        targetSku.id === ReservedPlanId.Free &&
        currentTenant?.linkedTenant && (
          <InlineNotification severity="alert">
            {t('tenants.linked_tenant.cancel')}{' '}
            {t('tenants.linked_tenant.unlink_warning', {
              tenant: currentTenant.linkedTenant.name ?? currentTenant.linkedTenant.id,
            })}
          </InlineNotification>
        )}
      {balanceMicroUsd !== undefined && balanceMicroUsd > 0 && (
        <InlineNotification>
          {t('subscription.downgrade_modal.messaging_credits', {
            balance: formatMicroUsd(balanceMicroUsd),
          })}
        </InlineNotification>
      )}
      <div className={styles.content}>
        <PlanQuotaDiffCard skuId={currentSku.id} skuQuotaDiff={currentSkuQuotaDiff} />
        <PlanQuotaDiffCard
          isDowngradeTargetPlan
          skuId={targetSku.id}
          skuQuotaDiff={targetSkuQuotaDiff}
        />
      </div>
    </div>
  );
}

export default DowngradeConfirmModalContent;

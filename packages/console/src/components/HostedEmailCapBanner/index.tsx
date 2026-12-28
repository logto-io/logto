import { useState } from 'react';
import { Trans, useTranslation } from 'react-i18next';

import { useMessagingWallet } from '@/cloud/hooks/use-messaging';
import { ConnectorsTabs } from '@/consts/page-tabs';
import { tenantSettingsPage } from '@/consts/pages';
import InlineNotification from '@/ds-components/InlineNotification';
import TextLink from '@/ds-components/TextLink';
import useCurrentTenantScopes from '@/hooks/use-current-tenant-scopes';
import useHostedEmailUsage from '@/pages/ConnectorDetails/EmailUsage/use-hosted-email-usage';

import styles from './index.module.scss';

/** Surface the banner once either window reaches this fraction of its cap. */
const bannerThreshold = 0.8;

const connectorsPasswordlessPage = `/connectors/${ConnectorsTabs.Passwordless}`;

function HostedEmailCapBanner() {
  const { t } = useTranslation(undefined, { keyPrefix: 'admin_console' });
  const { data, isHardCap, hasAllowance } = useHostedEmailUsage();
  const {
    access: { canManageTenant },
  } = useCurrentTenantScopes();
  const [dismissedSituation, setDismissedSituation] = useState<string>();
  const rate = data?.overageRateMicroUsd ?? 0;
  const checkWallet =
    hasAllowance &&
    canManageTenant &&
    data?.mode === 'billing' &&
    rate > 0 &&
    data.periodLimit !== null &&
    data.periodUsage >= data.periodLimit * bannerThreshold;
  const { data: wallet, error } = useMessagingWallet(checkWallet);

  if (!data) {
    return null;
  }

  const { dailyUsage, dailyLimit, periodUsage, periodLimit } = data;
  const situation = (() => {
    if (isHardCap) {
      const ratio = Math.max(
        dailyLimit !== null && dailyLimit > 0 ? dailyUsage / dailyLimit : 0,
        periodLimit !== null && periodLimit > 0 ? periodUsage / periodLimit : 0
      );
      return ratio >= 1 ? 'reached' : ratio >= bannerThreshold ? 'approaching' : undefined;
    }
    if (!checkWallet || !wallet || error !== undefined || periodLimit === null) {
      return;
    }
    const { emailDailySpendLimitMicroUsd: limit, emailDailySpendMicroUsd: spent } = wallet;
    const hasInsufficientBalance = wallet.paidBalanceMicroUsd < rate;
    const isSpendLimited = limit !== null && limit - spent < rate;
    if (hasInsufficientBalance && isSpendLimited) {
      return periodUsage >= periodLimit ? 'blocked_by_both' : 'approaching_both';
    }
    if (hasInsufficientBalance) {
      return periodUsage >= periodLimit ? 'insufficient_balance' : 'low_balance';
    }
    if (periodUsage >= periodLimit && isSpendLimited) {
      return 'spend_limit';
    }
  })();

  if (!situation || situation === dismissedSituation) {
    return null;
  }

  return (
    <div className={styles.container}>
      <InlineNotification
        // A cap notice is a warning, not an error — use the alert (amber) severity for both states.
        severity="alert"
        action="general.got_it"
        onClick={() => {
          setDismissedSituation(situation);
        }}
      >
        <Trans
          components={{
            provider: <TextLink to={connectorsPasswordlessPage} />,
            upgrade: <TextLink to={tenantSettingsPage} />,
            wallet: (
              <TextLink
                to={
                  situation === 'low_balance' || situation === 'insufficient_balance'
                    ? '/tenant-settings/subscription?action=top-up#messaging-credits'
                    : '/tenant-settings/subscription#messaging-credits'
                }
              />
            ),
          }}
        >
          {t(`connector_details.logto_email.hosted_email_usage.banner.${situation}`)}
        </Trans>
      </InlineNotification>
    </div>
  );
}

export default HostedEmailCapBanner;

import { Theme } from '@logto/schemas';
import { conditional } from '@silverhand/essentials';
import { Trans, useTranslation } from 'react-i18next';

import EmailSentIconDark from '@/assets/icons/email-sent-dark.svg?react';
import EmailSentIconLight from '@/assets/icons/email-sent.svg?react';
import Tip from '@/assets/icons/tip.svg?react';
import { useMessagingWallet } from '@/cloud/hooks/use-messaging';
import { type HostedEmailUsage } from '@/cloud/types/router';
import { builtInEmailService } from '@/consts/external-links';
import DynamicT from '@/ds-components/DynamicT';
import IconButton from '@/ds-components/IconButton';
import TextLink from '@/ds-components/TextLink';
import { ToggleTip } from '@/ds-components/Tip';
import useDocumentationUrl from '@/hooks/use-documentation-url';
import useTheme from '@/hooks/use-theme';
import { formatMicroUsd } from '@/utils/messaging';

import styles from './index.module.scss';
import useHostedEmailUsage from './use-hosted-email-usage';

type UsageWindowProps = {
  readonly windowKey: 'daily' | 'monthly';
  readonly usage: number;
  readonly limit?: number;
  readonly isHardCap?: boolean;
};

function UsageWindow({ windowKey, usage, limit, isHardCap }: UsageWindowProps) {
  const { t } = useTranslation(undefined, { keyPrefix: 'admin_console' });
  const isOverLimit = isHardCap && limit !== undefined && usage >= limit;

  return (
    <span>
      <Trans
        components={{ value: <span className={conditional(isOverLimit && styles.overLimit)} /> }}
      >
        {limit === undefined
          ? t(`connector_details.logto_email.hosted_email_usage.${windowKey}_unlimited`, { usage })
          : t(`connector_details.logto_email.hosted_email_usage.${windowKey}`, { usage, limit })}
      </Trans>
    </span>
  );
}

export function EmailAllowance({ data }: { readonly data: HostedEmailUsage }) {
  const { t, i18n } = useTranslation(undefined, {
    keyPrefix: 'admin_console.connector_details.logto_email.hosted_email_usage',
  });
  const { periodUsage, periodLimit, billingStartsAt, overageCostMicroUsd, overageRateMicroUsd } =
    data;
  return (
    <div>
      <UsageWindow windowKey="monthly" usage={periodUsage} limit={periodLimit ?? undefined} />
      <div className={styles.details}>
        {data.mode === 'count-only' ? (
          billingStartsAt ? (
            t('billing_starts', {
              date: new Date(billingStartsAt).toLocaleDateString(i18n.language, {
                timeZone: 'UTC',
              }),
            })
          ) : (
            t('count_only')
          )
        ) : (
          <>
            {overageRateMicroUsd !== undefined && (
              <span>{t('rate', { rate: formatMicroUsd(overageRateMicroUsd * 1000) })}</span>
            )}
            {overageCostMicroUsd !== undefined && (
              <span>{t('overage', { cost: formatMicroUsd(overageCostMicroUsd) })}</span>
            )}
          </>
        )}
      </div>
    </div>
  );
}

type Props = {
  /** Lifetime count, the fallback display when windowed usage is unavailable (self-hosted/OSS). */
  readonly usage?: number;
  readonly isCompact?: boolean;
};

function EmailUsage({ usage, isCompact }: Props) {
  const theme = useTheme();
  const { t } = useTranslation(undefined, { keyPrefix: 'admin_console' });
  const { getDocumentationUrl } = useDocumentationUrl();
  const {
    isEnabled: isHostedEmailUsageEnabled,
    data: windowedUsage,
    isHardCap,
    hasAllowance,
  } = useHostedEmailUsage();
  const { data: wallet } = useMessagingWallet(hasAllowance && windowedUsage?.mode === 'billing');

  const icon = theme === Theme.Light ? <EmailSentIconLight /> : <EmailSentIconDark />;
  const tipPhraseKey = isHostedEmailUsageEnabled
    ? 'connector_details.logto_email.hosted_email_usage.tip'
    : 'connector_details.logto_email.total_email_sent_tip';
  const tipContent = (closeTipHandler: () => void) => (
    <Trans
      components={{
        a: (
          <TextLink
            href={getDocumentationUrl(builtInEmailService)}
            targetBlank="noopener"
            onClick={closeTipHandler}
          />
        ),
      }}
    >
      {t(tipPhraseKey)}
    </Trans>
  );

  if (isHostedEmailUsageEnabled) {
    // Intentionally render nothing (not the lifetime count) while windowed usage loads or fails.
    if (!windowedUsage) {
      return null;
    }

    const { dailyUsage, dailyLimit, periodUsage, periodLimit } = windowedUsage;

    if (hasAllowance) {
      return (
        <div className={styles.container}>
          {icon}
          <div className={styles.allowance}>
            <EmailAllowance data={windowedUsage} />
            {windowedUsage.mode === 'billing' && (
              <TextLink to="/tenant-settings/messaging">
                {wallet
                  ? `${t('tenants.messaging.balance')}: ${formatMicroUsd(wallet.paidBalanceMicroUsd)}`
                  : t('tenants.messaging.title')}
              </TextLink>
            )}
          </div>
        </div>
      );
    }

    return (
      <div className={styles.container}>
        {icon}
        <UsageWindow
          windowKey="daily"
          usage={dailyUsage}
          limit={dailyLimit ?? undefined}
          isHardCap={isHardCap}
        />
        <span className={styles.separator}>·</span>
        <UsageWindow
          windowKey="monthly"
          usage={periodUsage}
          limit={periodLimit ?? undefined}
          isHardCap={isHardCap}
        />
        <ToggleTip content={tipContent}>
          <IconButton size="small">
            <Tip />
          </IconButton>
        </ToggleTip>
      </div>
    );
  }

  if (usage === undefined) {
    return null;
  }

  return (
    <div className={styles.container}>
      {icon}
      {isCompact ? (
        usage
      ) : (
        <DynamicT
          forKey="connector_details.logto_email.total_email_sent"
          interpolation={{ value: usage }}
        />
      )}
      <ToggleTip content={tipContent}>
        <IconButton size="small">
          <Tip />
        </IconButton>
      </ToggleTip>
    </div>
  );
}

export default EmailUsage;

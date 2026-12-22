import { ReservedPlanId } from '@logto/schemas';
import { trySafe } from '@silverhand/essentials';
import { useContext, useState } from 'react';
import { toast } from 'react-hot-toast';
import { Trans, useTranslation } from 'react-i18next';

import { toastResponseError } from '@/cloud/hooks/use-cloud-api';
import { useMessagingWallet } from '@/cloud/hooks/use-messaging';
import { type LogtoSkuResponse } from '@/cloud/types/router';
import SkuName from '@/components/SkuName';
import { contactEmailLink, storageKeys } from '@/consts';
import { subscriptionPage } from '@/consts/pages';
import { featuredPlanIds } from '@/consts/subscriptions';
import { SubscriptionDataContext } from '@/contexts/SubscriptionDataProvider';
import { TenantsContext } from '@/contexts/TenantsProvider';
import Button, { LinkButton } from '@/ds-components/Button';
import DynamicT from '@/ds-components/DynamicT';
import { useConfirmModal } from '@/hooks/use-confirm-modal';
import useSubscribe from '@/hooks/use-subscribe';
import { NotEligibleSwitchSkuModalContent } from '@/pages/TenantSettings/components/NotEligibleSwitchPlanModalContent';
import {
  isDowngradePlan,
  isEquivalentPlan,
  parseExceededSkuQuotaLimitError,
} from '@/utils/subscription';

import CancelFeedbackModal from '../CancelFeedbackModal';
import DowngradeConfirmModalContent from '../DowngradeConfirmModalContent';

import styles from './index.module.scss';

const getCancelFeedbackStorageKey = (tenantId: string) =>
  `${storageKeys.subscriptionCancelFeedbackSubmitted}:${tenantId}`;

type SkuButtonProps = {
  readonly targetSku: LogtoSkuResponse;
  readonly currentSkuId: string;
  readonly isCurrentEnterprisePlan: boolean;
  readonly loadingSkuId?: string;
  readonly onClick: (targetSku: LogtoSkuResponse, isDowngrade: boolean) => Promise<void>;
};

function SkuButton({
  targetSku,
  currentSkuId,
  isCurrentEnterprisePlan,
  loadingSkuId,
  onClick,
}: SkuButtonProps) {
  const { id: targetSkuId } = targetSku;
  const isCurrentSku = currentSkuId === targetSkuId;
  const isDowngrade = isDowngradePlan(currentSkuId, targetSkuId);
  const isEquivalent = isEquivalentPlan(currentSkuId, targetSkuId);

  if (isCurrentEnterprisePlan || isEquivalent) {
    return <LinkButton href={contactEmailLink} title="general.contact_us_action" />;
  }

  return (
    <Button
      title={
        isCurrentSku
          ? 'subscription.current'
          : isDowngrade
            ? 'subscription.downgrade'
            : 'subscription.upgrade'
      }
      type={isDowngrade ? 'default' : 'primary'}
      disabled={isCurrentSku}
      isLoading={!isCurrentSku && loadingSkuId === targetSkuId}
      onClick={() => {
        void onClick(targetSku, isDowngrade);
      }}
    />
  );
}

function PlanComparisonHeader() {
  const { t } = useTranslation(undefined, { keyPrefix: 'admin_console.subscription' });
  const { currentTenantId } = useContext(TenantsContext);
  const {
    currentSku,
    currentSubscription: { isEnterprisePlan },
    logtoSkus,
    onCurrentSubscriptionUpdated,
  } = useContext(SubscriptionDataContext);
  const { subscribe, cancelSubscription } = useSubscribe();
  const wallet = useMessagingWallet();
  const { show } = useConfirmModal();
  const [currentLoadingSkuId, setCurrentLoadingSkuId] = useState<string>();
  const [preCancelTargetSku, setPreCancelTargetSku] = useState<LogtoSkuResponse>();
  const [canceledSkuId, setCanceledSkuId] = useState<string>();

  const switchSku = async (targetSku: LogtoSkuResponse, isDowngrade: boolean) => {
    const { id: targetSkuId } = targetSku;

    if (isDowngrade) {
      const balance =
        targetSkuId === ReservedPlanId.Free ? wallet.data?.paidBalanceMicroUsd : undefined;
      const [result] = await show({
        ModalContent: () => (
          <DowngradeConfirmModalContent
            currentSku={currentSku}
            targetSku={targetSku}
            balanceMicroUsd={balance}
          />
        ),
        title: 'subscription.downgrade_modal.title',
        confirmButtonText: 'subscription.downgrade_modal.downgrade',
        size: 'large',
      });

      if (!result) {
        return;
      }
    }

    try {
      setCurrentLoadingSkuId(targetSkuId);
      if (targetSkuId === ReservedPlanId.Free) {
        await cancelSubscription(currentTenantId);
        onCurrentSubscriptionUpdated();
        toast.success(
          <Trans components={{ name: <SkuName skuId={targetSku.id} /> }}>
            {t('downgrade_success')}
          </Trans>
        );

        const feedbackStorageKey = getCancelFeedbackStorageKey(currentTenantId);
        const hasSubmittedFeedback = Boolean(
          trySafe(() => sessionStorage.getItem(feedbackStorageKey))
        );
        trySafe(() => {
          sessionStorage.removeItem(feedbackStorageKey);
        });

        if (!hasSubmittedFeedback) {
          setCanceledSkuId(currentSku.id);
        }

        return;
      }

      await subscribe({
        tenantId: currentTenantId,
        skuId: targetSku.id,
        planId: targetSkuId,
        isDowngrade,
        callbackPage: subscriptionPage,
      });
    } catch (error: unknown) {
      setCurrentLoadingSkuId(undefined);

      const [result, exceededSkuQuotaKeys] = await parseExceededSkuQuotaLimitError(error);

      if (result) {
        await show({
          ModalContent: () => (
            <NotEligibleSwitchSkuModalContent
              targetSku={targetSku}
              isDowngrade={isDowngrade}
              exceededSkuQuotaKeys={exceededSkuQuotaKeys}
            />
          ),
          title: isDowngrade
            ? 'subscription.not_eligible_modal.downgrade_title'
            : 'subscription.not_eligible_modal.upgrade_title',
          confirmButtonText: 'general.got_it',
          confirmButtonType: 'primary',
          isCancelButtonVisible: false,
        });
        return;
      }

      void toastResponseError(error);
    } finally {
      setCurrentLoadingSkuId(undefined);
    }
  };

  const handleSubscribe = async (targetSku: LogtoSkuResponse, isDowngrade: boolean) => {
    if (currentLoadingSkuId) {
      return;
    }

    if (
      targetSku.id === ReservedPlanId.Free &&
      !trySafe(() => sessionStorage.getItem(getCancelFeedbackStorageKey(currentTenantId)))
    ) {
      setPreCancelTargetSku(targetSku);
      return;
    }

    await switchSku(targetSku, isDowngrade);
  };

  const loadingSkuId =
    currentLoadingSkuId ??
    (wallet.isLoading && currentSku.id !== ReservedPlanId.Free ? ReservedPlanId.Free : undefined);

  return (
    <>
      <div id="compare-plans" className={styles.container}>
        <div className={styles.introduction}>
          <h2>
            <DynamicT forKey="upsell.compare_plans" />
          </h2>
          {t('comparison.monthly_pricing')}
        </div>
        {/* Keep each column aligned with the iframe even if a SKU is unavailable. */}
        {featuredPlanIds.map((skuId) => {
          const sku = logtoSkus.find(({ id }) => id === skuId);
          const name = skuId === ReservedPlanId.Free ? t('comparison.free') : t('comparison.pro');

          return (
            <div key={skuId} role="group" aria-label={name} className={styles.plan}>
              <h3>{name}</h3>
              {sku && (
                <SkuButton
                  targetSku={sku}
                  currentSkuId={currentSku.id}
                  isCurrentEnterprisePlan={isEnterprisePlan}
                  loadingSkuId={loadingSkuId}
                  onClick={handleSubscribe}
                />
              )}
            </div>
          );
        })}
        <div role="group" aria-label={t('comparison.enterprise')} className={styles.plan}>
          <h3>{t('comparison.enterprise')}</h3>
          {isEnterprisePlan ? (
            <Button disabled type="primary" title="subscription.current" />
          ) : (
            <LinkButton type="primary" href={contactEmailLink} title="general.contact_us_action" />
          )}
        </div>
      </div>
      {preCancelTargetSku && (
        <CancelFeedbackModal
          isOpen
          fromSkuId={currentSku.id}
          stage="before_cancel"
          onClose={() => {
            setPreCancelTargetSku(undefined);
          }}
          onSubmit={(hasFeedback) => {
            if (hasFeedback) {
              trySafe(() => {
                sessionStorage.setItem(getCancelFeedbackStorageKey(currentTenantId), 'true');
              });
            }
            setPreCancelTargetSku(undefined);
            void switchSku(preCancelTargetSku, true);
          }}
        />
      )}
      {canceledSkuId && (
        <CancelFeedbackModal
          isOpen
          fromSkuId={canceledSkuId}
          stage="after_cancel"
          onClose={() => {
            setCanceledSkuId(undefined);
          }}
          onSubmit={() => {
            setCanceledSkuId(undefined);
          }}
        />
      )}
    </>
  );
}

export default PlanComparisonHeader;

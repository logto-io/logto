import classNames from 'classnames';
import { useContext } from 'react';
import { useTranslation, Trans } from 'react-i18next';

import { useMessagingWallet } from '@/cloud/hooks/use-messaging';
import { type TenantResponse } from '@/cloud/types/router';
import ContactUsPhraseLink from '@/components/ContactUsPhraseLink';
import { tenantAbbreviatedTagNameMap } from '@/components/TenantEnvTag';
import { isTenantLinkingEnabled } from '@/consts/env';
import { SubscriptionDataContext } from '@/contexts/SubscriptionDataProvider';
import { TenantsContext } from '@/contexts/TenantsProvider';
import DeleteConfirmModal from '@/ds-components/DeleteConfirmModal';
import InlineNotification from '@/ds-components/InlineNotification';
import TextLink from '@/ds-components/TextLink';
import { formatMicroUsd } from '@/utils/messaging';

import styles from './index.module.scss';

type Props = {
  readonly isOpen: boolean;
  readonly isLoading: boolean;
  readonly onClose: () => void;
  readonly onDelete: () => void;
  readonly tenant: Pick<TenantResponse, 'name' | 'tag'>;
};

function DeleteModal({ isOpen, isLoading, onClose, onDelete, tenant }: Props) {
  const { t } = useTranslation(undefined, { keyPrefix: 'admin_console' });
  const { name, tag } = tenant;
  const { currentTenant, isDevTenant } = useContext(TenantsContext);
  const {
    currentSubscription: { quotaScope },
  } = useContext(SubscriptionDataContext);
  const { data: wallet } = useMessagingWallet();
  const balanceMicroUsd = wallet?.paidBalanceMicroUsd ?? 0;
  const hasBillingHistory = !isDevTenant && quotaScope !== 'shared';

  return (
    <DeleteConfirmModal
      isOpen={isOpen}
      isLoading={isLoading}
      expectedInput={name}
      inputPlaceholder={name}
      className={styles.deleteConfirmModal}
      title="tenants.delete_modal.title"
      confirmButtonText="tenants.delete_modal.delete_button"
      onCancel={onClose}
      onConfirm={onDelete}
    >
      <div className={classNames(styles.description, styles.content)}>
        <p>
          <Trans components={{ span: <span className={styles.bold} /> }}>
            {t('tenants.delete_modal.description_line1', {
              name,
              tag: t(tenantAbbreviatedTagNameMap[tag], {}), // Referred to the use in DynamicT component.
            })}
          </Trans>
        </p>
        <p>
          <Trans
            components={{
              span: <span className={styles.highlight} />,
              a: <ContactUsPhraseLink />,
            }}
          >
            {t('tenants.delete_modal.description_line2')}
          </Trans>
        </p>
        {isTenantLinkingEnabled && currentTenant?.linkedTenant && (
          <InlineNotification severity="alert" className={styles.notice}>
            {isDevTenant ? (
              t('tenants.linked_tenant.delete_dev', {
                tenant: currentTenant.linkedTenant.name ?? currentTenant.linkedTenant.id,
              })
            ) : (
              <>
                {t('tenants.linked_tenant.delete_production')}{' '}
                {t('tenants.linked_tenant.unlink_warning', {
                  tenant: currentTenant.linkedTenant.name ?? currentTenant.linkedTenant.id,
                })}
              </>
            )}
          </InlineNotification>
        )}
        {balanceMicroUsd > 0 && (
          <InlineNotification severity="alert" className={styles.notice}>
            <Trans
              components={{
                supportLink: <ContactUsPhraseLink />,
                invoiceLink: (
                  <TextLink
                    targetBlank
                    to={
                      hasBillingHistory
                        ? '/tenant-settings/billing-history?type=top-ups'
                        : '/tenant-settings/messaging'
                    }
                  />
                ),
              }}
            >
              {t('tenants.delete_modal.messaging_credits', {
                balance: formatMicroUsd(balanceMicroUsd),
              })}
            </Trans>
          </InlineNotification>
        )}
        <p>
          <Trans components={{ span: <span className={styles.bold} /> }}>
            {t('tenants.delete_modal.description_line3', { name })}
          </Trans>
        </p>
      </div>
    </DeleteConfirmModal>
  );
}

export default DeleteModal;

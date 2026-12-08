import { isCimdClientId } from '@logto/schemas';
import { type UserApplicationGrantOrganization } from '@logto/shared/universal';
import { conditionalArray } from '@silverhand/essentials';
import { useCallback } from 'react';
import { toast } from 'react-hot-toast';
import { useTranslation } from 'react-i18next';

import Close from '@/assets/icons/close.svg?react';
import ApplicationName from '@/components/ApplicationName';
import ClientIdentifier from '@/components/ClientIdentifier';
import DynamicAppName from '@/components/DynamicAppName';
import FormCard from '@/components/FormCard';
import { isDevFeaturesEnabled } from '@/consts/env';
import Button from '@/ds-components/Button';
import FormField from '@/ds-components/FormField';
import IconButton from '@/ds-components/IconButton';
import Table from '@/ds-components/Table';
import { type Column } from '@/ds-components/Table/types';
import Tag from '@/ds-components/Tag';
import { Tooltip } from '@/ds-components/Tip';
import { useConfirmModal } from '@/hooks/use-confirm-modal';
import useCurrentTenantScopes from '@/hooks/use-current-tenant-scopes';

import styles from './index.module.scss';
import useUserThirdPartyGrants, {
  type GrantedThirdPartyAppRow,
} from './use-user-third-party-grants';

type Props = {
  readonly userId: string;
};

function UserThirdPartyApps({ userId }: Props) {
  const { t } = useTranslation(undefined, {
    keyPrefix: 'admin_console.user_details.third_party_apps',
  });
  const { show: showConfirm } = useConfirmModal();
  const {
    access: { isReadOnly },
  } = useCurrentTenantScopes();
  const {
    rowData,
    hasRows,
    isLoading,
    error,
    mutate,
    removingApplicationId,
    removingOrganization,
    removeByApplication,
    removeOrganizationConsent,
  } = useUserThirdPartyGrants(userId);

  const onRemove = useCallback(
    async (app: GrantedThirdPartyAppRow) => {
      const [result] = await showConfirm({
        title: 'user_details.third_party_apps.revoke_access_title',
        ModalContent: t('revoke_access_description'),
        confirmButtonText: 'general.remove',
      });

      if (!result) {
        return;
      }

      await removeByApplication(app);
    },
    [removeByApplication, showConfirm, t]
  );

  const onRemoveOrganization = useCallback(
    async (app: GrantedThirdPartyAppRow, organization: UserApplicationGrantOrganization) => {
      const [result] = await showConfirm({
        title: 'user_details.third_party_apps.revoke_organization_access_title',
        ModalContent: t('revoke_organization_access_description', {
          organizationName: organization.name,
        }),
        confirmButtonText: 'general.remove',
      });

      if (!result) {
        return;
      }

      const removed = await removeOrganizationConsent(app.applicationId, organization.id);

      if (removed) {
        toast.success(t('organization_access_revoked', { organizationName: organization.name }));
      }
    },
    [removeOrganizationConsent, showConfirm, t]
  );

  const columns: Array<Column<GrantedThirdPartyAppRow>> = [
    {
      title: t('name_column'),
      dataIndex: 'applicationName',
      // DEV: Incremental organization consent
      colSpan: isDevFeaturesEnabled ? 4 : 5,
      render: ({ applicationId, applicationName }) =>
        /**
         * A CIMD client identifier is a URL with no applications row behind it:
         * fetching `/api/applications/:id` can only 404. The grants response
         * already carries its snapshot name.
         */
        isCimdClientId(applicationId) ? (
          <DynamicAppName hasTag clientId={applicationId} name={applicationName} />
        ) : (
          <ApplicationName isLink applicationId={applicationId} />
        ),
    },
    {
      title: t('app_id_column'),
      dataIndex: 'applicationId',
      // DEV: Incremental organization consent
      colSpan: isDevFeaturesEnabled ? 4 : 5,
      render: ({ applicationId }) =>
        /** A CIMD identifier runs up to 2048 characters — truncate with a tooltip. */
        isCimdClientId(applicationId) ? (
          <ClientIdentifier value={applicationId} />
        ) : (
          <span className={styles.appId}>{applicationId}</span>
        ),
    },
    // DEV: Incremental organization consent
    ...conditionalArray<Column<GrantedThirdPartyAppRow>>(
      isDevFeaturesEnabled && {
        title: t('organizations_column'),
        dataIndex: 'organizations',
        colSpan: 6,
        render: (app) => {
          if (isCimdClientId(app.applicationId) || !app.organizations?.length) {
            return '-';
          }

          return (
            <div className={styles.organizations}>
              {app.organizations.map((organization) => {
                const isRemovingThisOrganization =
                  removingOrganization?.applicationId === app.applicationId &&
                  removingOrganization.organizationId === organization.id;

                return (
                  <Tag key={organization.id} variant="cell" className={styles.organizationTag}>
                    <span className={styles.organizationName} title={organization.name}>
                      {organization.name}
                    </span>
                    {!isReadOnly && (
                      <Tooltip
                        anchorClassName={styles.removeOrganizationAnchor}
                        content={t('revoke_organization_access', {
                          organizationName: organization.name,
                        })}
                      >
                        <IconButton
                          size="small"
                          className={styles.removeOrganizationButton}
                          aria-label={t('revoke_organization_access', {
                            organizationName: organization.name,
                          })}
                          disabled={
                            removingApplicationId === app.applicationId ||
                            isRemovingThisOrganization
                          }
                          onClick={() => {
                            void onRemoveOrganization(app, organization);
                          }}
                        >
                          <Close />
                        </IconButton>
                      </Tooltip>
                    )}
                  </Tag>
                );
              })}
            </div>
          );
        },
      }
    ),
    {
      title: t('access_created_at_column'),
      dataIndex: 'createdAt',
      colSpan: 4,
      render: ({ createdAt }) => createdAt,
    },
    {
      title: null,
      dataIndex: 'action',
      // DEV: Incremental organization consent
      colSpan: isDevFeaturesEnabled ? 3 : 2,
      render: (app) =>
        isReadOnly ? null : (
          <Button
            title="general.remove"
            type="text"
            size="small"
            isLoading={removingApplicationId === app.applicationId}
            disabled={removingOrganization?.applicationId === app.applicationId}
            onClick={() => {
              void onRemove(app);
            }}
          />
        ),
    },
  ];

  return (
    <FormCard
      title="user_details.third_party_apps.title"
      description="user_details.third_party_apps.description"
    >
      <FormField title="user_details.third_party_apps.field_name">
        {!isLoading && !error && (
          <div className={styles.description}>
            {t(hasRows ? 'multiple_authorized' : 'not_authorized')}
          </div>
        )}
        {(isLoading || hasRows || error) && (
          <Table
            hasBorder
            isRowHoverEffectDisabled
            rowGroups={[{ key: 'thirdPartyApps', data: rowData }]}
            rowIndexKey="id"
            isLoading={isLoading}
            errorMessage={error?.body?.message ?? error?.message}
            columns={columns}
            onRetry={async () => mutate(undefined, true)}
          />
        )}
      </FormField>
    </FormCard>
  );
}

export default UserThirdPartyApps;

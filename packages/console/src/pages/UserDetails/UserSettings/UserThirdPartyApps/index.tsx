import { isCimdClientId } from '@logto/schemas';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';

import ApplicationName from '@/components/ApplicationName';
import ClientIdentifier from '@/components/ClientIdentifier';
import DynamicAppName from '@/components/DynamicAppName';
import FormCard from '@/components/FormCard';
import { isDevFeaturesEnabled } from '@/consts/env';
import Button from '@/ds-components/Button';
import FormField from '@/ds-components/FormField';
import Table from '@/ds-components/Table';
import useApi from '@/hooks/use-api';
import { useConfirmModal } from '@/hooks/use-confirm-modal';
import useCurrentTenantScopes from '@/hooks/use-current-tenant-scopes';

import ConsentList from './ConsentList';
import styles from './index.module.scss';
import useUserThirdPartyGrants, {
  type GrantedThirdPartyAppRow,
} from './use-user-third-party-grants';

type Props = {
  readonly userId: string;
  readonly userName: string;
};

function UserThirdPartyApps({ userId, userName }: Props) {
  const {
    access: { isReadOnly },
  } = useCurrentTenantScopes();

  return (
    <FormCard
      title="user_details.third_party_apps.title"
      description="user_details.third_party_apps.description"
    >
      <FormField title="user_details.third_party_apps.field_name">
        {/* DEV: Incremental organization consent */}
        {isDevFeaturesEnabled ? (
          <ConsentList key={userId} userId={userId} userName={userName} isReadOnly={isReadOnly} />
        ) : (
          <GrantsTable userId={userId} isReadOnly={isReadOnly} />
        )}
      </FormField>
    </FormCard>
  );
}

function GrantsTable({
  userId,
  isReadOnly,
}: {
  readonly userId: string;
  readonly isReadOnly: boolean;
}) {
  const { t } = useTranslation(undefined, {
    keyPrefix: 'admin_console.user_details.third_party_apps',
  });
  const { show: showConfirm } = useConfirmModal();
  const api = useApi();
  const [removingApplicationId, setRemovingApplicationId] = useState<string>();
  const { rowData, hasRows, isLoading, error, mutate } = useUserThirdPartyGrants(userId);

  const onRemove = async (app: GrantedThirdPartyAppRow) => {
    const [confirmed] = await showConfirm({
      title: 'user_details.third_party_apps.revoke_access_title',
      ModalContent: t('revoke_access_description'),
      confirmButtonText: 'general.remove',
    });
    if (!confirmed) {
      return;
    }

    setRemovingApplicationId(app.applicationId);
    try {
      await Promise.allSettled(
        app.grantIds.map(async (grantId) => api.delete(`api/users/${userId}/grants/${grantId}`))
      );
      await mutate();
    } finally {
      setRemovingApplicationId(undefined);
    }
  };

  return (
    <>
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
          columns={[
            {
              title: t('name_column'),
              dataIndex: 'applicationName',
              colSpan: 5,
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
              colSpan: 5,
              render: ({ applicationId }) =>
                /** A CIMD identifier runs up to 2048 characters — truncate with a tooltip. */
                isCimdClientId(applicationId) ? (
                  <ClientIdentifier value={applicationId} />
                ) : (
                  applicationId
                ),
            },
            {
              title: t('access_created_at_column'),
              dataIndex: 'createdAt',
              colSpan: 4,
              render: ({ createdAt }) => createdAt,
            },
            {
              title: null,
              dataIndex: 'action',
              colSpan: 2,
              render: (app) =>
                isReadOnly ? null : (
                  <Button
                    title="general.remove"
                    type="text"
                    size="small"
                    isLoading={removingApplicationId === app.applicationId}
                    onClick={() => {
                      void onRemove(app);
                    }}
                  />
                ),
            },
          ]}
          onRetry={async () => mutate(undefined, true)}
        />
      )}
    </>
  );
}

export default UserThirdPartyApps;

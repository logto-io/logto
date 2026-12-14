import {
  type ApplicationProviderTokenGrant,
  type ApplicationResponse,
  type ConnectorResponse,
  ConnectorType,
} from '@logto/schemas';
import { HTTPError } from 'ky';
import { useState } from 'react';
import { toast } from 'react-hot-toast';
import { useTranslation } from 'react-i18next';
import useSWR from 'swr';

import ConnectorLogo from '@/components/ConnectorLogo';
import EmptyDataPlaceholder from '@/components/EmptyDataPlaceholder';
import ItemPreview from '@/components/ItemPreview';
import LearnMore from '@/components/LearnMore';
import { retrieveProviderTokensFromBackend } from '@/consts/external-links';
import { ConnectorsTabs } from '@/consts/page-tabs';
import ConfirmModal from '@/ds-components/ConfirmModal';
import InlineNotification from '@/ds-components/InlineNotification';
import Switch from '@/ds-components/Switch';
import Table from '@/ds-components/Table';
import useApi, { type RequestError } from '@/hooks/use-api';
import useCurrentTenantScopes from '@/hooks/use-current-tenant-scopes';
import { getLocalizedValue } from '@/utils/string';

import styles from './index.module.scss';

type Grant = Pick<ApplicationProviderTokenGrant, 'connectorId'>;

type Props = {
  readonly application: Pick<ApplicationResponse, 'id' | 'name'>;
};

function ProviderTokenAccess({ application }: Props) {
  const { t, i18n } = useTranslation(undefined, { keyPrefix: 'admin_console' });
  const api = useApi();
  const {
    access: { isWriteAccessConfirmed },
  } = useCurrentTenantScopes();
  const grantsPath = `api/applications/${encodeURIComponent(application.id)}/provider-token-grants`;
  const grants = useSWR<Grant[], RequestError>(grantsPath);
  const connectors = useSWR<ConnectorResponse[], RequestError>('api/connectors');
  const [change, setChange] = useState<{
    connectorId: string;
    connectorLabel: string;
    grant: boolean;
  }>();
  const [isSaving, setIsSaving] = useState(false);

  const error = grants.error ?? connectors.error;
  const grantedIds = new Set(grants.data?.map(({ connectorId }) => connectorId));
  const connectorsById = new Map(connectors.data?.map((connector) => [connector.id, connector]));
  // Keep existing grants revocable even if the connector no longer advertises token storage.
  const eligibleIds = connectors.data
    ?.filter(
      ({ type, isTokenStorageSupported }) =>
        type === ConnectorType.Social && isTokenStorageSupported
    )
    .map(({ id }) => id);
  const rows =
    !error && grants.data && connectors.data
      ? Array.from(new Set([...(eligibleIds ?? []), ...grantedIds]), (id) => {
          const connector = connectorsById.get(id);
          const name = connector && getLocalizedValue(connector.name, i18n.languages);
          return {
            id,
            name,
            connector,
            label: name ? `${name} (${id})` : id,
            granted: grantedIds.has(id),
          };
        })
      : undefined;

  const confirmChange = async () => {
    if (!change || !isWriteAccessConfirmed || isSaving) {
      return;
    }

    const { connectorId, grant } = change;
    const path = `${grantsPath}/${encodeURIComponent(connectorId)}`;
    setIsSaving(true);
    try {
      await (grant ? api.put(path) : api.delete(path));
      await grants.mutate();
      setChange(undefined);
      toast.success(t('general.saved'));
    } catch (error: unknown) {
      // The write may have succeeded before the response was lost. Clear the cached
      // grants so a failed revalidation shows the table's retry action instead of stale switches.
      const currentGrants = await grants.mutate(undefined, { revalidate: true });
      if (
        !currentGrants ||
        currentGrants.some((item) => item.connectorId === connectorId) === grant
      ) {
        setChange(undefined);
        return;
      }

      // The API client already displays HTTP errors.
      if (!(error instanceof HTTPError)) {
        toast.error(t('general.unknown_error'));
      }
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <>
      <InlineNotification className={styles.notice}>
        {t('application_details.provider_token_access.description')}
        <LearnMore
          href={retrieveProviderTokensFromBackend}
          customI18nKey="application_details.provider_token_access.setup_guide"
        />
      </InlineNotification>
      <Table
        isRowHoverEffectDisabled
        rowGroups={[{ key: 'connectors', data: rows }]}
        rowIndexKey="id"
        isLoading={!error && !rows}
        errorMessage={error?.body?.message ?? error?.message}
        placeholder={
          <EmptyDataPlaceholder title={t('application_details.provider_token_access.empty')} />
        }
        columns={[
          {
            title: t('connectors.connector_name'),
            dataIndex: 'id',
            colSpan: 3,
            isRowHeader: true,
            render: ({ id, connector, name }) =>
              connector ? (
                <ItemPreview
                  title={name ?? id}
                  subtitle={name && id}
                  icon={<ConnectorLogo data={connector} size="small" />}
                  to={
                    connector.type === ConnectorType.Social
                      ? `/connectors/${ConnectorsTabs.Social}/${id}`
                      : undefined
                  }
                />
              ) : (
                id
              ),
          },
          {
            title: t('application_details.provider_token_access.token_storage'),
            dataIndex: 'storage',
            colSpan: 2,
            render: ({ connector }) => {
              if (!connector) {
                return t('application_details.provider_token_access.storage_unavailable');
              }

              return connector.enableTokenStorage && connector.isTokenStorageSupported
                ? t('actions.status.enabled')
                : t('actions.status.disabled');
            },
          },
          {
            title: t('application_details.provider_token_access.title'),
            dataIndex: 'granted',
            render: ({ id, label, granted }) => (
              <Switch
                variant="inline"
                aria-label={`${t('application_details.provider_token_access.title')}, ${label}`}
                checked={granted}
                disabled={!isWriteAccessConfirmed || isSaving}
                onChange={() => {
                  setChange({ connectorId: id, connectorLabel: label, grant: !granted });
                }}
              />
            ),
          },
        ]}
        onRetry={() => {
          void grants.mutate();
          void connectors.mutate();
        }}
      />
      {change && isWriteAccessConfirmed && (
        <ConfirmModal
          isOpen
          title="application_details.provider_token_access.title"
          confirmButtonType={change.grant ? 'primary' : 'danger'}
          isLoading={isSaving}
          onCancel={() => {
            if (!isSaving) {
              setChange(undefined);
            }
          }}
          onConfirm={confirmChange}
        >
          {t(
            change.grant
              ? 'application_details.provider_token_access.confirm_grant'
              : 'application_details.provider_token_access.confirm_revoke',
            {
              app: application.name,
              connector: change.connectorLabel,
            }
          )}
        </ConfirmModal>
      )}
    </>
  );
}

export default ProviderTokenAccess;

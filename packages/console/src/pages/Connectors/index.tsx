import { ServiceConnector } from '@logto/connector-kit';
import { ConnectorType } from '@logto/schemas';
import type { ConnectorFactoryResponse } from '@logto/schemas';
import { conditional } from '@silverhand/essentials';
import classNames from 'classnames';
import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useParams } from 'react-router-dom';
import useSWR from 'swr';

import Plus from '@/assets/icons/plus.svg?react';
import SocialConnectorEmptyDark from '@/assets/images/social-connector-empty-dark.svg?react';
import SocialConnectorEmpty from '@/assets/images/social-connector-empty.svg?react';
import { useHostedSmsAvailability } from '@/cloud/hooks/use-messaging';
import CreateConnectorForm from '@/components/CreateConnectorForm';
import PageMeta from '@/components/PageMeta';
import {
  defaultEmailConnectorGroup,
  defaultSmsConnectorGroup,
  connectors as connectorsDocumentLink,
  socialConnectors as socialConnectorsDocumentLink,
} from '@/consts';
import { ConnectorsTabs } from '@/consts/page-tabs';
import Button from '@/ds-components/Button';
import CardTitle from '@/ds-components/CardTitle';
import TabNav, { TabNavItem } from '@/ds-components/TabNav';
import Table from '@/ds-components/Table';
import TablePlaceholder from '@/ds-components/Table/TablePlaceholder';
import TextLink from '@/ds-components/TextLink';
import type { RequestError } from '@/hooks/use-api';
import useConnectorApi from '@/hooks/use-connector-api';
import useConnectorGroups from '@/hooks/use-connector-groups';
import useCurrentTenantScopes from '@/hooks/use-current-tenant-scopes';
import useTenantPathname from '@/hooks/use-tenant-pathname';
import DemoConnectorNotice from '@/onboarding/components/DemoConnectorNotice';
import DeliveryLogs from '@/pages/TenantSettings/Messaging/DeliveryLogs';
import pageLayout from '@/scss/page-layout.module.scss';

import ConnectorDeleteButton from './ConnectorDeleteButton';
import ConnectorName from './ConnectorName';
import ConnectorTypeColumn from './ConnectorTypeColumn';
import Guide from './Guide';
import SignInExperienceSetupNotice from './SignInExperienceSetupNotice';
import styles from './index.module.scss';

const basePathname = '/connectors';
const passwordlessPathname = `${basePathname}/${ConnectorsTabs.Passwordless}`;
const socialPathname = `${basePathname}/${ConnectorsTabs.Social}`;

const buildTabPathname = (connectorType: ConnectorType) =>
  connectorType === ConnectorType.Social ? socialPathname : passwordlessPathname;

const buildCreatePathname = (connectorType: ConnectorType) => {
  const tabPath = buildTabPathname(connectorType);

  return `${tabPath}/create/${connectorType}`;
};

const buildGuidePathname = (connectorType: ConnectorType, factoryId: string) => {
  const tabPath = buildTabPathname(connectorType);

  return `${tabPath}/guide/${factoryId}`;
};

const isConnectorType = (value: string): value is ConnectorType =>
  Object.values<string>(ConnectorType).includes(value);

const parseToConnectorType = (value?: string): ConnectorType | undefined =>
  conditional(value && isConnectorType(value) && value);

function Connectors() {
  const { tab = ConnectorsTabs.Passwordless, createType, factoryId } = useParams();
  const createConnectorType = parseToConnectorType(createType);
  const { navigate } = useTenantPathname();
  const {
    access: { isReadOnly, canManageTenant },
  } = useCurrentTenantScopes();
  const { isEnabled, isEligible } = useHostedSmsAvailability();
  const isSocial = tab === ConnectorsTabs.Social;
  const { t } = useTranslation(undefined, { keyPrefix: 'admin_console' });
  const { createConnector } = useConnectorApi();
  const { data, error, mutate, connectors: installed } = useConnectorGroups();
  const showSmsHistory =
    isEnabled &&
    isEligible &&
    !isSocial &&
    installed &&
    !installed.some(({ connectorId }) => connectorId === ServiceConnector.Sms);
  const [showLogs, setShowLogs] = useState(false);
  const { data: factories, error: factoriesError } = useSWR<
    ConnectorFactoryResponse[],
    RequestError
  >('api/connector-factories');

  const isLoading = !data && !factories && !error && !factoriesError;

  const passwordlessConnectors = useMemo(() => {
    const emailConnector =
      data?.find(({ type }) => type === ConnectorType.Email) ?? defaultEmailConnectorGroup;

    const smsConnector =
      data?.find(({ type }) => type === ConnectorType.Sms) ?? defaultSmsConnectorGroup;

    return [emailConnector, smsConnector];
  }, [data]);

  const socialConnectors = useMemo(
    () => data?.filter(({ type }) => type === ConnectorType.Social),
    [data]
  );

  const connectors = isSocial ? socialConnectors : passwordlessConnectors;

  const hasDemoConnector = connectors?.some(({ isDemo }) => isDemo);

  const connectorToShowInGuide = useMemo(() => {
    if (factories && factoryId && !isReadOnly) {
      return factories.find(({ id }) => id === factoryId);
    }
  }, [factoryId, factories, isReadOnly]);

  return (
    <div className={classNames(pageLayout.container, styles.container)}>
      <PageMeta titleKey="connectors.page_title" />
      <div className={pageLayout.headline}>
        <CardTitle
          title="connectors.title"
          subtitle="connectors.subtitle"
          learnMoreLink={{ href: connectorsDocumentLink }}
        />
        {isSocial && !isReadOnly && (
          <Button
            icon={<Plus />}
            type="primary"
            size="large"
            title="connectors.create"
            onClick={() => {
              navigate(buildCreatePathname(ConnectorType.Social));
            }}
          />
        )}
      </div>
      <SignInExperienceSetupNotice />
      <TabNav className={styles.tabs}>
        <TabNavItem href={passwordlessPathname}>{t('connectors.tab_email_sms')}</TabNavItem>
        <TabNavItem href={socialPathname}>{t('connectors.tab_social')}</TabNavItem>
      </TabNav>
      {hasDemoConnector && <DemoConnectorNotice />}
      <Table
        className={pageLayout.table}
        rowIndexKey="id"
        rowGroups={[{ key: 'connectors', data: connectors }]}
        columns={[
          {
            title: t('connectors.connector_name'),
            dataIndex: 'name',
            colSpan: 6,
            render: (connectorGroup) => (
              <ConnectorName connectorGroup={connectorGroup} isDemo={connectorGroup.isDemo} />
            ),
          },
          {
            title: t('connectors.connector_type'),
            dataIndex: 'type',
            colSpan: 9,
            render: (connectorGroup) => <ConnectorTypeColumn connectorGroup={connectorGroup} />,
          },
          {
            title: null,
            dataIndex: 'delete',
            colSpan: 1,
            render: (connectorGroup) =>
              connectorGroup.isDemo && !isReadOnly ? (
                <ConnectorDeleteButton connectorGroup={connectorGroup} />
              ) : null,
          },
        ]}
        isRowClickable={({ connectors }) => Boolean(connectors[0]) && !connectors[0]?.isDemo}
        rowClickHandler={({ connectors }) => {
          const firstConnector = connectors[0];

          if (!firstConnector) {
            return;
          }

          const { type, id } = firstConnector;

          navigate(
            `${type === ConnectorType.Social ? socialPathname : passwordlessPathname}/${id}`
          );
        }}
        isLoading={isLoading}
        errorMessage={error?.body?.message ?? error?.message}
        placeholder={conditional(
          isSocial && (
            <TablePlaceholder
              image={<SocialConnectorEmpty />}
              imageDark={<SocialConnectorEmptyDark />}
              title="connectors.placeholder_title"
              description="connectors.placeholder_description"
              learnMoreLink={{ href: socialConnectorsDocumentLink }}
              action={
                !isReadOnly && (
                  <Button
                    title="connectors.create"
                    type="primary"
                    size="large"
                    icon={<Plus />}
                    onClick={() => {
                      navigate(buildCreatePathname(ConnectorType.Social));
                    }}
                  />
                )
              }
            />
          )
        )}
        onRetry={async () => mutate(undefined, true)}
      />
      {showSmsHistory && (
        <div className={styles.history}>
          <span>{t('tenants.messaging.upsell_title')}</span>
          <Button
            type="text"
            title="tenants.messaging.logs"
            onClick={() => {
              setShowLogs(!showLogs);
            }}
          />
          {!canManageTenant && (
            <TextLink to="/tenant-settings/messaging">{t('tenants.messaging.title')}</TextLink>
          )}
        </div>
      )}
      {showSmsHistory && showLogs && <DeliveryLogs />}
      <CreateConnectorForm
        isOpen={Boolean(createConnectorType) && !isReadOnly}
        type={createConnectorType}
        onClose={async (id) => {
          if (createConnectorType && id) {
            if (id === ServiceConnector.Email || id === ServiceConnector.Sms) {
              const created = await createConnector({ connectorId: id });
              navigate(`/connectors/${ConnectorsTabs.Passwordless}/${created.id}`, {
                replace: true,
              });
              return;
            }

            navigate(buildGuidePathname(createConnectorType, id), { replace: true });

            return;
          }
          navigate(`${basePathname}/${tab}`);
        }}
      />
      <Guide
        connector={connectorToShowInGuide}
        onClose={() => {
          navigate(`${basePathname}/${tab}`);
        }}
      />
    </div>
  );
}

export default Connectors;

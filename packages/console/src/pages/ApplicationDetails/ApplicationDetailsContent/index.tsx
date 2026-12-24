import {
  ApplicationType,
  type ApplicationResponse,
  type SnakeCaseOidcConfig,
} from '@logto/schemas';
import { condArray } from '@silverhand/essentials';
import { useCallback, useState } from 'react';
import { FormProvider, useForm } from 'react-hook-form';
import { toast } from 'react-hot-toast';
import { Trans, useTranslation } from 'react-i18next';
import { useParams } from 'react-router-dom';

import Delete from '@/assets/icons/delete.svg?react';
import File from '@/assets/icons/file.svg?react';
import ApplicationIcon from '@/components/ApplicationIcon';
import DetailsForm from '@/components/DetailsForm';
import DetailsPageHeader from '@/components/DetailsPage/DetailsPageHeader';
import Drawer from '@/components/Drawer';
import UnsavedChangesAlertModal from '@/components/UnsavedChangesAlertModal';
import { ApplicationDetailsTabs, logtoThirdPartyGuideLink, protectedApp } from '@/consts';
import { isDevFeaturesEnabled } from '@/consts/env';
import DeleteConfirmModal from '@/ds-components/DeleteConfirmModal';
import TabNav, { TabNavItem } from '@/ds-components/TabNav';
import TabWrapper from '@/ds-components/TabWrapper';
import useApi from '@/hooks/use-api';
import useDocumentationUrl from '@/hooks/use-documentation-url';
import useTenantPathname from '@/hooks/use-tenant-pathname';
import { applicationTypeI18nKey } from '@/types/applications';
import { trySubmitSafe } from '@/utils/form';

import Branding from '../components/Branding';
import Permissions from '../components/Permissions';

import ApplicationAccessControl from './ApplicationAccessControl';
import BackchannelLogout from './BackchannelLogout';
import ConcurrentDeviceLimit from './ConcurrentDeviceLimit';
import EndpointsAndCredentials, { type ApplicationSecretRow } from './EndpointsAndCredentials';
import GuideDrawer from './GuideDrawer';
import MachineToMachineTabs from './MachineToMachineTabs';
import RefreshTokenSettings from './RefreshTokenSettings';
import Settings from './Settings';
import TokenExchangeSettings from './TokenExchangeSettings';
import styles from './index.module.scss';
import {
  applicationFormDataParser,
  type ApplicationForm,
  shouldShowProviderTokenAccessTab,
} from './utils';

type Props = {
  readonly data: ApplicationResponse;
  readonly secrets: ApplicationSecretRow[];
  readonly oidcConfig: SnakeCaseOidcConfig;
  readonly onApplicationUpdated: (application?: ApplicationResponse) => void | Promise<void>;
};

function ApplicationDetailsContent({ data, secrets, oidcConfig, onApplicationUpdated }: Props) {
  const { t } = useTranslation(undefined, { keyPrefix: 'admin_console' });
  const { tab } = useParams();
  const { navigate } = useTenantPathname();
  const { getDocumentationUrl } = useDocumentationUrl();

  const formMethods = useForm<ApplicationForm>({
    defaultValues: applicationFormDataParser.fromResponse(data),
    mode: 'onBlur',
  });

  const {
    handleSubmit,
    reset,
    formState: { isSubmitting, isDirty },
  } = formMethods;

  const [isReadmeOpen, setIsReadmeOpen] = useState(false);
  const [isDeleteFormOpen, setIsDeleteFormOpen] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const [isDeleted, setIsDeleted] = useState(false);
  const api = useApi();
  const hasBranding = [
    ApplicationType.Native,
    ApplicationType.SPA,
    ApplicationType.Traditional,
    ApplicationType.Protected,
  ].includes(data.type);
  const hasProviderTokenAccess = shouldShowProviderTokenAccessTab(data, isDevFeaturesEnabled);
  const hasRules = data.type !== ApplicationType.MachineToMachine;

  const onSubmit = handleSubmit(
    trySubmitSafe(async (formData) => {
      if (isSubmitting) {
        return;
      }

      // DEV: Customizable grant TTL per application. Remove the option when graduating.
      const json = applicationFormDataParser.toRequestPayload(formData, { isDevFeaturesEnabled });

      const updatedData = await api
        .patch(`api/applications/${data.id}`, {
          json,
        })
        .json<ApplicationResponse>();

      reset(applicationFormDataParser.fromResponse(updatedData));
      await onApplicationUpdated(updatedData);
      toast.success(t('general.saved'));
    })
  );

  const onAppLevelAccessControlUpdated = useCallback(
    async (appLevelAccessControlEnabled: boolean) => {
      const updatedApplication = await api
        .patch(`api/applications/${data.id}`, {
          json: { appLevelAccessControlEnabled },
        })
        .json<ApplicationResponse>();

      await onApplicationUpdated(updatedApplication);
    },
    [api, data.id, onApplicationUpdated]
  );

  const onDelete = async () => {
    setIsDeleting(true);
    try {
      await api.delete(`api/applications/${data.id}`);
      setIsDeleted(true);
      setIsDeleteFormOpen(false);
      toast.success(t('application_details.application_deleted', { name: data.name }));
      void navigate(`/applications${data.isThirdParty ? '/third-party-applications' : ''}`);
    } finally {
      setIsDeleting(false);
    }
  };

  const onCloseDrawer = () => {
    // The guide drawer may have updated the application data
    void onApplicationUpdated();
    setIsReadmeOpen(false);
  };

  return (
    <>
      <DetailsPageHeader
        icon={
          <ApplicationIcon
            type={data.type}
            isThirdParty={data.isThirdParty}
            isDeviceFlow={data.customClientMetadata.isDeviceFlow}
          />
        }
        title={data.name}
        primaryTag={condArray(
          data.isThirdParty && t(`${applicationTypeI18nKey.thirdParty}.title`),
          t(`${applicationTypeI18nKey[data.type]}.title`),
          data.customClientMetadata.isDeviceFlow && t('application_details.device_flow_tag')
        )}
        identifier={{ name: 'App ID', value: data.id }}
        additionalActionButton={{
          title: 'application_details.check_guide',
          icon: <File />,
          onClick: () => {
            // Open IdP docs link in new tab if it's a third party app
            if (data.isThirdParty) {
              window.open(getDocumentationUrl(logtoThirdPartyGuideLink), '_blank');
              return;
            }
            // Open protected app docs link in new tab
            if (data.type === ApplicationType.Protected) {
              window.open(getDocumentationUrl(protectedApp), '_blank');
              return;
            }

            setIsReadmeOpen(true);
          },
        }}
        actionMenuItems={[
          {
            type: 'danger',
            title: 'general.delete',
            icon: <Delete />,
            onClick: () => {
              setIsDeleteFormOpen(true);
            },
          },
        ]}
      />
      <Drawer isOpen={isReadmeOpen} onClose={onCloseDrawer}>
        <GuideDrawer app={data} secrets={secrets} onClose={onCloseDrawer} />
      </Drawer>
      <DeleteConfirmModal
        isOpen={isDeleteFormOpen}
        isLoading={isDeleting}
        expectedInput={data.name}
        inputPlaceholder={t('application_details.enter_your_application_name')}
        className={styles.deleteConfirm}
        onCancel={() => {
          setIsDeleteFormOpen(false);
        }}
        onConfirm={onDelete}
      >
        <div className={styles.description}>
          <Trans components={{ span: <span className={styles.highlight} /> }}>
            {t('application_details.delete_description', { name: data.name })}
          </Trans>
        </div>
      </DeleteConfirmModal>
      <TabNav>
        <TabNavItem href={`/applications/${data.id}/${ApplicationDetailsTabs.Settings}`}>
          {t('application_details.settings')}
        </TabNavItem>
        {data.type === ApplicationType.MachineToMachine && (
          <>
            <TabNavItem href={`/applications/${data.id}/${ApplicationDetailsTabs.Roles}`}>
              {t('roles.col_roles')}
            </TabNavItem>
            {hasProviderTokenAccess && (
              <TabNavItem
                href={`/applications/${data.id}/${ApplicationDetailsTabs.ProviderTokenAccess}`}
              >
                {t('application_details.provider_token_access.title')}
              </TabNavItem>
            )}
            <TabNavItem href={`/applications/${data.id}/${ApplicationDetailsTabs.Logs}`}>
              {t('application_details.machine_logs')}
            </TabNavItem>
            <TabNavItem href={`/applications/${data.id}/${ApplicationDetailsTabs.Organizations}`}>
              {t('organizations.title')}
            </TabNavItem>
          </>
        )}
        {data.isThirdParty && (
          <TabNavItem href={`/applications/${data.id}/${ApplicationDetailsTabs.Permissions}`}>
            {t('application_details.permissions.name')}
          </TabNavItem>
        )}
        {hasBranding && (
          <TabNavItem href={`/applications/${data.id}/${ApplicationDetailsTabs.Branding}`}>
            {t(
              // App-level terms configuration is still in development.
              data.isThirdParty || !isDevFeaturesEnabled
                ? 'application_details.branding.name'
                : 'sign_in_exp.page_title'
            )}
          </TabNavItem>
        )}
        {hasRules && (
          <TabNavItem href={`/applications/${data.id}/${ApplicationDetailsTabs.Rules}`}>
            {t('application_details.access_control.name')}
          </TabNavItem>
        )}
      </TabNav>
      <TabWrapper
        isActive={tab === ApplicationDetailsTabs.Settings}
        className={styles.tabContainer}
      >
        <FormProvider {...formMethods}>
          <DetailsForm
            isDirty={isDirty}
            isSubmitting={isSubmitting}
            onDiscard={reset}
            onSubmit={onSubmit}
          >
            <Settings data={data} />
            {data.type !== ApplicationType.Protected && (
              <EndpointsAndCredentials
                app={data}
                oidcConfig={oidcConfig}
                onApplicationUpdated={onApplicationUpdated}
              />
            )}
            {![ApplicationType.MachineToMachine, ApplicationType.Protected].includes(data.type) && (
              <RefreshTokenSettings data={data} />
            )}
            {data.type !== ApplicationType.MachineToMachine && <BackchannelLogout />}
            {data.type !== ApplicationType.Protected && <TokenExchangeSettings data={data} />}
            {![ApplicationType.MachineToMachine, ApplicationType.Protected].includes(data.type) && (
              <ConcurrentDeviceLimit />
            )}
          </DetailsForm>
        </FormProvider>
        {tab === ApplicationDetailsTabs.Settings && (
          <UnsavedChangesAlertModal hasUnsavedChanges={!isDeleted && isDirty} onConfirm={reset} />
        )}
      </TabWrapper>
      {data.type === ApplicationType.MachineToMachine && (
        <MachineToMachineTabs
          application={data}
          activeTab={tab}
          hasProviderTokenAccess={hasProviderTokenAccess}
        />
      )}
      {data.isThirdParty && (
        <TabWrapper
          className={styles.tabContainer}
          isActive={tab === ApplicationDetailsTabs.Permissions}
        >
          <Permissions application={data} />
        </TabWrapper>
      )}
      {hasBranding && (
        <TabWrapper
          isActive={tab === ApplicationDetailsTabs.Branding}
          className={styles.tabContainer}
        >
          {/* isActive is needed to support conditional render UnsavedChangesAlertModal */}
          <Branding application={data} isActive={tab === ApplicationDetailsTabs.Branding} />
        </TabWrapper>
      )}
      {hasRules && (
        <TabWrapper isActive={tab === ApplicationDetailsTabs.Rules} className={styles.tabContainer}>
          <ApplicationAccessControl
            application={data}
            isActive={tab === ApplicationDetailsTabs.Rules}
            onAppLevelAccessControlUpdated={onAppLevelAccessControlUpdated}
          />
        </TabWrapper>
      )}
    </>
  );
}

export default ApplicationDetailsContent;

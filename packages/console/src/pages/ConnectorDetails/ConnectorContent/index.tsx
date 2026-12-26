import { ServiceConnector, GoogleConnector, QQConnector } from '@logto/connector-kit';
import { ConnectorType } from '@logto/schemas';
import type { ConnectorResponse } from '@logto/schemas';
import { conditional } from '@silverhand/essentials';
import { useCallback, useContext, useMemo } from 'react';
import { FormProvider, useForm } from 'react-hook-form';
import { toast } from 'react-hot-toast';
import { useTranslation } from 'react-i18next';
import { useSWRConfig } from 'swr';

import { getMessagingWalletKey, useHostedSmsAvailability } from '@/cloud/hooks/use-messaging';
import BasicForm from '@/components/ConnectorForm/BasicForm';
import ConfigForm from '@/components/ConnectorForm/ConfigForm';
import GoogleOneTapCard from '@/components/ConnectorForm/GoogleOneTapCard';
import ConnectorTester from '@/components/ConnectorTester';
import DetailsForm from '@/components/DetailsForm';
import FormCard from '@/components/FormCard';
import UnsavedChangesAlertModal from '@/components/UnsavedChangesAlertModal';
import { connectors, emailConnectors } from '@/consts';
import { isCloud } from '@/consts/env';
import { TenantsContext } from '@/contexts/TenantsProvider';
import useApi from '@/hooks/use-api';
import { useConnectorFormConfigParser } from '@/hooks/use-connector-form-config-parser';
import useCurrentTenantScopes from '@/hooks/use-current-tenant-scopes';
import type { ConnectorFormType } from '@/types/connector';
import { formatVerificationLimits } from '@/utils/connector';
import {
  convertResponseToForm,
  getSocialConnectorSettings,
  isEmailSyncSwitch,
} from '@/utils/connector-form';
import { trySubmitSafe } from '@/utils/form';
import { removeFalsyValues } from '@/utils/object';

import { getHostedEmailUsageKey } from '../EmailUsage/use-hosted-email-usage';
import SmsSummary from '../SmsSummary';

import EmailServiceConnectorForm from './EmailServiceConnectorForm';

type Props = {
  readonly isDeleted: boolean;
  readonly connectorData: ConnectorResponse;
  readonly onConnectorUpdated: (connector?: ConnectorResponse) => void;
};

function ConnectorContent({ isDeleted, connectorData, onConnectorUpdated }: Props) {
  const { t, i18n } = useTranslation(undefined, { keyPrefix: 'admin_console' });
  const api = useApi();
  const { mutate } = useSWRConfig();
  const { currentTenantId } = useContext(TenantsContext);
  const {
    access: { isReadOnly },
  } = useCurrentTenantScopes();
  const formData = useMemo(() => convertResponseToForm(connectorData), [connectorData]);

  const methods = useForm<ConnectorFormType>({
    reValidateMode: 'onBlur',
    // eslint-disable-next-line no-restricted-syntax -- The original type will cause "infinitely deep type" error.
    defaultValues: formData as Record<string, unknown>,
  });

  const {
    formState: { isSubmitting, isDirty },
    handleSubmit,
    watch,
    reset,
  } = methods;

  const {
    id,
    connectorId,
    type: connectorType,
    formItems,
    isStandard: isStandardConnector,
    isTokenStorageSupported,
  } = connectorData;

  const isSocialConnector = connectorType === ConnectorType.Social;
  const isEmailServiceConnector = connectorId === ServiceConnector.Email;
  const { isEnabled: isSmsEnabled } = useHostedSmsAvailability();
  const isSmsServiceConnector = isSmsEnabled && connectorId === ServiceConnector.Sms;

  const configParser = useConnectorFormConfigParser();

  const onSubmit = handleSubmit(
    trySubmitSafe(async (data) => {
      const { formItems, isStandard, id } = connectorData;
      const { name, logo, logoDark, target, rawConfig } = data;
      // Keep settings managed by other forms, with this form's edits taking precedence.
      // Keep cleared fields until they override `rawConfig`, then remove them.
      const mergedConfig = { ...rawConfig, ...configParser(data, formItems, true) };
      const config = {
        ...removeFalsyValues(mergedConfig),
        ...conditional(
          isSocialConnector &&
            mergedConfig.disableEmailSync === false &&
            formItems?.some(isEmailSyncSwitch) && { disableEmailSync: false }
        ),
      };

      const payload = {
        config,
        ...conditional(isSocialConnector && getSocialConnectorSettings(data)),
      };
      const standardConnectorPayload = {
        ...payload,
        metadata: { name: { en: name }, target, ...removeFalsyValues({ logo, logoDark }) },
      };
      // Should not update `target` for neither passwordless connectors nor non-standard social connectors.
      const body = isStandard ? standardConnectorPayload : { ...payload, target: undefined };

      const updatedConnector = await api
        .patch(`api/connectors/${id}`, {
          json: body,
        })
        .json<ConnectorResponse>();
      /**
       * Note: reset form dirty state before updating the form data.
       */
      reset(convertResponseToForm(updatedConnector));
      onConnectorUpdated(updatedConnector);
      toast.success(t('general.saved'));
    })
  );

  const updateUsage = useCallback(() => {
    // A hosted-email test send consumes the daily/monthly quota; refresh that display even when the
    // lifetime count is unavailable (core wraps `getUsage` in `trySafe`, so `usage` may be undefined).
    if (isCloud && isEmailServiceConnector && currentTenantId) {
      void mutate(getHostedEmailUsageKey(currentTenantId));
    }
    if (isSmsServiceConnector && currentTenantId) {
      void mutate(getMessagingWalletKey(currentTenantId));
    }
    if (connectorData.usage !== undefined) {
      onConnectorUpdated();
    }
  }, [
    connectorData,
    onConnectorUpdated,
    isEmailServiceConnector,
    isSmsServiceConnector,
    currentTenantId,
    mutate,
  ]);

  const testConnectionCard = !isSocialConnector && !isReadOnly && (
    <FormCard title="connector_details.test_connection">
      <ConnectorTester
        connectorFactoryId={connectorId}
        connectorType={connectorType}
        parse={() => configParser(watch(), formItems)}
        updateUsage={updateUsage}
      />
    </FormCard>
  );

  if (isSmsServiceConnector) {
    const { managedVerificationLimits } = connectorData;
    const verificationLimits = managedVerificationLimits && (
      <div>
        {t(
          'connectors.sms.verification_limits',
          formatVerificationLimits(managedVerificationLimits, i18n.language)
        )}
      </div>
    );

    return (
      <FormProvider {...methods}>
        <SmsSummary
          key={currentTenantId}
          isDeleted={isDeleted}
          verificationLimits={verificationLimits}
        >
          {testConnectionCard}
        </SmsSummary>
      </FormProvider>
    );
  }

  return (
    <FormProvider {...methods}>
      <DetailsForm
        autoComplete="off"
        isDirty={isDirty}
        isSubmitting={isSubmitting}
        onDiscard={() => {
          reset();
        }}
        onSubmit={onSubmit}
      >
        {isSocialConnector && (
          <FormCard
            title="connector_details.settings"
            description={
              isTokenStorageSupported
                ? 'connector_details.setting_description_with_token_storage_supported'
                : 'connector_details.settings_description'
            }
            learnMoreLink={{ href: connectors }}
          >
            <BasicForm
              formItems={formItems}
              connectorFactoryId={connectorId}
              isStandard={isStandardConnector}
              isTokenStorageSupported={isTokenStorageSupported}
            />
          </FormCard>
        )}
        {isEmailServiceConnector ? (
          <EmailServiceConnectorForm extraInfo={connectorData.extraInfo} />
        ) : (
          <FormCard
            title="connector_details.parameter_configuration"
            description={conditional(
              !isSocialConnector && 'connector_details.email_connector_settings_description'
            )}
            learnMoreLink={conditional(!isSocialConnector && { href: emailConnectors })}
          >
            <ConfigForm
              formItems={formItems}
              readOnlyField={connectorId === QQConnector.factoryId ? 'identityIdType' : undefined}
              connectorFactoryId={connectorId}
              connectorId={id}
              connectorType={connectorType}
            />
          </FormCard>
        )}
        {connectorId === GoogleConnector.factoryId && <GoogleOneTapCard />}
        {testConnectionCard}
      </DetailsForm>
      <UnsavedChangesAlertModal hasUnsavedChanges={!isDeleted && isDirty} />
    </FormProvider>
  );
}

export default ConnectorContent;

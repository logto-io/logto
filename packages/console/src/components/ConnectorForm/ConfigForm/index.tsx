import type { ConnectorConfigFormItem } from '@logto/connector-kit';
import { ConnectorConfigFormItemType, ConnectorType } from '@logto/connector-kit';
import { appendPath, conditional } from '@silverhand/essentials';
import { useContext } from 'react';
import { Controller, useFormContext } from 'react-hook-form';
import { Trans, useTranslation } from 'react-i18next';

import { isCloud } from '@/consts/env';
import { customDomainFeatureLink } from '@/consts/external-links';
import { AppDataContext } from '@/contexts/AppDataProvider';
import CodeEditor from '@/ds-components/CodeEditor';
import CopyToClipboard from '@/ds-components/CopyToClipboard';
import FormField from '@/ds-components/FormField';
import TextLink from '@/ds-components/TextLink';
import useAvailableDomains from '@/hooks/use-available-domains';
import useDocumentationUrl from '@/hooks/use-documentation-url';
import type { ConnectorFormType } from '@/types/connector';
import { applyDomain } from '@/utils/url';
import { jsonValidator } from '@/utils/validator';

import ConfigFormFields from './ConfigFormFields';
import styles from './index.module.scss';

type Props = {
  readonly formItems?: ConnectorConfigFormItem[];
  readonly className?: string;
  readonly connectorId: string;
  readonly connectorFactoryId?: string;
  readonly connectorType?: ConnectorType;
};

function ConfigForm({
  formItems,
  className,
  connectorId,
  connectorFactoryId,
  connectorType,
}: Props) {
  const { t } = useTranslation(undefined, { keyPrefix: 'admin_console' });
  const {
    control,
    formState: { errors },
  } = useFormContext<ConnectorFormType>();
  const { tenantEndpoint } = useContext(AppDataContext);
  const availableDomains = useAvailableDomains();
  const callbackUris = [new URL(`/callback/${connectorId}`, tenantEndpoint).toString()];
  const acsUrl = conditional(
    tenantEndpoint && appendPath(tenantEndpoint, `/api/authn/saml/${connectorId}`).href
  );
  const isSamlConnector = connectorFactoryId === 'saml';
  // This is an auto-generated URL serve as the connector's internal property and should be configured on the identity provider side.
  const displayUrls = isSamlConnector ? (acsUrl ? [acsUrl] : []) : callbackUris;
  const availableDisplayUrls = [
    ...new Set(
      availableDomains.flatMap((domain) =>
        displayUrls.map((displayUrl) => applyDomain(displayUrl, domain))
      )
    ),
  ];
  const { getDocumentationUrl } = useDocumentationUrl();

  const localizeEmailSync = (item: ConnectorConfigFormItem): ConnectorConfigFormItem => {
    if (
      connectorType !== ConnectorType.Social ||
      !connectorFactoryId ||
      item.type !== ConnectorConfigFormItemType.Switch ||
      item.key !== 'disableEmailSync'
    ) {
      return item;
    }

    const tips: Readonly<Record<string, string>> = t('connector_details.email_sync.tips', {
      returnObjects: true,
    });

    if (!Object.hasOwn(tips, connectorFactoryId)) {
      return item;
    }

    return {
      ...item,
      label: t('connector_details.email_sync.label'),
      description: t('connector_details.email_sync.description'),
      tooltip: tips[connectorFactoryId],
    };
  };

  return (
    <div className={className}>
      {connectorType === ConnectorType.Social && availableDisplayUrls.length > 0 && (
        <FormField
          title={isSamlConnector ? 'connectors.guide.acs_url' : 'connectors.guide.callback_uri'}
          tip={conditional(
            !isSamlConnector &&
              ((closeTipHandler) => (
                <>
                  <p>{t('connectors.guide.callback_uri_description')}</p>
                  {isCloud && (
                    <p>
                      <Trans
                        components={{
                          a: (
                            <TextLink
                              href={getDocumentationUrl(customDomainFeatureLink)}
                              targetBlank="noopener"
                              onClick={closeTipHandler}
                            />
                          ),
                        }}
                      >
                        {t('connectors.guide.callback_uri_custom_domain_description')}
                      </Trans>
                    </p>
                  )}
                </>
              ))
          )}
        >
          <div className={styles.callbackUriContent}>
            {availableDisplayUrls.map((displayUrl) => (
              <CopyToClipboard
                key={displayUrl}
                displayType="block"
                variant="border"
                value={displayUrl}
              />
            ))}
          </div>
        </FormField>
      )}
      {formItems ? (
        <ConfigFormFields
          formItems={formItems.map((item) => localizeEmailSync(item))}
          isEmailSyncWarningEnabled={connectorType === ConnectorType.Social}
        />
      ) : (
        <FormField title="connectors.guide.config">
          <Controller
            name="jsonConfig"
            control={control}
            rules={{
              validate: (value) => jsonValidator(value) || t('errors.invalid_json_format'),
            }}
            render={({ field: { onChange, value } }) => (
              <CodeEditor
                error={errors.jsonConfig?.message ?? Boolean(errors.jsonConfig)}
                language="json"
                value={value}
                onChange={onChange}
              />
            )}
          />
        </FormField>
      )}
    </div>
  );
}

export default ConfigForm;

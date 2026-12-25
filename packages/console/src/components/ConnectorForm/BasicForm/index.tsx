import type { ConnectorConfigFormItem } from '@logto/connector-kit';
import { Theme } from '@logto/schemas';
import { Controller, useFormContext } from 'react-hook-form';
import { Trans, useTranslation } from 'react-i18next';

import Error from '@/assets/icons/toast-error.svg?react';
import ImageInputs from '@/components/ImageInputs';
import UnnamedTrans from '@/components/UnnamedTrans';
import { retrieveTokenStorage } from '@/consts';
import FormField from '@/ds-components/FormField';
import Select from '@/ds-components/Select';
import Switch from '@/ds-components/Switch';
import TextInput from '@/ds-components/TextInput';
import TextLink from '@/ds-components/TextLink';
import useDocumentationUrl from '@/hooks/use-documentation-url';
import type { ConnectorFormType } from '@/types/connector';
import { SyncProfileMode } from '@/types/connector';

import EmailSyncField from './EmailSyncField';
import styles from './index.module.scss';

const themeToField = Object.freeze({
  [Theme.Light]: 'logo',
  [Theme.Dark]: 'logoDark',
} as const satisfies Record<Theme, string>);

type Props = {
  readonly isAllowEditTarget?: boolean;
  readonly isStandard?: boolean;
  readonly conflictConnectorName?: Record<string, string>;
  readonly isTokenStorageSupported?: boolean;
  readonly formItems?: ConnectorConfigFormItem[];
  readonly connectorFactoryId: string;
};

function BasicForm({
  isAllowEditTarget,
  isStandard,
  conflictConnectorName,
  isTokenStorageSupported,
  formItems,
  connectorFactoryId,
}: Props) {
  const { t } = useTranslation(undefined, { keyPrefix: 'admin_console' });
  const { getDocumentationUrl } = useDocumentationUrl();
  const {
    watch,
    control,
    register,
    formState: { errors },
  } = useFormContext<ConnectorFormType>();

  const isTokenStorageEnabled = watch('enableTokenStorage', false);

  const syncProfileOptions = [
    {
      value: SyncProfileMode.OnlyAtRegister,
      title: t('connectors.guide.sync_profile_only_at_sign_up'),
    },
    {
      value: SyncProfileMode.EachSignIn,
      title: t('connectors.guide.sync_profile_each_sign_in'),
    },
  ];

  return (
    <div>
      {isStandard && (
        <>
          <FormField isRequired title="connectors.guide.name" tip={t('connectors.guide.name_tip')}>
            <TextInput
              placeholder={t('connectors.guide.name_placeholder')}
              error={Boolean(errors.name)}
              {...register('name', { required: true })}
            />
          </FormField>
          <ImageInputs
            uploadTitle="connectors.guide.connector_logo"
            tip={t('connectors.guide.connector_logo_tip')}
            control={control}
            register={register}
            fields={Object.values(Theme).map((theme) => ({
              name: themeToField[theme],
              error: errors[themeToField[theme]],
              type: 'connector_logo',
              theme,
            }))}
          />
        </>
      )}
      <FormField
        isRequired={isStandard}
        title="connectors.guide.target"
        tip={(closeTipHandler) => (
          <Trans
            components={{
              a: (
                <TextLink
                  href={getDocumentationUrl('/docs/references/connectors/#target')}
                  targetBlank="noopener"
                  onClick={closeTipHandler}
                />
              ),
            }}
          >
            {t('connectors.guide.target_tooltip')}
          </Trans>
        )}
      >
        <TextInput
          placeholder={t('connectors.guide.target_placeholder')}
          error={Boolean(errors.target)}
          disabled={!isAllowEditTarget}
          {...register('target', { required: true })}
        />
        <div className={styles.tip}>
          {isStandard
            ? t('connectors.guide.target_tip_standard')
            : t('connectors.guide.target_tip')}
        </div>
        {conflictConnectorName && (
          <div className={styles.error}>
            <Error />
            <div className={styles.content}>
              <Trans
                components={{
                  span: <UnnamedTrans resource={conflictConnectorName} />,
                }}
              >
                {t('connectors.guide.target_conflict')}
              </Trans>
              {isStandard ? (
                <ul>
                  <li>
                    <Trans
                      components={{
                        span: <UnnamedTrans resource={conflictConnectorName} />,
                      }}
                    >
                      {t('connectors.guide.target_conflict_line2')}
                    </Trans>
                  </li>
                  <li>{t('connectors.guide.target_conflict_line3')}</li>
                </ul>
              ) : (
                <Trans
                  components={{
                    span: <UnnamedTrans resource={conflictConnectorName} />,
                  }}
                >
                  <br />
                  {t('connectors.guide.target_conflict_line2')}
                </Trans>
              )}
            </div>
          </div>
        )}
      </FormField>
      <FormField title="connectors.guide.sync_profile">
        <Controller
          name="syncProfile"
          control={control}
          rules={{ required: true }}
          render={({ field: { onChange, value } }) => (
            <Select options={syncProfileOptions} value={value} onChange={onChange} />
          )}
        />
        <div className={styles.tip}>{t('connectors.guide.sync_profile_tip')}</div>
      </FormField>
      <EmailSyncField formItems={formItems} connectorFactoryId={connectorFactoryId} />
      <FormField title="connectors.guide.skip_mfa.title">
        <Controller
          name="skipMfa"
          control={control}
          defaultValue={false}
          render={({ field }) => (
            <Switch
              aria-label={t('connectors.guide.skip_mfa.title')}
              description="connectors.guide.skip_mfa.description"
              checked={field.value}
              onChange={field.onChange}
            />
          )}
        />
      </FormField>
      {isTokenStorageSupported && (
        <FormField title="connectors.guide.enable_token_storage.title">
          <Controller
            name="enableTokenStorage"
            control={control}
            defaultValue={false}
            render={({ field }) => (
              <Switch
                label={
                  <Trans
                    components={{
                      a: (
                        <TextLink
                          href={getDocumentationUrl(retrieveTokenStorage)}
                          targetBlank="noopener"
                        />
                      ),
                    }}
                    i18nKey="admin_console.connectors.guide.enable_token_storage.description"
                  />
                }
                checked={field.value}
                onChange={field.onChange}
              />
            )}
          />
        </FormField>
      )}
    </div>
  );
}

export default BasicForm;

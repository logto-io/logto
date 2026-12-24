import {
  type ApplicationApiResponse,
  ApplicationType,
  defaultGrantTtlInDays,
} from '@logto/schemas';
import { useFormContext } from 'react-hook-form';
import { Trans, useTranslation } from 'react-i18next';

import FormCard from '@/components/FormCard';
import RefreshTokenTtlField from '@/components/RefreshTokenTtlField';
import { isDevFeaturesEnabled } from '@/consts/env';
import { applicationGrantTtl } from '@/consts/external-links';
import FormField from '@/ds-components/FormField';
import InlineNotification from '@/ds-components/InlineNotification';
import Switch from '@/ds-components/Switch';
import TextInput from '@/ds-components/TextInput';
import TextLink from '@/ds-components/TextLink';
import useDocumentationUrl from '@/hooks/use-documentation-url';

import styles from './index.module.scss';
import {
  type ApplicationForm,
  getGrantTtlNoticeKey,
  isValidGrantTtl,
  maxGrantTtl,
  minGrantTtl,
  parseOptionalGrantTtlInput,
} from './utils';

type GrantTtlFieldProps = {
  readonly applicationType: ApplicationType;
};

function GrantTtlField({ applicationType }: GrantTtlFieldProps) {
  const {
    register,
    watch,
    formState: { errors },
  } = useFormContext<ApplicationForm>();
  const { t } = useTranslation(undefined, { keyPrefix: 'admin_console' });
  const { getDocumentationUrl } = useDocumentationUrl();

  const grantTtlErrorMessage = t('errors.number_should_be_between_inclusive', {
    min: minGrantTtl,
    max: maxGrantTtl,
  });

  const noticeKey = getGrantTtlNoticeKey({
    applicationType,
    grantTtlInDays: watch('customClientMetadata.grantTtlInDays'),
    refreshTokenTtlInDays: watch('customClientMetadata.refreshTokenTtlInDays'),
    rotateRefreshToken: watch('customClientMetadata.rotateRefreshToken'),
  });

  return (
    <FormField
      title="application_details.grant_ttl"
      tip={(closeTipHandler) => (
        <Trans
          components={{
            a: (
              <TextLink
                targetBlank="noopener"
                href={getDocumentationUrl(applicationGrantTtl)}
                onClick={closeTipHandler}
              />
            ),
          }}
        >
          {t('application_details.grant_ttl_tip')}
        </Trans>
      )}
    >
      <TextInput
        {...register('customClientMetadata.grantTtlInDays', {
          setValueAs: parseOptionalGrantTtlInput,
          validate: (value) => {
            if (value === undefined) {
              return true;
            }

            if (!Number.isInteger(value)) {
              return t('errors.should_be_an_integer');
            }

            return isValidGrantTtl(value) || grantTtlErrorMessage;
          },
        })}
        placeholder={String(defaultGrantTtlInDays)}
        error={errors.customClientMetadata?.grantTtlInDays?.message}
      />
      {noticeKey && (
        <InlineNotification className={styles.grantTtlNotice}>{t(noticeKey)}</InlineNotification>
      )}
    </FormField>
  );
}

type Props = {
  readonly data: ApplicationApiResponse;
};

function RefreshTokenSettings({ data: { type } }: Props) {
  const { register } = useFormContext<ApplicationForm>();
  const { t } = useTranslation(undefined, { keyPrefix: 'admin_console' });

  return (
    <FormCard
      title="application_details.refresh_token_settings"
      description="application_details.refresh_token_settings_description"
    >
      {[ApplicationType.Traditional, ApplicationType.SPA].includes(type) && (
        <FormField title="application_details.always_issue_refresh_token">
          <Switch
            label={t('application_details.always_issue_refresh_token_label')}
            {...register('customClientMetadata.alwaysIssueRefreshToken')}
          />
        </FormField>
      )}
      <FormField title="application_details.rotate_refresh_token">
        <Switch
          label={
            <Trans
              components={{
                a: (
                  <TextLink
                    href="https://docs.logto.io/docs/references/applications/#rotate-refresh-token"
                    targetBlank="noopener"
                  />
                ),
              }}
            >
              {t(
                [ApplicationType.Native, ApplicationType.SPA].includes(type)
                  ? 'application_details.rotate_refresh_token_label_for_public_clients'
                  : 'application_details.rotate_refresh_token_label'
              )}
            </Trans>
          }
          {...register('customClientMetadata.rotateRefreshToken')}
        />
      </FormField>
      <RefreshTokenTtlField<ApplicationForm>
        name="customClientMetadata.refreshTokenTtlInDays"
        tip={t('application_details.refresh_token_ttl_tip')}
      />
      {/* DEV: Customizable grant TTL per application */}
      {isDevFeaturesEnabled && <GrantTtlField applicationType={type} />}
    </FormCard>
  );
}

export default RefreshTokenSettings;

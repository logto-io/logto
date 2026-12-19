import {
  type ApplicationApiResponse,
  ApplicationType,
  customClientMetadataDefault,
  customClientMetadataGuard,
  defaultGrantTtlInDays,
} from '@logto/schemas';
import { useFormContext } from 'react-hook-form';
import { Trans, useTranslation } from 'react-i18next';

import FormCard from '@/components/FormCard';
import RefreshTokenTtlField from '@/components/RefreshTokenTtlField';
import { isDevFeaturesEnabled } from '@/consts/env';
import FormField from '@/ds-components/FormField';
import InlineNotification from '@/ds-components/InlineNotification';
import Switch from '@/ds-components/Switch';
import TextInput from '@/ds-components/TextInput';
import TextLink from '@/ds-components/TextLink';

import styles from './index.module.scss';
import { type ApplicationForm } from './utils';

const { minValue, maxValue } = customClientMetadataGuard.shape.grantTtlInDays._def.innerType;
const minGrantTtl = minValue ?? Number.NEGATIVE_INFINITY;
const maxGrantTtl = maxValue ?? Number.POSITIVE_INFINITY;

const isValidGrantTtl = (value: number | undefined): value is number =>
  value !== undefined && Number.isInteger(value) && value >= minGrantTtl && value <= maxGrantTtl;

export const parseOptionalGrantTtlInput = (rawValue: unknown): number | undefined => {
  if (rawValue === undefined || rawValue === null) {
    return;
  }

  if (typeof rawValue === 'number') {
    return rawValue;
  }

  if (typeof rawValue === 'string') {
    const trimmed = rawValue.trim();

    if (trimmed === '') {
      return;
    }

    return Number(trimmed);
  }

  return Number.NaN;
};

type GrantTtlNoticeKey =
  | 'application_details.grant_ttl_greater_than_refresh_token_ttl_spa'
  | 'application_details.grant_ttl_greater_than_refresh_token_ttl_no_rotation'
  | 'application_details.grant_ttl_less_than_refresh_token_ttl';

export const getGrantTtlNoticeKey = ({
  applicationType,
  grantTtlInDays,
  refreshTokenTtlInDays,
  rotateRefreshToken,
}: {
  applicationType: ApplicationType;
  grantTtlInDays: unknown;
  refreshTokenTtlInDays: unknown;
  rotateRefreshToken: boolean | undefined;
}): GrantTtlNoticeKey | undefined => {
  const parsedGrantTtl = parseOptionalGrantTtlInput(grantTtlInDays);

  if (!isValidGrantTtl(parsedGrantTtl)) {
    return;
  }

  const parsedRefreshTokenTtl = parseOptionalGrantTtlInput(refreshTokenTtlInDays);
  const effectiveRefreshTokenTtlInDays =
    parsedRefreshTokenTtl !== undefined && !Number.isNaN(parsedRefreshTokenTtl)
      ? parsedRefreshTokenTtl
      : customClientMetadataDefault.refreshTokenTtlInDays;

  if (parsedGrantTtl < effectiveRefreshTokenTtlInDays) {
    return 'application_details.grant_ttl_less_than_refresh_token_ttl';
  }

  if (parsedGrantTtl > effectiveRefreshTokenTtlInDays) {
    const isRotationEnabled = rotateRefreshToken ?? customClientMetadataDefault.rotateRefreshToken;

    if (!isRotationEnabled) {
      return 'application_details.grant_ttl_greater_than_refresh_token_ttl_no_rotation';
    }

    if (applicationType === ApplicationType.SPA) {
      return 'application_details.grant_ttl_greater_than_refresh_token_ttl_spa';
    }
  }
};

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
    <FormField title="application_details.grant_ttl" tip={t('application_details.grant_ttl_tip')}>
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

            if (value < minGrantTtl || value > maxGrantTtl) {
              return grantTtlErrorMessage;
            }

            return true;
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

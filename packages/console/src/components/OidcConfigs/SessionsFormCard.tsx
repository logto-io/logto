import { useFormContext } from 'react-hook-form';
import { useTranslation } from 'react-i18next';

import FormCard from '@/components/FormCard';
import FormField from '@/ds-components/FormField';
import TextInput from '@/ds-components/TextInput';

import { type OidcConfigFormData } from './types';
import { maxSessionTtlInDays, minSessionTtlInDays } from './use-session-config-form';

type Props = {
  readonly errorMessage?: string;
};

function SessionsFormCard({ errorMessage }: Props) {
  const { t } = useTranslation(undefined, { keyPrefix: 'admin_console' });
  const {
    register,
    getFieldState,
    formState: { errors, isSubmitting },
  } = useFormContext<OidcConfigFormData>();

  const ttlErrorMessage = t('errors.number_should_be_between_inclusive', {
    min: minSessionTtlInDays,
    max: maxSessionTtlInDays,
  });

  return (
    <FormCard
      title="oidc_configs.sessions_card_title"
      description="oidc_configs.sessions_card_description"
    >
      <FormField
        title="oidc_configs.session_max_ttl_in_days"
        tip={t('oidc_configs.session_max_ttl_in_days_tip')}
      >
        <TextInput
          {...register('session.ttlInDays', {
            valueAsNumber: true,
            validate: (value) => {
              // A valid sub-day TTL displays as zero and must not block saving other settings.
              if (!getFieldState('session.ttlInDays').isDirty) {
                return true;
              }

              if (!Number.isInteger(value)) {
                return t('errors.should_be_an_integer');
              }

              return (
                (value >= minSessionTtlInDays && value <= maxSessionTtlInDays) || ttlErrorMessage
              );
            },
          })}
          disabled={isSubmitting}
          placeholder="14"
          error={errors.session?.ttlInDays?.message ?? errorMessage}
        />
      </FormField>
    </FormCard>
  );
}

export default SessionsFormCard;

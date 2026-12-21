import { useFormContext } from 'react-hook-form';
import { useTranslation } from 'react-i18next';

import FormCard from '@/components/FormCard';
import FormField from '@/ds-components/FormField';
import Switch from '@/ds-components/Switch';

import { type OidcConfigFormData } from './types';

function ConformanceFormCard() {
  const { t } = useTranslation(undefined, { keyPrefix: 'admin_console.oidc_configs' });
  const {
    register,
    formState: { isSubmitting },
  } = useFormContext<OidcConfigFormData>();

  return (
    <FormCard
      title="oidc_configs.conformance_card_title"
      description="oidc_configs.conformance_card_description"
    >
      <FormField title="oidc_configs.updated_at_in_seconds">
        <Switch
          {...register('oidcConformance.updatedAtInSeconds')}
          aria-label={t('updated_at_in_seconds')}
          description="oidc_configs.updated_at_in_seconds_description"
          disabled={isSubmitting}
        />
      </FormField>
    </FormCard>
  );
}

export default ConformanceFormCard;

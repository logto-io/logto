import { useEffect } from 'react';
import { FormProvider, useForm } from 'react-hook-form';
import { toast } from 'react-hot-toast';
import { useTranslation } from 'react-i18next';

import DetailsForm from '@/components/DetailsForm';
import UnsavedChangesAlertModal from '@/components/UnsavedChangesAlertModal';
import { isDevFeaturesEnabled } from '@/consts/env';
import { trySubmitSafe } from '@/utils/form';

import ConformanceFormCard from './ConformanceFormCard';
import SessionsFormCard from './SessionsFormCard';
import SigningKeysFormCard from './SigningKeysFormCard';
import { type OidcConfigFormData } from './types';

type Props = {
  readonly data: OidcConfigFormData;
  readonly onSaveSession: (session: OidcConfigFormData['session']) => Promise<number>;
  readonly onSaveConformance: (config: OidcConfigFormData['oidcConformance']) => Promise<boolean>;
};

function OidcConfigsForm({ data, onSaveSession, onSaveConformance }: Props) {
  const { t } = useTranslation(undefined, { keyPrefix: 'admin_console' });
  const formMethods = useForm<OidcConfigFormData>({ defaultValues: data });
  const {
    handleSubmit,
    reset,
    resetField,
    formState: { dirtyFields, isDirty, isSubmitting },
  } = formMethods;

  useEffect(() => {
    if (!isDirty && !isSubmitting) {
      reset(data);
    }
  }, [data, isDirty, isSubmitting, reset]);

  const onSubmit = handleSubmit(
    trySubmitSafe(async (formData) => {
      if (isSubmitting) {
        return;
      }

      // Each PATCH can succeed independently. Only mark the saved field as clean.
      if (dirtyFields.session?.ttlInDays) {
        const ttlInDays = await onSaveSession(formData.session);
        resetField('session.ttlInDays', { defaultValue: ttlInDays });
      }
      // DEV: OIDC conformance
      if (isDevFeaturesEnabled && dirtyFields.oidcConformance?.updatedAtInSeconds) {
        const updatedAtInSeconds = await onSaveConformance(formData.oidcConformance);
        resetField('oidcConformance.updatedAtInSeconds', { defaultValue: updatedAtInSeconds });
      }
      toast.success(t('general.saved'));
    })
  );

  return (
    <FormProvider {...formMethods}>
      <DetailsForm
        isDirty={isDirty}
        isSubmitting={isSubmitting}
        onSubmit={onSubmit}
        onDiscard={reset}
      >
        <SessionsFormCard />
        <SigningKeysFormCard />
        {/* DEV: OIDC conformance */}
        {isDevFeaturesEnabled && <ConformanceFormCard />}
      </DetailsForm>
      <UnsavedChangesAlertModal hasUnsavedChanges={isDirty} />
    </FormProvider>
  );
}

export default OidcConfigsForm;

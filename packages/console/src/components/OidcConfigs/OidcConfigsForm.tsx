import { type DemoAppsConfig } from '@logto/schemas';
import { useEffect } from 'react';
import { FormProvider, useForm } from 'react-hook-form';
import { toast } from 'react-hot-toast';
import { useTranslation } from 'react-i18next';

import DetailsForm from '@/components/DetailsForm';
import UnsavedChangesAlertModal from '@/components/UnsavedChangesAlertModal';
import { trySubmitSafe } from '@/utils/form';

import ConformanceFormCard from './ConformanceFormCard';
import DemoAppsFormCard from './DemoAppsFormCard';
import SessionsFormCard from './SessionsFormCard';
import SigningKeysFormCard from './SigningKeysFormCard';
import { type OidcConfigFormData } from './types';

type Props = {
  readonly data: OidcConfigFormData;
  readonly onSaveDemoApps: (config: DemoAppsConfig) => Promise<boolean>;
  readonly onSaveSession: (session: OidcConfigFormData['session']) => Promise<number>;
  readonly onSaveConformance: (config: OidcConfigFormData['oidcConformance']) => Promise<boolean>;
};

function OidcConfigsForm({ data, onSaveSession, onSaveConformance, onSaveDemoApps }: Props) {
  const { t } = useTranslation(undefined, { keyPrefix: 'admin_console' });
  const formMethods = useForm<OidcConfigFormData>({ defaultValues: data });
  const {
    getFieldState,
    handleSubmit,
    reset,
    resetField,
    formState: { defaultValues, isDirty, isSubmitting },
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

      // Each request can succeed independently. Only mark the saved field as clean.
      if (getFieldState('session.ttlInDays').isDirty) {
        const ttlInDays = await onSaveSession(formData.session);
        resetField('session.ttlInDays', { defaultValue: ttlInDays });
      }
      if (getFieldState('oidcConformance.updatedAtInSeconds').isDirty) {
        const updatedAtInSeconds = await onSaveConformance(formData.oidcConformance);
        resetField('oidcConformance.updatedAtInSeconds', { defaultValue: updatedAtInSeconds });
      }
      if (formData.demoApps && getFieldState('demoApps.enabled').isDirty) {
        const enabled = await onSaveDemoApps(formData.demoApps);
        resetField('demoApps.enabled', { defaultValue: enabled });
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
        <ConformanceFormCard />
        {defaultValues?.demoApps && <DemoAppsFormCard />}
      </DetailsForm>
      <UnsavedChangesAlertModal hasUnsavedChanges={isDirty} />
    </FormProvider>
  );
}

export default OidcConfigsForm;

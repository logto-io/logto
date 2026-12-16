import { FormProvider, useForm } from 'react-hook-form';
import { toast } from 'react-hot-toast';
import { useTranslation } from 'react-i18next';

import DetailsForm from '@/components/DetailsForm';
import { isCloud } from '@/consts/env';
import InlineNotification from '@/ds-components/InlineNotification';
import useUserPreferences from '@/hooks/use-user-preferences';
import { trySubmitSafe } from '@/utils/form';

import ConformanceFormCard from './ConformanceFormCard';
import SessionsFormCard from './SessionsFormCard';
import SigningKeysFormCard from './SigningKeysFormCard';
import styles from './index.module.scss';
import { type OidcConfigFormData } from './types';
import useConformanceConfigForm from './use-conformance-config-form';
import useSessionConfigForm from './use-session-config-form';

function OidcConfigs() {
  const { t } = useTranslation(undefined, { keyPrefix: 'admin_console' });
  const {
    data: userPreferences,
    isLoading: isLoadingUserPreferences,
    update,
  } = useUserPreferences();
  const cloudOidcPrivateKeyRotationNoticeAcknowledged = Boolean(
    userPreferences.cloudOidcPrivateKeyRotationNoticeAcknowledged
  );
  const formMethods = useForm<OidcConfigFormData>();
  const session = useSessionConfigForm(formMethods);
  const conformance = useConformanceConfigForm(formMethods);

  const {
    handleSubmit,
    reset,
    formState: { isSubmitting },
  } = formMethods;

  const onSubmit = handleSubmit(
    trySubmitSafe(async (formData) => {
      if (isSubmitting) {
        return;
      }

      if (session.isDirty) {
        await session.save(formData.session);
      }
      if (conformance.isDirty) {
        await conformance.save(formData.oidcConformance);
      }
      toast.success(t('general.saved'));
    })
  );

  return (
    <div className={styles.container}>
      {isCloud && !isLoadingUserPreferences && !cloudOidcPrivateKeyRotationNoticeAcknowledged && (
        <InlineNotification
          action="general.got_it"
          onClick={() => {
            void update({ cloudOidcPrivateKeyRotationNoticeAcknowledged: true });
          }}
        >
          {t('oidc_configs.cloud_private_key_rotation_notice')}
        </InlineNotification>
      )}
      <FormProvider {...formMethods}>
        <DetailsForm
          isDirty={session.isDirty || conformance.isDirty}
          isSubmitting={isSubmitting}
          onSubmit={onSubmit}
          onDiscard={reset}
        >
          <SessionsFormCard errorMessage={session.errorMessage} />
          <SigningKeysFormCard />
          <ConformanceFormCard
            isDisabled={conformance.isLoading || isSubmitting}
            errorMessage={conformance.errorMessage}
          />
        </DetailsForm>
      </FormProvider>
    </div>
  );
}

export default OidcConfigs;

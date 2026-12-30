import {
  type CimdConfig,
  customClientMetadataDefault,
  type SnakeCaseOidcConfig,
} from '@logto/schemas';
import { FormProvider, useForm } from 'react-hook-form';
import { toast } from 'react-hot-toast';
import { useTranslation } from 'react-i18next';
import { useSWRConfig } from 'swr';

import DetailsForm from '@/components/DetailsForm';
import UnsavedChangesAlertModal from '@/components/UnsavedChangesAlertModal';
import { isDevFeaturesEnabled } from '@/consts/env';
import useApi from '@/hooks/use-api';
import { cimdConfigEndpoint } from '@/hooks/use-dynamic-app';
import { trySubmitSafe } from '@/utils/form';

import ClientCompatibility from './ClientCompatibility';
import EndpointsAndCredentials from './EndpointsAndCredentials';
import RefreshTokenSettings from './RefreshTokenSettings';
import Settings from './Settings';
import { type SettingsFormData } from './types';

type Props = {
  readonly data: CimdConfig;
  readonly oidcConfig: SnakeCaseOidcConfig;
};

const toFormData = ({
  addConsentPromptForOfflineAccess,
  ignoreUnavailableUserScopes,
  refreshTokenTtlInDays,
}: CimdConfig): SettingsFormData => ({
  addConsentPromptForOfflineAccess: addConsentPromptForOfflineAccess ?? false,
  ignoreUnavailableUserScopes: ignoreUnavailableUserScopes ?? false,
  refreshTokenTtlInDays: refreshTokenTtlInDays ?? customClientMetadataDefault.refreshTokenTtlInDays,
});

function SettingsForm({ data, oidcConfig }: Props) {
  const { t } = useTranslation(undefined, { keyPrefix: 'admin_console' });
  const api = useApi();
  const { mutate } = useSWRConfig();

  const formMethods = useForm<SettingsFormData>({ defaultValues: toFormData(data) });
  const {
    handleSubmit,
    reset,
    formState: { isDirty, isSubmitting },
  } = formMethods;

  const onSubmit = handleSubmit(
    trySubmitSafe(async ({ ignoreUnavailableUserScopes, ...formData }) => {
      const updated = await api
        .patch(cimdConfigEndpoint, {
          // DEV: Ignore unavailable user scopes
          json: isDevFeaturesEnabled ? { ...formData, ignoreUnavailableUserScopes } : formData,
        })
        .json<CimdConfig>();

      reset(toFormData(updated));
      void mutate(cimdConfigEndpoint, updated, { revalidate: false });
      toast.success(t('general.saved'));
    })
  );

  return (
    <>
      <FormProvider {...formMethods}>
        <DetailsForm
          isDirty={isDirty}
          isSubmitting={isSubmitting}
          onDiscard={reset}
          onSubmit={onSubmit}
        >
          <Settings />
          <EndpointsAndCredentials oidcConfig={oidcConfig} />
          <RefreshTokenSettings />
          <ClientCompatibility />
        </DetailsForm>
      </FormProvider>
      <UnsavedChangesAlertModal hasUnsavedChanges={isDirty} onConfirm={reset} />
    </>
  );
}

export default SettingsForm;

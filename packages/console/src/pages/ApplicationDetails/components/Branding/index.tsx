import { generateDarkColor } from '@logto/core-kit';
import {
  Theme,
  defaultPrimaryColor,
  type ApplicationApiResponse,
  type ApplicationSignInExperience,
} from '@logto/schemas';
import { useCallback, useEffect } from 'react';
import { useForm, FormProvider, useFormContext } from 'react-hook-form';
import { toast } from 'react-hot-toast';
import { useTranslation } from 'react-i18next';
import { useSWRConfig } from 'swr';

import DetailsForm from '@/components/DetailsForm';
import FormCard, { FormCardSkeleton } from '@/components/FormCard';
import ImageInputs, { type ImageField, themeToLogoName } from '@/components/ImageInputs';
import RequestDataError from '@/components/RequestDataError';
import TermsAndPrivacyFields from '@/components/TermsAndPrivacyFields';
import UnsavedChangesAlertModal from '@/components/UnsavedChangesAlertModal';
import { appSpecificBrandingLink, logtoThirdPartyAppBrandingLink } from '@/consts';
import { isDevFeaturesEnabled } from '@/consts/env';
import FormField from '@/ds-components/FormField';
import InlineNotification from '@/ds-components/InlineNotification';
import Switch from '@/ds-components/Switch';
import TextInput from '@/ds-components/TextInput';
import useApi from '@/hooks/use-api';
import useDocumentationUrl from '@/hooks/use-documentation-url';
import { type ApplicationWithBranding } from '@/types/applications';
import { emptyBranding } from '@/types/sign-in-experience';
import { trySubmitSafe } from '@/utils/form';

import NonThirdPartyBrandingForm from './NonThirdPartyBrandingForm';
import useApplicationSignInExperienceSWR from './use-application-sign-in-experience-swr';
import useSignInExperienceSWR from './use-sign-in-experience-swr';
import {
  type ApplicationSignInExperienceForm,
  formatFormToSubmitData,
  getInitialApplicationColor,
  hasAppLevelOverrides,
  isMissingAppLevelOverrides,
} from './utils';

type Props = {
  readonly application: ApplicationApiResponse;
  readonly isActive: boolean; // Support for conditional render UnsavedChangesAlertModal component
};

type BrandingCardFieldsProps = {
  readonly application: ApplicationApiResponse;
  readonly isAppLevelSieEnabled: boolean;
};

function BrandingCardFields({ application, isAppLevelSieEnabled }: BrandingCardFieldsProps) {
  const {
    register,
    control,
    formState: { errors },
  } = useFormContext<ApplicationSignInExperienceForm>();

  if (application.isThirdParty) {
    return (
      <>
        <FormField title="application_details.branding.display_name">
          <TextInput {...register('displayName')} placeholder={application.name} />
        </FormField>
        <ImageInputs
          uploadTitle="application_details.branding.app_logo"
          control={control}
          register={register}
          fields={Object.values(Theme).map(
            (theme): ImageField<ApplicationSignInExperienceForm> => ({
              name: `branding.${themeToLogoName[theme]}`,
              error: errors.branding?.[themeToLogoName[theme]],
              type: 'app_logo',
              theme,
            })
          )}
        />
      </>
    );
  }

  // App-level terms configuration is still in development.
  if (isDevFeaturesEnabled) {
    return <NonThirdPartyBrandingForm />;
  }

  return (
    <>
      <FormField title="application_details.branding.app_level_sie">
        <Switch
          description="application_details.branding.app_level_sie_switch"
          {...register('isAppLevelSieEnabled')}
        />
      </FormField>
      {isAppLevelSieEnabled && <NonThirdPartyBrandingForm />}
    </>
  );
}

function Branding({ application, isActive }: Props) {
  const { t } = useTranslation(undefined, { keyPrefix: 'admin_console' });
  const { getDocumentationUrl } = useDocumentationUrl();

  const formMethods = useForm<ApplicationSignInExperienceForm>({
    defaultValues: {
      tenantId: application.tenantId,
      applicationId: application.id,
      isAppLevelSieEnabled: application.isThirdParty,
      branding: emptyBranding,
      color: {},
    },
  });

  const {
    handleSubmit,
    register,
    reset,
    watch,
    setValue,
    formState: { isDirty, isSubmitting },
  } = formMethods;

  const api = useApi();
  const { mutate: mutateGlobal } = useSWRConfig();

  const { data, error, mutate } = useApplicationSignInExperienceSWR(application.id);
  const { data: sieData, error: sieError, mutate: sieMutate } = useSignInExperienceSWR();

  const isApplicationSieLoading = !data && !error;
  const isSieLoading = !sieData && !sieError;
  const isLoading = isApplicationSieLoading || isSieLoading;
  const formData = watch();
  const { isAppLevelSieEnabled, color } = formData;
  const isMissingOverrides = isMissingAppLevelOverrides(
    formData,
    application.isThirdParty,
    sieData?.color
  );

  const onSubmit = handleSubmit(
    trySubmitSafe(async (data) => {
      if (isSubmitting) {
        return;
      }

      const response = await api
        .put(`api/applications/${application.id}/sign-in-experience`, {
          json: formatFormToSubmitData(data, application.isThirdParty, sieData?.color),
        })
        .json<ApplicationSignInExperience>();

      void mutate(response);

      // DEV: Application list icons
      if (isDevFeaturesEnabled) {
        // The list is unmounted during edits, so revalidation alone leaves the old icon cached.
        void mutateGlobal<[ApplicationWithBranding[], number, boolean?]>(
          (key) =>
            typeof key === 'string' &&
            key.startsWith('api/applications?') &&
            new URLSearchParams(key.split('?')[1]).get('includeBranding') === 'true',
          (page) => {
            if (!page) {
              return;
            }

            const [applications, ...pagination] = page;
            return [
              applications.map((app) =>
                // Core can omit branding even if the Console requested it.
                app.id === application.id && app.branding !== undefined
                  ? { ...app, branding: response.branding }
                  : app
              ),
              ...pagination,
            ];
          }
        );
      }

      toast.success(t('general.saved'));
    })
  );

  const onRetryFetch = useCallback(() => {
    void mutate();
    void sieMutate();
  }, [mutate, sieMutate]);

  useEffect(() => {
    if (!data) {
      return;
    }

    reset({
      ...data,
      branding: { ...emptyBranding, ...data.branding },
      isAppLevelSieEnabled: application.isThirdParty || hasAppLevelOverrides(data),
    });
  }, [application.isThirdParty, data, reset]);

  // When enabling the app-level sign-in experience for the first time, seed the color fields with
  // the current tenant colors so a terms-only override does not replace the omni brand color.
  useEffect(() => {
    if (!isAppLevelSieEnabled || Object.values(color).some(Boolean)) {
      return;
    }

    // App-level terms configuration is still in development.
    if (isDevFeaturesEnabled) {
      if (sieData) {
        setValue('color', getInitialApplicationColor(sieData.color));
      }

      return;
    }

    setValue('color', {
      primaryColor: defaultPrimaryColor,
      darkPrimaryColor: generateDarkColor(defaultPrimaryColor),
    });
  }, [color, isAppLevelSieEnabled, setValue, sieData]);

  if (isLoading) {
    return <FormCardSkeleton />;
  }

  if (error && error.status !== 404) {
    return <RequestDataError error={error} onRetry={onRetryFetch} />;
  }

  return (
    <>
      <FormProvider {...formMethods}>
        <DetailsForm
          isDirty={isDirty}
          isSubmitting={isSubmitting}
          isSubmitDisabled={isMissingOverrides}
          onDiscard={reset}
          onSubmit={onSubmit}
        >
          {/* App-level terms configuration is still in development. */}
          {isDevFeaturesEnabled && !application.isThirdParty && (
            <FormCard title="application_details.branding.app_level_sie">
              <Switch
                description="application_details.branding.app_level_sie_switch_with_terms"
                {...register('isAppLevelSieEnabled')}
              />
              {isMissingOverrides && (
                <InlineNotification>
                  {t('application_details.branding.app_level_sie_no_overrides')}
                </InlineNotification>
              )}
            </FormCard>
          )}
          {/* App-level terms configuration is still in development. */}
          {(application.isThirdParty || !isDevFeaturesEnabled || isAppLevelSieEnabled) && (
            <FormCard
              title="application_details.branding.name"
              description={`application_details.branding.${
                application.isThirdParty ? 'description_third_party' : 'description'
              }`}
              learnMoreLink={{
                href: getDocumentationUrl(
                  application.isThirdParty
                    ? logtoThirdPartyAppBrandingLink
                    : appSpecificBrandingLink
                ),
                targetBlank: 'noopener',
              }}
            >
              <BrandingCardFields
                application={application}
                isAppLevelSieEnabled={isAppLevelSieEnabled}
              />
            </FormCard>
          )}
          {application.isThirdParty && (
            <FormCard
              title="application_details.branding.more_info"
              description="application_details.branding.more_info_description"
            >
              <TermsAndPrivacyFields
                termsOfUseTitle="application_details.branding.terms_of_use_url"
                privacyPolicyTitle="application_details.branding.privacy_policy_url"
                termsOfUsePlaceholder="https://"
                privacyPolicyPlaceholder="https://"
              />
            </FormCard>
          )}
          {/* App-level terms configuration is still in development. */}
          {!application.isThirdParty && isDevFeaturesEnabled && isAppLevelSieEnabled && (
            <FormCard
              title="application_details.branding.terms_and_privacy"
              description="application_details.branding.terms_and_privacy_description"
            >
              <TermsAndPrivacyFields
                isAgreeToTermsPolicyEnabled
                isInheritOptionEnabled
                agreeToTermsPolicyDescription="application_details.branding.agree_to_terms_policy_description"
                termsOfUseTitle="application_details.branding.terms_of_use_url"
                privacyPolicyTitle="application_details.branding.privacy_policy_url"
              />
            </FormCard>
          )}
        </DetailsForm>
      </FormProvider>
      {isActive && <UnsavedChangesAlertModal hasUnsavedChanges={isDirty} onConfirm={reset} />}
    </>
  );
}

export default Branding;

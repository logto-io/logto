import { AgreeToTermsPolicy } from '@logto/schemas';
import { Controller, useFormContext } from 'react-hook-form';
import { useTranslation } from 'react-i18next';

import DynamicT from '@/ds-components/DynamicT';
import FormField from '@/ds-components/FormField';
import Select, { type Option } from '@/ds-components/Select';
import TextInput from '@/ds-components/TextInput';
import { uriValidator } from '@/utils/validator';

import { type ApplicationSignInExperienceForm } from './utils';

const useOmniSignInExperienceValue = 'use-omni-sign-in-experience';

const agreeToTermsPolicyOptions: Array<
  Option<AgreeToTermsPolicy | typeof useOmniSignInExperienceValue>
> = [
  {
    value: useOmniSignInExperienceValue,
    title: <DynamicT forKey="application_details.branding.use_omni_agree_to_terms_policy" />,
  },
  {
    value: AgreeToTermsPolicy.Automatic,
    title: <DynamicT forKey="sign_in_exp.content.terms_of_use.agree_policies.automatic" />,
  },
  {
    value: AgreeToTermsPolicy.ManualRegistrationOnly,
    title: (
      <DynamicT forKey="sign_in_exp.content.terms_of_use.agree_policies.manual_registration_only" />
    ),
  },
  {
    value: AgreeToTermsPolicy.Manual,
    title: <DynamicT forKey="sign_in_exp.content.terms_of_use.agree_policies.manual" />,
  },
];

type Props = {
  readonly isAgreeToTermsPolicyEnabled?: boolean;
};

function TermsLinksFields({ isAgreeToTermsPolicyEnabled }: Props) {
  const { t } = useTranslation(undefined, { keyPrefix: 'admin_console' });
  const {
    register,
    control,
    formState: { errors },
  } = useFormContext<ApplicationSignInExperienceForm>();

  return (
    <>
      <FormField title="application_details.branding.terms_of_use_url">
        <TextInput
          {...register('termsOfUseUrl', {
            validate: (value) => !value || uriValidator(value) || t('errors.invalid_uri_format'),
          })}
          error={errors.termsOfUseUrl?.message}
          placeholder="https://"
        />
      </FormField>
      <FormField title="application_details.branding.privacy_policy_url">
        <TextInput
          {...register('privacyPolicyUrl', {
            validate: (value) => !value || uriValidator(value) || t('errors.invalid_uri_format'),
          })}
          error={errors.privacyPolicyUrl?.message}
          placeholder="https://"
        />
      </FormField>
      {isAgreeToTermsPolicyEnabled && (
        <FormField title="sign_in_exp.content.terms_of_use.agree_to_terms">
          <Controller
            name="agreeToTermsPolicy"
            control={control}
            render={({ field: { onChange, value } }) => (
              <Select
                options={agreeToTermsPolicyOptions}
                value={value ?? useOmniSignInExperienceValue}
                onChange={(value) => {
                  onChange(
                    value === undefined || value === useOmniSignInExperienceValue ? null : value
                  );
                }}
              />
            )}
          />
        </FormField>
      )}
    </>
  );
}

export default TermsLinksFields;

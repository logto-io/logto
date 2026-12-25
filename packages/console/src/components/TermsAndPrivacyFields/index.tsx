import { type AdminConsoleKey } from '@logto/phrases';
import { AgreeToTermsPolicy } from '@logto/schemas';
import { type Optional } from '@silverhand/essentials';
import type { ReactNode } from 'react';
import { Controller, useFormContext } from 'react-hook-form';
import { useTranslation } from 'react-i18next';

import DynamicT from '@/ds-components/DynamicT';
import FormField from '@/ds-components/FormField';
import Select, { type Option } from '@/ds-components/Select';
import TextInput from '@/ds-components/TextInput';
import { uriValidator } from '@/utils/validator';

type TermsAndPrivacyForm = {
  termsOfUseUrl?: Optional<string>;
  privacyPolicyUrl?: Optional<string>;
  agreeToTermsPolicy?: Optional<AgreeToTermsPolicy>;
};

const useOmniSignInExperienceValue = 'use-omni-sign-in-experience';

const agreeToTermsPolicyOptions: Array<
  Option<AgreeToTermsPolicy | typeof useOmniSignInExperienceValue>
> = [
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

const inheritAgreeToTermsPolicyOptions: Array<
  Option<AgreeToTermsPolicy | typeof useOmniSignInExperienceValue>
> = [
  {
    value: useOmniSignInExperienceValue,
    title: <DynamicT forKey="application_details.branding.use_omni_agree_to_terms_policy" />,
  },
  ...agreeToTermsPolicyOptions,
];

type Props = {
  readonly children?: ReactNode;
  readonly termsOfUseTitle?: AdminConsoleKey;
  readonly privacyPolicyTitle?: AdminConsoleKey;
  readonly termsOfUsePlaceholder?: string;
  readonly privacyPolicyPlaceholder?: string;
  readonly isAgreeToTermsPolicyEnabled?: boolean;
  readonly isInheritOptionEnabled?: boolean;
  readonly agreeToTermsPolicyDescription?: AdminConsoleKey;
};

function TermsAndPrivacyFields({
  children,
  termsOfUseTitle = 'sign_in_exp.content.terms_of_use.terms_of_use',
  privacyPolicyTitle = 'sign_in_exp.content.terms_of_use.privacy_policy',
  termsOfUsePlaceholder,
  privacyPolicyPlaceholder,
  isAgreeToTermsPolicyEnabled = false,
  isInheritOptionEnabled = false,
  agreeToTermsPolicyDescription,
}: Props) {
  const { t } = useTranslation(undefined, { keyPrefix: 'admin_console' });
  const {
    register,
    control,
    formState: { errors },
  } = useFormContext<TermsAndPrivacyForm>();

  return (
    <>
      <FormField title={termsOfUseTitle}>
        <TextInput
          {...register('termsOfUseUrl', {
            validate: (value) => !value || uriValidator(value) || t('errors.invalid_uri_format'),
          })}
          error={errors.termsOfUseUrl?.message}
          placeholder={
            termsOfUsePlaceholder ?? t('sign_in_exp.content.terms_of_use.terms_of_use_placeholder')
          }
        />
      </FormField>
      <FormField title={privacyPolicyTitle}>
        <TextInput
          {...register('privacyPolicyUrl', {
            validate: (value) => !value || uriValidator(value) || t('errors.invalid_uri_format'),
          })}
          error={errors.privacyPolicyUrl?.message}
          placeholder={
            privacyPolicyPlaceholder ??
            t('sign_in_exp.content.terms_of_use.privacy_policy_placeholder')
          }
        />
      </FormField>
      {children}
      {isAgreeToTermsPolicyEnabled && (
        <FormField
          title="sign_in_exp.content.terms_of_use.agree_to_terms"
          description={agreeToTermsPolicyDescription}
        >
          <Controller
            name="agreeToTermsPolicy"
            control={control}
            rules={isInheritOptionEnabled ? undefined : { required: true }}
            render={({ field: { onChange, value } }) => (
              <Select
                options={
                  isInheritOptionEnabled
                    ? inheritAgreeToTermsPolicyOptions
                    : agreeToTermsPolicyOptions
                }
                value={value ?? (isInheritOptionEnabled ? useOmniSignInExperienceValue : undefined)}
                onChange={(value) => {
                  if (isInheritOptionEnabled) {
                    onChange(
                      value === undefined || value === useOmniSignInExperienceValue ? null : value
                    );
                    return;
                  }

                  onChange(value);
                }}
              />
            )}
          />
        </FormField>
      )}
    </>
  );
}

export default TermsAndPrivacyFields;

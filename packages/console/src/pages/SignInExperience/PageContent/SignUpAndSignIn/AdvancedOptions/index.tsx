import { type SignInExperience } from '@logto/schemas';
import { useFormContext } from 'react-hook-form';
import { useTranslation } from 'react-i18next';

import { isDevFeaturesEnabled } from '@/consts/env';
import Card from '@/ds-components/Card';
import FormField from '@/ds-components/FormField';
import Switch from '@/ds-components/Switch';
import TextInput from '@/ds-components/TextInput';
import TextLink from '@/ds-components/TextLink';
import { uriValidator } from '@/utils/validator';

import type { SignInExperienceForm } from '../../../types';
import FormSectionTitle from '../../components/FormSectionTitle';
import UsernamePolicy from '../UsernamePolicy';

import styles from './index.module.scss';

type Props = {
  readonly signInExperience: SignInExperience;
};

function AdvancedOptions({ signInExperience }: Props) {
  const { t } = useTranslation(undefined, {
    keyPrefix: 'admin_console',
  });
  const {
    register,
    formState: { errors },
  } = useFormContext<SignInExperienceForm>();

  return (
    <Card>
      <FormSectionTitle title="sign_up_and_sign_in.advanced_options.title" />
      <FormField title="sign_in_exp.sign_up_and_sign_in.advanced_options.enable_single_sign_on">
        <Switch
          {...register('singleSignOnEnabled')}
          label={t(
            'sign_in_exp.sign_up_and_sign_in.advanced_options.enable_single_sign_on_description'
          )}
        />
      </FormField>
      <div className={styles.setUpHint}>
        {t('sign_in_exp.sign_up_and_sign_in.advanced_options.single_sign_on_hint.prefix')}
        <TextLink to="/enterprise-sso" className={styles.setup}>
          {t('sign_in_exp.sign_up_and_sign_in.advanced_options.single_sign_on_hint.link')}
        </TextLink>
        {t('sign_in_exp.sign_up_and_sign_in.advanced_options.single_sign_on_hint.suffix')}
      </div>
      <FormField title="sign_in_exp.sign_up_and_sign_in.advanced_options.show_sso_branding_before_email_match">
        <Switch
          {...register('ssoBrandingBeforeEmailMatch')}
          aria-label={t(
            'sign_in_exp.sign_up_and_sign_in.advanced_options.show_sso_branding_before_email_match'
          )}
          label={t(
            'sign_in_exp.sign_up_and_sign_in.advanced_options.show_sso_branding_before_email_match_description'
          )}
        />
      </FormField>
      {/* Last sign-in method */}
      {isDevFeaturesEnabled && (
        <FormField title="sign_in_exp.sign_up_and_sign_in.advanced_options.show_last_sign_in_method">
          <Switch
            {...register('showLastSignInMethod')}
            aria-label={t(
              'sign_in_exp.sign_up_and_sign_in.advanced_options.show_last_sign_in_method'
            )}
            label={t(
              'sign_in_exp.sign_up_and_sign_in.advanced_options.show_last_sign_in_method_description'
            )}
          />
        </FormField>
      )}
      <FormField title="sign_in_exp.sign_up_and_sign_in.advanced_options.enable_user_registration">
        <Switch
          {...register('createAccountEnabled')}
          label={t(
            'sign_in_exp.sign_up_and_sign_in.advanced_options.enable_user_registration_description'
          )}
        />
      </FormField>
      <UsernamePolicy signInExperience={signInExperience} />
      <FormField
        title="sign_in_exp.sign_up_and_sign_in.advanced_options.unknown_session_redirect_url"
        tip={t('sign_in_exp.sign_up_and_sign_in.advanced_options.unknown_session_redirect_url_tip')}
      >
        <TextInput
          {...register('unknownSessionRedirectUrl', {
            validate: (value) => !value || uriValidator(value) || t('errors.invalid_uri_format'),
          })}
          error={errors.unknownSessionRedirectUrl?.message}
          placeholder="https://"
        />
      </FormField>
    </Card>
  );
}

export default AdvancedOptions;

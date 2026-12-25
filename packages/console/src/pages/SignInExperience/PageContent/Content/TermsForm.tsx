import { useFormContext } from 'react-hook-form';
import { Trans, useTranslation } from 'react-i18next';

import LearnMore from '@/components/LearnMore';
import TermsAndPrivacyFields from '@/components/TermsAndPrivacyFields';
import { termsAndPrivacy } from '@/consts';
import { isDevFeaturesEnabled } from '@/consts/env';
import Card from '@/ds-components/Card';
import FormField from '@/ds-components/FormField';
import Switch from '@/ds-components/Switch';

import type { SignInExperienceForm } from '../../types';
import FormFieldDescription from '../components/FormFieldDescription';
import FormSectionTitle from '../components/FormSectionTitle';

function TermsForm() {
  const { register } = useFormContext<SignInExperienceForm>();
  const { t } = useTranslation(undefined, { keyPrefix: 'admin_console' });

  return (
    <Card>
      <FormSectionTitle title="content.terms_of_use.title" />
      <FormFieldDescription learnMoreLink={{ href: termsAndPrivacy }}>
        {t('sign_in_exp.content.terms_of_use.description')}
      </FormFieldDescription>
      <TermsAndPrivacyFields isAgreeToTermsPolicyEnabled>
        {/* Localized terms of use and privacy policy links. */}
        {isDevFeaturesEnabled && (
          <FormField title="sign_in_exp.content.terms_of_use.append_ui_locales">
            <Switch
              {...register('languageInfo.appendUiLocalesToTermsUrls')}
              aria-label={t('sign_in_exp.content.terms_of_use.append_ui_locales')}
              description={
                <>
                  <Trans
                    i18nKey="admin_console.sign_in_exp.content.terms_of_use.append_ui_locales_description"
                    components={{ code: <code /> }}
                  />
                  <LearnMore href={`${termsAndPrivacy}#localized-terms-and-privacy`} />
                </>
              }
            />
          </FormField>
        )}
      </TermsAndPrivacyFields>
    </Card>
  );
}

export default TermsForm;

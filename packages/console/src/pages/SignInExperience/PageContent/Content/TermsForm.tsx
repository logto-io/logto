import { useTranslation } from 'react-i18next';

import TermsAndPrivacyFields from '@/components/TermsAndPrivacyFields';
import { termsAndPrivacy } from '@/consts';
import Card from '@/ds-components/Card';

import FormFieldDescription from '../components/FormFieldDescription';
import FormSectionTitle from '../components/FormSectionTitle';

function TermsForm() {
  const { t } = useTranslation(undefined, { keyPrefix: 'admin_console' });

  return (
    <Card>
      <FormSectionTitle title="content.terms_of_use.title" />
      <FormFieldDescription learnMoreLink={{ href: termsAndPrivacy }}>
        {t('sign_in_exp.content.terms_of_use.description')}
      </FormFieldDescription>
      <TermsAndPrivacyFields isAgreeToTermsPolicyEnabled isAgreeToTermsPolicyRequired />
    </Card>
  );
}

export default TermsForm;

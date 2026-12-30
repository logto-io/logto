import { Trans, useTranslation } from 'react-i18next';

import TermsLinks from '@/components/TermsLinks';
import useTermsUrls from '@/hooks/use-terms-urls';

// Used by useTerms hook to display the terms and privacy policy confirmation modal
// This component should be used as the ModalContent prop in the useConfirmModal hook
const TermsAndPrivacyConfirmModalContent = () => {
  const { termsOfUseUrl, privacyPolicyUrl } = useTermsUrls();

  const { t } = useTranslation();

  return (
    <Trans
      components={{
        link: (
          <TermsLinks
            inline
            linkType="primary"
            termsOfUseUrl={termsOfUseUrl}
            privacyPolicyUrl={privacyPolicyUrl}
          />
        ),
      }}
    >
      {t('description.agree_with_terms_modal')}
    </Trans>
  );
};

export default TermsAndPrivacyConfirmModalContent;

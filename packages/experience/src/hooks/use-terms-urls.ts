import { useContext } from 'react';
import { useTranslation } from 'react-i18next';

import PageContext from '@/Providers/PageContextProvider/PageContext';
import { isDevFeaturesEnabled } from '@/constants/env';
import { getTermsUrl } from '@/shared/utils/terms-url';

const useTermsUrls = () => {
  const { experienceSettings } = useContext(PageContext);
  const { i18n } = useTranslation();
  const { appendUiLocalesToTermsUrls, termsOfUseUrl, privacyPolicyUrl } = experienceSettings ?? {};
  // Localized terms of use and privacy policy links.
  const language = isDevFeaturesEnabled && appendUiLocalesToTermsUrls ? i18n.language : undefined;

  return {
    termsOfUseUrl: getTermsUrl(termsOfUseUrl, language),
    privacyPolicyUrl: getTermsUrl(privacyPolicyUrl, language),
  };
};

export default useTermsUrls;

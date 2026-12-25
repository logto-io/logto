import { conditional, trySafe, type Nullable } from '@silverhand/essentials';
import { useContext } from 'react';
import { useTranslation } from 'react-i18next';

import PageContext from '@/Providers/PageContextProvider/PageContext';
import { isDevFeaturesEnabled } from '@/constants/env';
import { searchKeys } from '@/shared/utils/search-parameters';

export const getTermsUrl = (href?: Nullable<string>, language?: string) => {
  if (!href || !language) {
    return conditional(href);
  }

  const url = trySafe(() => new URL(href));
  if (!url || url.searchParams.has(searchKeys.uiLocales)) {
    return href;
  }

  // Preserve the original query encoding, including %20 and ~.
  const [base = '', ...fragment] = href.split('#');
  const prefix = url.search ? `${base}&` : `${base.replace(/\?$/, '')}?`;
  return [`${prefix}${searchKeys.uiLocales}=${encodeURIComponent(language)}`, ...fragment].join(
    '#'
  );
};

const useTermsUrls = () => {
  const { experienceSettings } = useContext(PageContext);
  const { i18n } = useTranslation();
  const { languageInfo, termsOfUseUrl, privacyPolicyUrl } = experienceSettings ?? {};
  // Localized terms of use and privacy policy links.
  const language =
    isDevFeaturesEnabled && languageInfo?.appendUiLocalesToTermsUrls ? i18n.language : undefined;

  return {
    termsOfUseUrl: getTermsUrl(termsOfUseUrl, language),
    privacyPolicyUrl: getTermsUrl(privacyPolicyUrl, language),
  };
};

export default useTermsUrls;

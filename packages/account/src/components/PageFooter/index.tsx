import LogtoSignature from '@experience/shared/components/LogtoSignature';
import { getTermsUrl } from '@experience/shared/utils/terms-url';
import { useContext } from 'react';
import { useTranslation } from 'react-i18next';

import PageContext from '@ac/Providers/PageContextProvider/PageContext';

import styles from './index.module.scss';

const PageFooter = () => {
  const { t, i18n } = useTranslation();
  const { theme, experienceSettings } = useContext(PageContext);
  const hideLogtoBranding = experienceSettings?.hideLogtoBranding === true;
  const {
    appendUiLocalesToTermsUrls,
    termsOfUseUrl,
    privacyPolicyUrl,
    supportEmail,
    supportWebsiteUrl,
  } = experienceSettings ?? {};
  const language = appendUiLocalesToTermsUrls ? i18n.language : undefined;
  // Use `||` to treat empty string as missing so the mailto fallback works
  // eslint-disable-next-line @typescript-eslint/prefer-nullish-coalescing
  const supportLink = supportWebsiteUrl || (supportEmail ? `mailto:${supportEmail}` : undefined);
  // eslint-disable-next-line @typescript-eslint/prefer-nullish-coalescing
  const hasLinks = termsOfUseUrl || privacyPolicyUrl || supportLink;

  return (
    <footer className={hasLinks ? styles.footer : styles.footerNoLinks}>
      <div className={styles.links}>
        {termsOfUseUrl && (
          <a href={getTermsUrl(termsOfUseUrl, language)} target="_blank" rel="noopener noreferrer">
            {t('description.terms_of_use')}
          </a>
        )}
        {privacyPolicyUrl && (
          <a
            href={getTermsUrl(privacyPolicyUrl, language)}
            target="_blank"
            rel="noopener noreferrer"
          >
            {t('description.privacy_policy')}
          </a>
        )}
        {supportLink && (
          <a href={supportLink} target="_blank" rel="noopener noreferrer">
            {t('account_center.page.support')}
          </a>
        )}
      </div>
      {!hideLogtoBranding && <LogtoSignature className={styles.signature} theme={theme} />}
    </footer>
  );
};

export default PageFooter;

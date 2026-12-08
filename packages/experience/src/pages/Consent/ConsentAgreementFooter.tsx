import { type Nullable } from '@silverhand/essentials';
import { Trans, useTranslation } from 'react-i18next';

import TermsLinks from '@/components/TermsLinks';

import styles from './index.module.scss';

type Props = {
  readonly applicationName: string;
  readonly redirectUriOrigin?: string;
  readonly termsOfUseUrl?: Nullable<string>;
  readonly privacyPolicyUrl?: Nullable<string>;
};

const ConsentAgreementFooter = ({
  applicationName,
  redirectUriOrigin,
  termsOfUseUrl,
  privacyPolicyUrl,
}: Props) => {
  const { t } = useTranslation();
  const showTerms = Boolean(termsOfUseUrl ?? privacyPolicyUrl);

  if (!showTerms) {
    if (!redirectUriOrigin) {
      return null;
    }

    return (
      <div className={styles.redirectUri}>
        {t('description.redirect_to', { name: redirectUriOrigin })}
      </div>
    );
  }

  return (
    <div className={styles.terms}>
      <Trans
        components={{
          link: (
            <TermsLinks
              inline
              termsOfUseUrl={termsOfUseUrl ?? ''}
              privacyPolicyUrl={privacyPolicyUrl ?? ''}
            />
          ),
        }}
      >
        {redirectUriOrigin
          ? t('description.authorize_agreement_with_redirect', {
              name: applicationName,
              uri: redirectUriOrigin,
            })
          : t('description.authorize_agreement', {
              name: applicationName,
            })}
      </Trans>
    </div>
  );
};

export default ConsentAgreementFooter;

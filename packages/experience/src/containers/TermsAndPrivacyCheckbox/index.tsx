import { onKeyDownHandler } from '@logto/shared/a11y';
import classNames from 'classnames';
import { useCallback, useId } from 'react';
import { useTranslation } from 'react-i18next';

import Checkbox from '@/components/Checkbox';
import TermsLinks from '@/components/TermsLinks';
import useTerms from '@/hooks/use-terms';

import styles from './index.module.scss';

type Props = {
  readonly className?: string;
};

const TermsAndPrivacyCheckbox = ({ className }: Props) => {
  const { termsAgreement, setTermsAgreement, termsOfUseUrl, privacyPolicyUrl, isTermsDisabled } =
    useTerms();
  const { t } = useTranslation();
  const checkboxId = useId();

  const toggle = useCallback(() => {
    setTermsAgreement((termsAgreement) => !termsAgreement);
  }, [setTermsAgreement]);

  if (isTermsDisabled) {
    return null;
  }

  const prefix = <span>{t('description.agree_with_terms')}</span>;

  return (
    <label htmlFor={checkboxId} className={classNames(styles.terms, className)}>
      <Checkbox
        id={checkboxId}
        name="termsAgreement"
        checked={termsAgreement}
        className={styles.checkbox}
        size="small"
        onChange={toggle}
        onKeyDown={onKeyDownHandler({
          Escape: () => {
            setTermsAgreement(false);
          },
          Enter: toggle,
          ' ': toggle,
        })}
      />
      <span className={styles.content}>
        {prefix}
        <TermsLinks inline termsOfUseUrl={termsOfUseUrl} privacyPolicyUrl={privacyPolicyUrl} />
      </span>
    </label>
  );
};

export default TermsAndPrivacyCheckbox;

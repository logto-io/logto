import classNames from 'classnames';
import { useTranslation } from 'react-i18next';

import styles from './index.module.scss';

type Props = {
  readonly id?: string;
  readonly methodName?: string;
  readonly isField?: boolean;
};

const LastSignInBadge = ({ id, methodName, isField }: Props) => {
  const { t } = useTranslation();

  return (
    <span id={id} className={classNames(styles.badge, isField && styles.fieldBadge)}>
      {methodName
        ? t('description.last_sign_in_method', { method: methodName })
        : t('description.last_used')}
    </span>
  );
};

export default LastSignInBadge;

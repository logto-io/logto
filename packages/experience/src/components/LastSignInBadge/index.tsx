import classNames from 'classnames';
import { useLayoutEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';

import styles from './index.module.scss';

type Props = {
  readonly methodName?: string;
};

const LastSignInBadge = ({ methodName }: Props) => {
  const { t } = useTranslation();

  return (
    <span className={styles.badge}>
      {methodName
        ? t('description.last_sign_in_method', { method: methodName })
        : t('description.last_used')}
    </span>
  );
};

/** Keep the button title centered. Long translations can use a second line. */
export const LastSignInButtonLabel = ({ title }: { readonly title: string }) => {
  const container = useRef<HTMLSpanElement>(null);
  const label = useRef<HTMLSpanElement>(null);
  const badge = useRef<HTMLSpanElement>(null);
  const [isStacked, setIsStacked] = useState(true);

  useLayoutEffect(() => {
    const row = container.current;
    const text = label.current;
    const hint = badge.current;

    if (!row || !text || !hint || typeof ResizeObserver === 'undefined') {
      return;
    }

    // Reserve the same space on both sides of the title, including the gap.
    const measure = () => {
      setIsStacked(text.offsetWidth + 2 * (hint.offsetWidth + 8) > row.clientWidth);
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(row);
    observer.observe(text);
    observer.observe(hint);
    return () => {
      observer.disconnect();
    };
  }, []);

  return (
    <span ref={container} className={classNames(styles.buttonLabel, isStacked && styles.stacked)}>
      <span ref={label} className={styles.title}>
        {title}
      </span>
      <span ref={badge} className={styles.hint}>
        <LastSignInBadge />
      </span>
    </span>
  );
};

export default LastSignInBadge;

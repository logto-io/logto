import classNames from 'classnames';
import type { CSSProperties, ReactNode } from 'react';
import { useTranslation } from 'react-i18next';

import styles from './index.module.scss';

type Props = {
  readonly className?: string;
  readonly width?: CSSProperties['width'];
  readonly height?: CSSProperties['height'];
};

function Skeleton({ className, width, height }: Props) {
  return (
    <div
      aria-hidden="true"
      className={classNames(styles.skeleton, className)}
      style={{ width, height }}
    />
  );
}

type GroupProps = {
  readonly className?: string;
  readonly children: ReactNode;
};

/** Announce the loading region once, regardless of how many placeholders it contains. */
export function SkeletonGroup({ className, children }: GroupProps) {
  const { t } = useTranslation(undefined, { keyPrefix: 'admin_console' });

  return (
    <div role="status" aria-label={t('general.loading')} className={className}>
      {children}
    </div>
  );
}

export default Skeleton;

import classNames from 'classnames';

import styles from './TableToolbar.module.scss';
import type { TableToolbarConfig } from './types';

type Props = TableToolbarConfig & {
  /** Whether the parent table uses the bordered inline card style. */
  readonly hasBorder?: boolean;
};

function TableToolbar({ start, end, className, hasBorder }: Props) {
  if (!start && !end) {
    return null;
  }

  return (
    <div className={classNames(styles.container, hasBorder && styles.hasBorder)}>
      <div className={classNames(styles.toolbar, className)}>
        {start && <div className={styles.start}>{start}</div>}
        {end && <div className={styles.end}>{end}</div>}
      </div>
    </div>
  );
}

export default TableToolbar;

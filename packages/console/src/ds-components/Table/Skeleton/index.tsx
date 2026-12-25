import SkeletonBlock from '@/ds-components/Skeleton';

import styles from './index.module.scss';

type Props = {
  readonly columnSpans: number[];
  /** For the compact inline style table */
  readonly isCompact?: boolean;
};

export function TableItemSkeleton() {
  return (
    <>
      <SkeletonBlock className={styles.avatar} />
      <div className={styles.content}>
        <SkeletonBlock height={12} />
        <SkeletonBlock height={8} />
      </div>
    </>
  );
}

function Skeleton({ columnSpans, isCompact }: Props) {
  if (isCompact) {
    return (
      <>
        {Array.from({ length: 2 }).map((_, rowIndex) => (
          // eslint-disable-next-line react/no-array-index-key -- Placeholder positions are fixed.
          <tr key={`row-${rowIndex}`}>
            {columnSpans.map((colSpan, columnIndex) => (
              // eslint-disable-next-line react/no-array-index-key -- Placeholder positions are fixed.
              <td key={columnIndex} colSpan={colSpan}>
                <SkeletonBlock className={styles.rect} />
              </td>
            ))}
          </tr>
        ))}
      </>
    );
  }
  return (
    <>
      {Array.from({ length: 8 }).map((_, rowIndex) => (
        // eslint-disable-next-line react/no-array-index-key -- Placeholder positions are fixed.
        <tr key={`row-${rowIndex}`} className={styles.row}>
          <td colSpan={columnSpans[0]}>
            <div className={styles.itemPreview}>
              <TableItemSkeleton />
            </div>
          </td>
          {columnSpans.slice(1).map((colSpan, index) => (
            // eslint-disable-next-line react/no-array-index-key -- Placeholder positions are fixed.
            <td key={index} colSpan={colSpan}>
              <SkeletonBlock className={styles.rect} />
            </td>
          ))}
        </tr>
      ))}
    </>
  );
}

export default Skeleton;

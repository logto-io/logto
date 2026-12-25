import SkeletonBlock, { SkeletonGroup } from '@/ds-components/Skeleton';

import styles from './index.module.scss';

function Skeleton() {
  return (
    <SkeletonGroup className={styles.container}>
      {Array.from({ length: 6 }).map((_, index) => (
        // eslint-disable-next-line react/no-array-index-key -- The placeholder rows never reorder.
        <SkeletonBlock key={index} height={48} />
      ))}
    </SkeletonGroup>
  );
}

export default Skeleton;

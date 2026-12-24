import Card from '@/ds-components/Card';
import SkeletonBlock, { SkeletonGroup } from '@/ds-components/Skeleton';

import styles from './index.module.scss';

function Skeleton() {
  return (
    <SkeletonGroup>
      <div className={styles.blocks}>
        {[...Array.from({ length: 3 }).keys()].map((index) => (
          <Card key={index} className={styles.block}>
            <SkeletonBlock className={styles.title} />
            <SkeletonBlock height={32} />
          </Card>
        ))}
      </div>
      <Card>
        <div className={styles.dau}>
          <SkeletonBlock className={styles.title} />
          <SkeletonBlock height={32} />
        </div>
        <SkeletonBlock className={styles.curve} />
        <div className={styles.activeBlocks}>
          {[...Array.from({ length: 2 }).keys()].map((index) => (
            <Card key={index} className={styles.block}>
              <SkeletonBlock className={styles.title} />
              <SkeletonBlock height={32} />
            </Card>
          ))}
        </div>
      </Card>
    </SkeletonGroup>
  );
}

export default Skeleton;

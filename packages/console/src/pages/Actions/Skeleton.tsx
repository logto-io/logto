import Card from '@/ds-components/Card';
import SkeletonBlock, { SkeletonGroup } from '@/ds-components/Skeleton';

import { actionCatalog } from './constants';
import styles from './index.module.scss';

function Skeleton() {
  return (
    <SkeletonGroup className={styles.cardList}>
      {actionCatalog.map(({ actionType }) => (
        <Card key={actionType} className={styles.skeletonCard}>
          <SkeletonBlock className={styles.skeletonIcon} />
          <div className={styles.skeletonContent}>
            <SkeletonBlock width="45%" height={24} />
            <SkeletonBlock width="85%" height={40} />
          </div>
        </Card>
      ))}
    </SkeletonGroup>
  );
}

export default Skeleton;

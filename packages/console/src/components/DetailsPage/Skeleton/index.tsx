import { FormCardSkeleton } from '@/components/FormCard';
import SkeletonBlock, { SkeletonGroup } from '@/ds-components/Skeleton';
import Spacer from '@/ds-components/Spacer';

import styles from './index.module.scss';

function Skeleton() {
  return (
    <SkeletonGroup className={styles.container}>
      <div className={styles.header}>
        <SkeletonBlock width={60} height={60} />
        <div className={styles.wrapper}>
          <SkeletonBlock width={113} height={28} />
          <SkeletonBlock width={453} height={20} />
        </div>
        <Spacer />
        <SkeletonBlock width={158} height={44} />
      </div>
      <SkeletonBlock height={28} />
      <FormCardSkeleton />
    </SkeletonGroup>
  );
}

export default Skeleton;

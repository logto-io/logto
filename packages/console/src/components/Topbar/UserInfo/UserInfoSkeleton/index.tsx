import Skeleton from '@/ds-components/Skeleton';

import styles from './index.module.scss';

function UserInfoSkeleton() {
  return (
    <div className={styles.container}>
      <Skeleton className={styles.image} />
    </div>
  );
}

export default UserInfoSkeleton;

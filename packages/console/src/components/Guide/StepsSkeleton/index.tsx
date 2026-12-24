import Skeleton from '@/ds-components/Skeleton';

import styles from './index.module.scss';

function StepsSkeleton() {
  return (
    <>
      {Array.from({ length: 5 }).map((_, stepIndex) => (
        // eslint-disable-next-line react/no-array-index-key -- Placeholder positions are fixed.
        <div key={stepIndex} className={styles.step}>
          <Skeleton width={28} height={28} />
          <div className={styles.wrapper}>
            <Skeleton width={140} height={24} />
            <Skeleton width={400} height={20} />
          </div>
        </div>
      ))}
    </>
  );
}

export default StepsSkeleton;

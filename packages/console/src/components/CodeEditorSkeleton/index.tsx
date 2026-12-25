import Card from '@/ds-components/Card';
import Skeleton, { SkeletonGroup } from '@/ds-components/Skeleton';

import styles from './index.module.scss';

type Props = {
  readonly hasExtraCard?: boolean;
};

function CodeEditorSkeleton({ hasExtraCard }: Props) {
  return (
    <SkeletonGroup className={styles.content}>
      <Skeleton />
      <div className={styles.settings}>
        <Skeleton height={32} />
        {Array.from({ length: 3 }, (_, index) => (
          <Card key={index} className={styles.card}>
            <Skeleton width={120} height={24} />
            <Skeleton height={24} />
          </Card>
        ))}
        {hasExtraCard && (
          <Card className={styles.card}>
            <Skeleton height={24} />
            <Skeleton height={24} />
          </Card>
        )}
      </div>
    </SkeletonGroup>
  );
}

export default CodeEditorSkeleton;

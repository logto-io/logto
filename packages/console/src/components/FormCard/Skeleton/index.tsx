import classNames from 'classnames';

import FormFieldSkeleton from '@/ds-components/FormField/Skeleton';
import SkeletonBlock, { SkeletonGroup } from '@/ds-components/Skeleton';

import FormCardLayout from '../FormCardLayout';

import styles from './index.module.scss';

type Props = {
  readonly formFieldCount?: number;
};

function Skeleton({ formFieldCount = 4 }: Props) {
  return (
    <FormCardLayout
      introduction={
        <>
          <SkeletonBlock width={80} height={16} />
          <SkeletonBlock height={10} />
          <SkeletonBlock height={10} />
        </>
      }
    >
      <FormFieldSkeleton formFieldCount={formFieldCount} />
    </FormCardLayout>
  );
}

type FormCardsProps = {
  readonly fieldCounts: readonly number[];
  readonly className?: string;
};

export function FormCardsSkeleton({ fieldCounts, className }: FormCardsProps) {
  return (
    <SkeletonGroup className={classNames(styles.cards, className)}>
      {fieldCounts.map((count, index) => (
        // eslint-disable-next-line react/no-array-index-key -- Placeholder cards have no state or stable identity.
        <Skeleton key={index} formFieldCount={count} />
      ))}
    </SkeletonGroup>
  );
}

export default Skeleton;

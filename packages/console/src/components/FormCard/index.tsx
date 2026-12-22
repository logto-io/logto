import type { AdminConsoleKey } from '@logto/phrases';
import type { ReactElement, ReactNode } from 'react';

import ReadOnlyFieldScope from '@/contexts/ReadOnlyFieldScope/ReadOnlyFieldScope';
import type DangerousRaw from '@/ds-components/DangerousRaw';
import DynamicT from '@/ds-components/DynamicT';

import { CombinedAddOnAndFeatureTag, type PaywallPlanId } from '../FeatureTag';
import LearnMore, { type Props as LearnMoreProps } from '../LearnMore';

import FormCardLayout from './FormCardLayout';
import styles from './index.module.scss';

export type Props = {
  readonly title: AdminConsoleKey | ReactElement<typeof DangerousRaw>;
  readonly tag?: ReactNode;
  readonly description?: AdminConsoleKey;
  readonly descriptionInterpolation?: Record<string, unknown>;
  readonly learnMoreLink?: LearnMoreProps;
  readonly introductionAction?: ReactNode;
  readonly children: ReactNode;
  readonly paywall?: PaywallPlanId;
};

function FormCard({
  title,
  tag,
  description,
  descriptionInterpolation,
  learnMoreLink,
  introductionAction,
  children,
  paywall,
}: Props) {
  return (
    <FormCardLayout
      introduction={
        <>
          <div className={styles.title}>
            {typeof title === 'string' ? <DynamicT forKey={title} /> : title}
            {tag}
            <CombinedAddOnAndFeatureTag paywall={paywall} />
          </div>
          {description && (
            <div className={styles.description}>
              <DynamicT forKey={description} interpolation={descriptionInterpolation} />
              {learnMoreLink?.href && <LearnMore {...learnMoreLink} />}
            </div>
          )}
          {introductionAction}
        </>
      }
    >
      <ReadOnlyFieldScope>{children}</ReadOnlyFieldScope>
    </FormCardLayout>
  );
}

export default FormCard;

export { default as FormCardSkeleton } from './Skeleton';

import classNames from 'classnames';

import SkeletonBlock from '@/ds-components/Skeleton';

import radioStyles from '../ConnectorRadioGroup/ConnectorRadio/index.module.scss';
import radioGroupStyles from '../ConnectorRadioGroup/index.module.scss';

import styles from './index.module.scss';

type Props = {
  readonly numberOfLoadingConnectors?: number;
};

function Skeleton({ numberOfLoadingConnectors = 8 }: Props) {
  return (
    <div className={radioGroupStyles.connectorGroup}>
      {Array.from({ length: numberOfLoadingConnectors }).map((_, index) => (
        // eslint-disable-next-line react/no-array-index-key -- Placeholder positions are fixed.
        <div key={index} className={classNames(radioStyles.connector, styles.connector)}>
          <SkeletonBlock width={40} height={40} />
          <div className={radioStyles.content}>
            <SkeletonBlock className={styles.name} />
            <div>
              <SkeletonBlock className={styles.description} />
              <SkeletonBlock className={styles.description} width="50%" />
            </div>
          </div>
        </div>
      ))}
    </div>
  );
}

export default Skeleton;

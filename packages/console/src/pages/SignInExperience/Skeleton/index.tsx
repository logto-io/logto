import classNames from 'classnames';

import { authFlows } from '@/consts';
import CardTitle from '@/ds-components/CardTitle';
import SkeletonBlock, { SkeletonGroup } from '@/ds-components/Skeleton';
import Spacer from '@/ds-components/Spacer';

import pageContentStyles from '../PageContent/index.module.scss';
import pageStyles from '../index.module.scss';

import styles from './index.module.scss';

function FormSkeleton() {
  return (
    <div className={styles.card}>
      <SkeletonBlock width={80} height={16} />
      <SkeletonBlock height={44} />
      <SkeletonBlock height={44} />
    </div>
  );
}

function Skeleton() {
  return (
    <div className={classNames(pageStyles.container, styles.container)}>
      <CardTitle
        className={pageStyles.cardTitle}
        title="sign_in_exp.title"
        subtitle="sign_in_exp.description"
        learnMoreLink={{ href: authFlows }}
      />
      <SkeletonBlock className={pageContentStyles.tabs} height={28} />
      <SkeletonGroup className={classNames(pageContentStyles.content, styles.content)}>
        <div className={pageContentStyles.contentTop}>
          <div>
            <FormSkeleton />
            <FormSkeleton />
          </div>
          <div className={pageContentStyles.preview}>
            <div className={styles.preview}>
              <div className={styles.header}>
                <div className={styles.info}>
                  <SkeletonBlock width={113} height={20} />
                  <SkeletonBlock className={styles.subtitle} />
                </div>
                <Spacer />
                <SkeletonBlock className={styles.button} />
                <SkeletonBlock className={styles.button} />
              </div>
              <div className={styles.previewContent}>
                <div className={styles.mobile}>
                  <SkeletonBlock className={styles.logo} />
                  <SkeletonBlock className={styles.slogan} />
                  <SkeletonBlock className={styles.field} />
                  <SkeletonBlock className={styles.field} />
                  <SkeletonBlock className={styles.button} />
                  <SkeletonBlock className={styles.social} />
                </div>
              </div>
            </div>
          </div>
        </div>
      </SkeletonGroup>
    </div>
  );
}

export default Skeleton;

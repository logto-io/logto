import { useTranslation } from 'react-i18next';

import { isDevFeaturesEnabled } from '@/consts/env';
import OverlayScrollbar from '@/ds-components/OverlayScrollbar';
import Skeleton from '@/ds-components/Skeleton';
import type { ConsoleRoute } from '@/hooks/use-console-routes/types';

import OssCloudCard from './OssCloudCard';
import Item from './components/Item';
import Section from './components/Section';
import { useSidebarMenuItems } from './hook';
import styles from './index.module.scss';
import { getPath } from './utils';

export function SidebarSkeleton() {
  return <Skeleton width={248} height="100%" />;
}

type Props = {
  readonly routes: readonly ConsoleRoute[];
};

function Sidebar({ routes }: Props) {
  const { t } = useTranslation(undefined, {
    keyPrefix: 'admin_console.tab_sections',
  });
  const { sections } = useSidebarMenuItems();

  return (
    <div className={styles.sidebar}>
      <OverlayScrollbar className={styles.menu}>
        <div className={styles.menuContent}>
          {sections.map(({ title, items }) => (
            <Section key={title} title={t(title)}>
              {items.map(
                ({ title, Icon, isHidden, modal, externalLink, path = getPath(title) }) =>
                  !isHidden && (
                    <Item
                      key={title}
                      titleKey={title}
                      icon={<Icon />}
                      preload={routes.find((route) => route.path === path)?.preload}
                      modal={modal}
                      externalLink={externalLink}
                      path={path}
                    />
                  )
              )}
            </Section>
          ))}
          {isDevFeaturesEnabled && <div aria-hidden className={styles.devStatusSpacer} />}
          <OssCloudCard />
        </div>
      </OverlayScrollbar>
    </div>
  );
}

export default Sidebar;

export * from './utils';

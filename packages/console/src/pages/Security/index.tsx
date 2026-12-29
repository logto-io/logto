import classNames from 'classnames';
import { useTranslation } from 'react-i18next';

import { lazyPanel } from '@/components/LazyComponent';
import PageMeta from '@/components/PageMeta';
import { isDevFeaturesEnabled } from '@/consts/env';
import { security } from '@/consts/external-links';
import CardTitle from '@/ds-components/CardTitle';
import TabNav, { TabNavItem } from '@/ds-components/TabNav';
import useCurrentTenantScopes from '@/hooks/use-current-tenant-scopes';
import pageLayout from '@/scss/page-layout.module.scss';

import styles from './index.module.scss';
import { SecurityTabs } from './types';

const Blocklist = lazyPanel(async () => import('./Blocklist'));
const Captcha = lazyPanel(async () => import('./Captcha'));
const General = lazyPanel(async () => import('./General'));
export const PasswordPolicy = lazyPanel(async () => import('./PasswordPolicy'));
const TestIdentifiers = lazyPanel(async () => import('./TestIdentifiers'));

type Props = {
  readonly tab: SecurityTabs;
};

function Security({ tab }: Props) {
  const { t } = useTranslation(undefined, { keyPrefix: 'admin_console' });
  const {
    access: { isReadOnly },
  } = useCurrentTenantScopes();

  return (
    <div className={classNames(pageLayout.container, styles.noPaddingBottom)}>
      <PageMeta titleKey="security.page_title" />
      <div className={pageLayout.headline}>
        <CardTitle
          title="security.title"
          subtitle="security.subtitle"
          learnMoreLink={{ href: security }}
        />
      </div>
      <TabNav className={styles.tabs}>
        <TabNavItem
          href={`/security/${SecurityTabs.PasswordPolicy}`}
          isActive={tab === SecurityTabs.PasswordPolicy}
        >
          {t('security.tabs.password_policy')}
        </TabNavItem>
        <TabNavItem
          href={`/security/${SecurityTabs.Captcha}`}
          isActive={tab === SecurityTabs.Captcha}
        >
          {t('security.tabs.captcha')}
        </TabNavItem>
        <TabNavItem
          href={`/security/${SecurityTabs.Blocklist}`}
          isActive={tab === SecurityTabs.Blocklist}
        >
          {t('security.tabs.blocklist')}
        </TabNavItem>
        <TabNavItem
          href={`/security/${SecurityTabs.General}`}
          isActive={tab === SecurityTabs.General}
        >
          {t('security.tabs.general')}
        </TabNavItem>
        {/* Test identifiers. The fixed codes are credentials, so a read-only member cannot see them. */}
        {isDevFeaturesEnabled && !isReadOnly && (
          <TabNavItem
            href={`/security/${SecurityTabs.TestIdentifiers}`}
            isActive={tab === SecurityTabs.TestIdentifiers}
          >
            {t('security.tabs.test_identifiers')}
          </TabNavItem>
        )}
      </TabNav>
      {tab === SecurityTabs.Captcha && <Captcha />}
      {tab === SecurityTabs.PasswordPolicy && <PasswordPolicy />}
      {tab === SecurityTabs.General && <General />}
      {tab === SecurityTabs.Blocklist && <Blocklist />}
      {tab === SecurityTabs.TestIdentifiers && <TestIdentifiers />}
    </div>
  );
}

export default Security;

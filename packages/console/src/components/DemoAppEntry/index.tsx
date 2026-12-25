import { type ReactElement } from 'react';
import { useTranslation } from 'react-i18next';

import { TenantSettingsTabs } from '@/consts/page-tabs';
import TextLink from '@/ds-components/TextLink';
import { ToggleTip } from '@/ds-components/Tip';
import useDemoAppsConfig from '@/hooks/use-demo-apps-config';

import styles from './index.module.scss';

type Props = {
  readonly children: (isDemoDisabled: boolean) => ReactElement;
};

function DemoAppEntry({ children }: Props) {
  const { t } = useTranslation(undefined, { keyPrefix: 'admin_console.oidc_configs' });
  const { data } = useDemoAppsConfig();

  if (data?.enabled !== false) {
    return children(false);
  }

  return (
    <ToggleTip
      anchorClassName={styles.anchor}
      horizontalAlign="end"
      content={
        <>
          {t('demo_apps_disabled_tip')}{' '}
          <TextLink to={`/tenant-settings/${TenantSettingsTabs.OidcConfigs}#demo-apps`}>
            {t('demo_apps_settings')}
          </TextLink>
        </>
      }
    >
      {children(true)}
    </ToggleTip>
  );
}

export default DemoAppEntry;

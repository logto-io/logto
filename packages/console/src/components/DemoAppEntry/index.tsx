import { type ReactElement } from 'react';

import { TenantSettingsTabs } from '@/consts/page-tabs';
import { LinkButton, type Props as ButtonProps } from '@/ds-components/Button';
import useDemoAppsConfig from '@/hooks/use-demo-apps-config';

type Props = {
  readonly children: ReactElement;
  readonly size?: ButtonProps['size'];
  readonly className?: string;
};

function DemoAppEntry({ children, size, className }: Props) {
  const { data } = useDemoAppsConfig();

  if (data?.enabled === false) {
    return (
      <LinkButton
        size={size}
        className={className}
        title="oidc_configs.demo_apps_settings"
        href={`/tenant-settings/${TenantSettingsTabs.OidcConfigs}#demo-apps`}
      />
    );
  }

  return children;
}

export default DemoAppEntry;

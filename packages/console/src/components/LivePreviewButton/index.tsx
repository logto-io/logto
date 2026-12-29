import { conditional } from '@silverhand/essentials';
import { useTranslation } from 'react-i18next';

import ExternalLinkIcon from '@/assets/icons/external-link.svg?react';
import DemoAppEntry from '@/components/DemoAppEntry';
import type { Props as ButtonProps, ButtonType } from '@/ds-components/Button';
import Button from '@/ds-components/Button';
import FlipOnRtl from '@/ds-components/FlipOnRtl';
import { Tooltip } from '@/ds-components/Tip';
import usePublicTenantEndpoint from '@/hooks/use-public-tenant-endpoint';

import styles from './index.module.scss';

type Props = {
  readonly size?: ButtonProps['size'];
  readonly type?: ButtonType;
  readonly isDisabled: boolean;
};

function LivePreviewButton({ size, type, isDisabled }: Props) {
  const tenantEndpoint = usePublicTenantEndpoint();
  const { t } = useTranslation(undefined, { keyPrefix: 'admin_console' });

  return (
    <DemoAppEntry>
      {(isDemoDisabled) => (
        <Tooltip
          content={conditional(
            !isDemoDisabled && isDisabled && t('sign_in_exp.preview.live_preview_tip')
          )}
        >
          <Button
            size={size}
            type={type}
            disabled={isDemoDisabled || isDisabled || !tenantEndpoint}
            title="sign_in_exp.preview.live_preview"
            trailingIcon={
              <FlipOnRtl>
                <ExternalLinkIcon
                  className={conditional(type !== 'violet' && styles.defaultIcon)}
                />
              </FlipOnRtl>
            }
            onClick={() => {
              window.open(new URL('/demo-app', tenantEndpoint), '_blank');
            }}
          />
        </Tooltip>
      )}
    </DemoAppEntry>
  );
}

export default LivePreviewButton;

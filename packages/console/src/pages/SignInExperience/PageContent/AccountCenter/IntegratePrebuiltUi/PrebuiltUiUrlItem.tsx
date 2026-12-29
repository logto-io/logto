import { useTranslation } from 'react-i18next';

import Info from '@/assets/icons/circle-info.svg?react';
import Start from '@/assets/icons/start.svg?react';
import CopyToClipboard from '@/ds-components/CopyToClipboard';
import IconButton from '@/ds-components/IconButton';
import { Tooltip } from '@/ds-components/Tip';

import styles from './index.module.scss';

type Props = {
  readonly path: string;
  readonly tooltip: string;
  readonly tenantEndpoint?: URL;
  readonly isPreviewHidden?: boolean;
};

function PrebuiltUiUrlItem({ path, tooltip, tenantEndpoint, isPreviewHidden }: Props) {
  const { t } = useTranslation(undefined, { keyPrefix: 'admin_console.general' });

  const fullUrl = tenantEndpoint ? new URL(path, tenantEndpoint).toString() : '';

  const handleLivePreview = () => {
    window.open(fullUrl, '_blank');
  };

  return (
    <div className={styles.urlItem}>
      <span className={styles.urlPath}>{path}</span>
      <div className={styles.actions}>
        <Tooltip content={tooltip}>
          <IconButton size="small" className={styles.iconButton}>
            <Info className={styles.icon} />
          </IconButton>
        </Tooltip>
        <CopyToClipboard value={path} variant="icon" />
        {!isPreviewHidden && (
          <Tooltip content={t('live_preview')}>
            <IconButton size="small" className={styles.iconButton} onClick={handleLivePreview}>
              <Start className={styles.icon} />
            </IconButton>
          </Tooltip>
        )}
      </div>
    </div>
  );
}

export default PrebuiltUiUrlItem;

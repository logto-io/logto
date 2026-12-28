import { TenantTag } from '@logto/schemas';
import { type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';

import { RegionFlag } from '@/components/Region';
import SkuName from '@/components/SkuName';

import styles from './index.module.scss';

type Props = {
  readonly name: string;
  readonly regionName: string;
  readonly tag: TenantTag;
  readonly planId?: string;
  readonly status?: ReactNode;
};

function TenantInfo({ name, regionName, tag, planId, status }: Props) {
  const { t } = useTranslation(undefined, { keyPrefix: 'admin_console' });

  return (
    <div className={styles.info}>
      <div className={styles.meta}>
        <div className={styles.name}>{name}</div>
        {status}
      </div>
      <div className={styles.metadata}>
        <div className={styles.region}>
          <RegionFlag regionName={regionName} width={12} />
          <span>{regionName}</span>
        </div>
        <span>{t(`tenants.full_env_tag.${tag}`)}</span>
        {tag !== TenantTag.Development && planId && <SkuName skuId={planId} />}
      </div>
    </div>
  );
}

export default TenantInfo;

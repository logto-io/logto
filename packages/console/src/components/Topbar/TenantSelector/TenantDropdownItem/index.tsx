import classNames from 'classnames';

import Tick from '@/assets/icons/tick.svg?react';
import { type TenantResponse } from '@/cloud/types/router';
import TenantInfo from '@/components/TenantInfo';
import { DropdownItem } from '@/ds-components/Dropdown';

import TenantStatusTag from './TenantStatusTag';
import styles from './index.module.scss';

type Props = {
  readonly tenantData: TenantResponse;
  readonly isSelected: boolean;
  readonly onClick: () => void;
};

function TenantDropdownItem({ tenantData, isSelected, onClick }: Props) {
  const {
    name,
    tag,
    regionName,
    subscription: { planId },
  } = tenantData;

  return (
    <DropdownItem className={styles.item} onClick={onClick}>
      <TenantInfo
        name={name}
        tag={tag}
        regionName={regionName}
        planId={planId}
        status={<TenantStatusTag tenantData={tenantData} className={styles.statusTag} />}
      />
      <Tick className={classNames(styles.checkIcon, isSelected && styles.visible)} />
    </DropdownItem>
  );
}

export default TenantDropdownItem;

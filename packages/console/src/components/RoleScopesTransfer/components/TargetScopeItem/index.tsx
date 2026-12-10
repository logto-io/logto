import type { ScopeResponse } from '@logto/schemas';

import Close from '@/assets/icons/close.svg?react';
import IconButton from '@/ds-components/IconButton';
import { Tooltip } from '@/ds-components/Tip';

import { getManagementApiScopeDescription } from '../../utils';

import styles from './index.module.scss';

type Props = {
  readonly scope: ScopeResponse;
  readonly onDelete: (scope: ScopeResponse) => void;
};

function TargetScopeItem({ scope, onDelete }: Props) {
  const {
    name,
    resource: { name: resourceName },
  } = scope;
  const managementApiDescription = getManagementApiScopeDescription(scope);

  return (
    <div className={styles.targetScopeItem}>
      <div className={styles.title}>
        <div className={styles.name} title={name}>
          {name}
        </div>
        {managementApiDescription ? (
          <Tooltip content={managementApiDescription} anchorClassName={styles.descriptionAnchor}>
            <div className={styles.description}>{managementApiDescription}</div>
          </Tooltip>
        ) : (
          <div className={styles.resourceName} title={resourceName}>
            {`(${resourceName})`}
          </div>
        )}
      </div>
      <IconButton
        size="small"
        onClick={() => {
          onDelete(scope);
        }}
      >
        <Close />
      </IconButton>
    </div>
  );
}

export default TargetScopeItem;

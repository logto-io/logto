import type { ScopeResponse } from '@logto/schemas';
import { onKeyDownHandler } from '@logto/shared/a11y';

import Checkbox from '@/ds-components/Checkbox';
import { Tooltip } from '@/ds-components/Tip';

import { getManagementApiScopeDescription } from '../../utils';

import styles from './index.module.scss';

type Props = {
  readonly scope: ScopeResponse;
  readonly isSelected: boolean;
  readonly onSelect: (scope: ScopeResponse) => void;
};

function SourceScopeItem({ scope, scope: { name }, isSelected, onSelect }: Props) {
  const managementApiDescription = getManagementApiScopeDescription(scope);

  const itemContent = (
    <div className={styles.content}>
      <Checkbox
        checked={isSelected}
        onChange={() => {
          onSelect(scope);
        }}
      />
      <div
        className={styles.name}
        role="button"
        tabIndex={0}
        title={managementApiDescription ? undefined : name}
        onKeyDown={onKeyDownHandler(() => {
          onSelect(scope);
        })}
        onClick={() => {
          onSelect(scope);
        }}
      >
        {name}
      </div>
    </div>
  );

  return (
    <div className={styles.sourceScopeItem}>
      {managementApiDescription ? (
        <Tooltip content={managementApiDescription} anchorClassName={styles.tooltipAnchor}>
          {itemContent}
        </Tooltip>
      ) : (
        itemContent
      )}
    </div>
  );
}

export default SourceScopeItem;

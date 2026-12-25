import { onKeyDownHandler } from '@logto/shared/a11y';
import { type Nullable } from '@silverhand/essentials';
import classNames from 'classnames';
import { useState, useCallback } from 'react';
import { useTranslation } from 'react-i18next';

import DownArrowIcon from '@/assets/icons/arrow-down.svg?react';
import CheckMark from '@/assets/icons/check-mark.svg?react';

import styles from './index.module.scss';

export type Scope = {
  id: string;
  name: string;
  description?: Nullable<string>;
  isConsented: boolean;
};

type ScopeGroupProps = {
  readonly groupName: string;
  readonly scopes: Scope[];
  readonly isOnlyGroup: boolean;
  readonly isLegacy: boolean;
  readonly isStatusVisible: boolean;
};

const ScopeGroup = ({
  groupName,
  scopes,
  isOnlyGroup,
  isLegacy,
  isStatusVisible,
}: ScopeGroupProps) => {
  const { t } = useTranslation();
  const isFullyConsented = isStatusVisible && scopes.every(({ isConsented }) => isConsented);
  const [expanded, setExpanded] = useState(isOnlyGroup || (!isLegacy && !isFullyConsented));

  const renderStatus = (isConsented: boolean) => (
    <span className={classNames(styles.status, isConsented && styles.consented)}>
      {t(isConsented ? 'description.consented' : 'description.consent_required')}
    </span>
  );

  const toggle = useCallback(() => {
    setExpanded((previous) => !previous);
  }, []);

  return (
    <div className={classNames(styles.scopeGroup, !isLegacy && styles.incremental)}>
      <div
        className={styles.scopeGroupHeader}
        role="button"
        aria-expanded={expanded}
        tabIndex={0}
        onClick={toggle}
        onKeyDown={onKeyDownHandler(toggle)}
      >
        {isLegacy && <CheckMark className={styles.check} />}
        <div className={classNames(styles.scopeGroupName, isFullyConsented && styles.consented)}>
          {groupName}
        </div>
        {isFullyConsented && renderStatus(true)}
        <DownArrowIcon className={styles.toggleButton} data-expanded={expanded} />
      </div>
      {expanded && (
        <ul className={styles.scopesList}>
          {scopes.map(({ id, name, description, isConsented }) => (
            <li key={id} className={classNames(styles.scopeItem, isConsented && styles.consented)}>
              <span>{description ?? name}</span>
              {isStatusVisible && !isFullyConsented && renderStatus(isConsented)}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
};

export default ScopeGroup;

import { onKeyDownHandler } from '@logto/shared/a11y';
import classNames from 'classnames';
import { type KeyboardEvent, type MouseEventHandler } from 'react';

import Code from '@/assets/icons/code.svg?react';
import DeleteIcon from '@/assets/icons/delete.svg?react';
import Button from '@/ds-components/Button';
import DynamicT from '@/ds-components/DynamicT';
import Tag from '@/ds-components/Tag';
import useCurrentTenantScopes from '@/hooks/use-current-tenant-scopes';
import useTenantPathname from '@/hooks/use-tenant-pathname';

import { type ActionCatalogItem } from './constants';
import styles from './index.module.scss';
import { type ActionConfig, ActionPageMode } from './types';
import { getActionPagePath } from './utils';

type Props = ActionCatalogItem & {
  readonly config?: ActionConfig;
  readonly onDelete?: () => void;
};

function ActionCard({ actionType, name, description, config, onDelete }: Props) {
  const { navigate } = useTenantPathname();
  const {
    access: { isReadOnly },
  } = useCurrentTenantScopes();
  const isConfigured = Boolean(config);
  const isEnabled = config?.value.enabled === true;
  // A card that is not set up opens its create page, which a read-only member cannot use.
  const isClickable = isConfigured || !isReadOnly;

  const goToDetail = () => {
    void navigate(
      getActionPagePath(actionType, isConfigured ? ActionPageMode.Edit : ActionPageMode.Create)
    );
  };

  const handleDeleteClick: MouseEventHandler<HTMLButtonElement> = (event) => {
    event.stopPropagation();
    onDelete?.();
  };

  return (
    <div
      className={classNames(styles.card, !isClickable && styles.nonClickable)}
      {...(isClickable && {
        role: 'button',
        tabIndex: 0,
        onClick: goToDetail,
        onKeyDown: (event: KeyboardEvent<HTMLDivElement>) => {
          // Nested controls (e.g. Delete) also bubble Space/Enter; only activate the
          // card when it is the event target so child buttons keep their own keys.
          if (event.target !== event.currentTarget) {
            return;
          }

          onKeyDownHandler(goToDetail)(event);
        },
      })}
    >
      <div className={styles.iconContainer}>
        <Code className={styles.icon} />
      </div>
      <div className={styles.cardContent}>
        <div className={styles.cardHeader}>
          <div className={styles.name}>
            <DynamicT forKey={name} />
          </div>
          <div className={styles.tags}>
            {isConfigured ? (
              <>
                <Tag type="state" status="success" variant="plain" size="small">
                  <DynamicT forKey="actions.status.configured" />
                </Tag>
                <Tag
                  type="state"
                  status={isEnabled ? 'success' : 'info'}
                  variant="plain"
                  size="small"
                >
                  <DynamicT
                    forKey={isEnabled ? 'actions.status.enabled' : 'actions.status.disabled'}
                  />
                </Tag>
              </>
            ) : (
              <Tag type="state" status="info" variant="plain" size="small">
                <DynamicT forKey="actions.status.not_configured" />
              </Tag>
            )}
          </div>
        </div>
        <div className={styles.description}>
          <DynamicT forKey={description} />
        </div>
        {isConfigured && onDelete && !isReadOnly && (
          <div className={styles.actions}>
            <Button
              className={styles.danger}
              icon={<DeleteIcon className={styles.actionIcon} />}
              type="text"
              size="small"
              title="general.delete"
              onClick={handleDeleteClick}
            />
          </div>
        )}
      </div>
    </div>
  );
}

export default ActionCard;

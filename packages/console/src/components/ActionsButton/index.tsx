import { type AdminConsoleKey } from '@logto/phrases';
import { condArray } from '@silverhand/essentials';
import { type ReactElement, type ReactNode, useCallback, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';

import Delete from '@/assets/icons/delete.svg?react';
import Edit from '@/assets/icons/edit.svg?react';
import More from '@/assets/icons/more.svg?react';
import ActionMenu, { ActionMenuItem } from '@/ds-components/ActionMenu';
import type { ButtonType } from '@/ds-components/Button';
import ConfirmModal from '@/ds-components/ConfirmModal';
import DangerousRaw from '@/ds-components/DangerousRaw';
import DynamicT from '@/ds-components/DynamicT';
import useActionTranslation from '@/hooks/use-action-translation';
import useCurrentTenantScopes from '@/hooks/use-current-tenant-scopes';

import styles from './index.module.scss';

type ActionItemConfirmation = {
  /** Content displayed in the confirmation modal. */
  readonly content: AdminConsoleKey | ReactElement;
  /** Confirm button label; defaults to `'general.confirm'`. */
  readonly confirmButtonText?: AdminConsoleKey | ReactElement<typeof DangerousRaw>;
  /** Confirm button style; defaults to `'danger'`. */
  readonly confirmButtonType?: ButtonType;
  /** Confirmation modal title; defaults to `'general.reminder'`. */
  readonly title?: AdminConsoleKey | ReactElement<typeof DangerousRaw>;
};

export type ActionItem = {
  /** Unique identifier for the menu item. */
  readonly key: string;
  /** Menu item label (translation key or `DangerousRaw`). */
  readonly label: AdminConsoleKey | ReactElement<typeof DangerousRaw>;
  /** Leading icon displayed before the label. */
  readonly icon?: ReactNode;
  /** Optional className applied to the leading icon wrapper. */
  readonly iconClassName?: string;
  /** Visual variant of the menu item. */
  readonly type?: 'default' | 'danger';
  /** Disables the menu item when true. */
  readonly isDisabled?: boolean;
  /** Tooltip shown when the menu item is disabled. */
  readonly tooltip?: ReactNode;
  /** Optional confirmation dialog config; when provided, `onClick` runs only after confirmation. */
  readonly confirmation?: ActionItemConfirmation;
  /** Callback executed when the item is clicked (or confirmed when `confirmation` is set). */
  readonly onClick: () => void | Promise<void>;
};

type BaseProps = {
  /** Optional size override for the overflow trigger button. */
  readonly iconSize?: 'small' | 'medium' | 'large';
};

type StandardActionsProps = BaseProps & {
  /** A function that will be called when the user confirms the deletion. If not provided,
   * the delete button will not be displayed.
   */
  readonly onDelete?: () => void | Promise<void>;
  /**
   * A function that will be called when the user clicks the edit button. If not provided,
   * the edit button will not be displayed.
   */
  readonly onEdit?: () => void | Promise<void>;
  /** The translation key of the content that will be displayed in the confirmation modal. */
  readonly deleteConfirmation: AdminConsoleKey;
  /** The name of the field that is being operated. */
  readonly fieldName: AdminConsoleKey;
  /** Overrides the default translations of the edit and delete buttons. */
  readonly textOverrides?: {
    /** The translation key of the edit button. */
    edit?: AdminConsoleKey;
    /** The translation key of the delete button. */
    delete?: AdminConsoleKey;
    /** The translation key of the confirmation modal primary button. */
    deleteConfirmation?: AdminConsoleKey;
  };
  readonly items?: never;
};

type CustomActionsProps = BaseProps & {
  /** Declarative list of row action items (supports custom actions and per-item confirmations). */
  readonly items: readonly ActionItem[];
};

type Props = StandardActionsProps | CustomActionsProps;

/**
 * A row action menu displaying a three-dot icon that opens either:
 *
 * - Standard `Edit` / `Delete` actions (`onEdit`, `onDelete`), or
 * - Custom declarative `items` (with optional per-item confirmation modals).
 *
 * Stops click propagation so row actions do not trigger clickable table row handlers, and
 * renders nothing for read-only members or when no actions are available.
 */
function ActionsButton(props: Props) {
  const { iconSize } = props;
  const { t } = useTranslation(undefined, { keyPrefix: 'admin_console' });
  const tAction = useActionTranslation();
  const {
    access: { isReadOnly },
  } = useCurrentTenantScopes();
  const [pendingConfirmItem, setPendingConfirmItem] = useState<ActionItem>();
  const [isConfirming, setIsConfirming] = useState(false);

  const items = useMemo<readonly ActionItem[]>(() => {
    if ('items' in props && props.items !== undefined) {
      return props.items;
    }

    const { onEdit, onDelete, deleteConfirmation, fieldName, textOverrides } = props;

    return condArray<ActionItem>(
      onEdit && {
        key: 'edit',
        icon: <Edit />,
        iconClassName: styles.icon,
        label: textOverrides?.edit ?? <DangerousRaw>{tAction('edit', fieldName)}</DangerousRaw>,
        onClick: onEdit,
      },
      onDelete && {
        key: 'delete',
        icon: <Delete />,
        type: 'danger',
        label: textOverrides?.delete ?? <DangerousRaw>{tAction('delete', fieldName)}</DangerousRaw>,
        confirmation: {
          content: deleteConfirmation,
          confirmButtonText: textOverrides?.deleteConfirmation ?? 'general.delete',
        },
        onClick: onDelete,
      }
    );
  }, [props, tAction]);

  const handleConfirm = useCallback(async () => {
    if (!pendingConfirmItem || isConfirming) {
      return;
    }

    setIsConfirming(true);
    try {
      await pendingConfirmItem.onClick();
    } finally {
      setIsConfirming(false);
      setPendingConfirmItem(undefined);
    }
  }, [isConfirming, pendingConfirmItem]);

  if (isReadOnly || items.length === 0) {
    return null;
  }

  return (
    // eslint-disable-next-line jsx-a11y/click-events-have-key-events, jsx-a11y/no-static-element-interactions -- Stop clicks on row actions and their portaled menus/modals from bubbling to clickable table rows.
    <div
      className={styles.actions}
      onClick={(event) => {
        event.stopPropagation();
      }}
    >
      <ActionMenu
        icon={<More className={styles.icon} />}
        iconSize={iconSize}
        title={t('general.more_options')}
      >
        {items.map((item) => (
          <ActionMenuItem
            key={item.key}
            icon={item.icon}
            iconClassName={item.iconClassName ?? (item.type === 'danger' ? undefined : styles.icon)}
            type={item.type}
            isDisabled={item.isDisabled}
            tooltip={item.tooltip}
            onClick={() => {
              if (item.confirmation) {
                setPendingConfirmItem(item);
                return;
              }
              void item.onClick();
            }}
          >
            {typeof item.label === 'string' ? <DynamicT forKey={item.label} /> : item.label}
          </ActionMenuItem>
        ))}
      </ActionMenu>
      {pendingConfirmItem?.confirmation && (
        <ConfirmModal
          isOpen
          title={pendingConfirmItem.confirmation.title}
          confirmButtonType={pendingConfirmItem.confirmation.confirmButtonType}
          confirmButtonText={pendingConfirmItem.confirmation.confirmButtonText ?? 'general.confirm'}
          isLoading={isConfirming}
          onCancel={() => {
            if (!isConfirming) {
              setPendingConfirmItem(undefined);
            }
          }}
          onConfirm={handleConfirm}
        >
          {typeof pendingConfirmItem.confirmation.content === 'string' ? (
            <DynamicT forKey={pendingConfirmItem.confirmation.content} />
          ) : (
            pendingConfirmItem.confirmation.content
          )}
        </ConfirmModal>
      )}
    </div>
  );
}

export default ActionsButton;

import Button, { type ButtonType } from '@experience/shared/components/Button';
import DynamicT from '@experience/shared/components/DynamicT';
import classNames from 'classnames';
import type { TFuncKey } from 'i18next';
import type { ReactNode } from 'react';
import ReactModal from 'react-modal';

import styles from './index.module.scss';

type Props = {
  readonly isOpen: boolean;
  readonly title: TFuncKey;
  readonly children: ReactNode;
  readonly confirmText?: TFuncKey;
  readonly confirmButtonType?: ButtonType;
  readonly cancelText?: TFuncKey;
  readonly isLoading?: boolean;
  readonly isScrollable?: boolean;
  /** Whether Esc or an overlay click closes the modal via `onCancel`. Defaults to `true`. */
  readonly isDismissible?: boolean;
  readonly onConfirm: () => void;
  readonly onCancel: () => void;
};

const ConfirmModal = ({
  isOpen,
  title,
  children,
  confirmText = 'action.continue',
  confirmButtonType = 'primary',
  cancelText = 'action.cancel',
  isLoading,
  isScrollable,
  isDismissible = true,
  onConfirm,
  onCancel,
}: Props) => {
  return (
    <ReactModal
      shouldCloseOnEsc={isDismissible}
      shouldCloseOnOverlayClick={isDismissible}
      isOpen={isOpen}
      className={classNames(styles.modal, isScrollable && styles.scrollable)}
      overlayClassName={styles.overlay}
      onRequestClose={onCancel}
    >
      <div className={styles.header}>
        <DynamicT forKey={title} />
      </div>
      <div className={styles.content}>{children}</div>
      <div className={styles.footer}>
        <Button title={cancelText} type="secondary" onClick={onCancel} />
        <Button
          title={confirmText}
          type={confirmButtonType}
          isLoading={isLoading}
          onClick={onConfirm}
        />
      </div>
    </ReactModal>
  );
};

export default ConfirmModal;

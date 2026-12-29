import classNames from 'classnames';
import {
  type CSSProperties,
  type ForwardedRef,
  type KeyboardEventHandler,
  forwardRef,
  useMemo,
  useState,
} from 'react';
import { useTranslation } from 'react-i18next';

import Copy from '@/assets/icons/copy.svg?react';
import EyeClosed from '@/assets/icons/eye-closed.svg?react';
import Eye from '@/assets/icons/eye.svg?react';
import useCopyToClipboard from '@/hooks/use-copy-to-clipboard';

import IconButton from '../IconButton';
import { Tooltip } from '../Tip';

import styles from './index.module.scss';

type Props = {
  readonly value: string;
  readonly className?: string;
  readonly style?: CSSProperties;
  readonly valueStyle?: CSSProperties;
  readonly variant?: 'text' | 'contained' | 'border' | 'icon';
  readonly hasVisibilityToggle?: boolean;
  readonly size?: 'default' | 'small';
  readonly displayType?: 'block' | 'inline';
  readonly isWordWrapAllowed?: boolean;
  readonly onToggleVisibility?: (isVisible: boolean) => void;
};

type CopyState = 'copy' | 'copying' | 'copied';

// Keep activation keys inside the row's controls without canceling the native button click.
const stopActivationKeys: KeyboardEventHandler<HTMLDivElement> = (event) => {
  if (event.key === 'Enter' || event.key === ' ') {
    event.stopPropagation();
  }
};

function CopyToClipboard(
  {
    value,
    className,
    style,
    valueStyle,
    hasVisibilityToggle,
    variant = 'contained',
    size = 'default',
    isWordWrapAllowed = false,
    displayType = 'inline',
    onToggleVisibility,
  }: Props,
  ref: ForwardedRef<HTMLDivElement>
) {
  const copyToClipboard = useCopyToClipboard();
  const [copyState, setCopyState] = useState<CopyState>('copy');
  const { t } = useTranslation(undefined, { keyPrefix: 'admin_console.general' });
  const [showHiddenContent, setShowHiddenContent] = useState(false);

  const displayValue = useMemo(() => {
    if (!hasVisibilityToggle || showHiddenContent) {
      return value;
    }

    return <span className={styles.dot}>{'•'.repeat(value.length)}</span>;
  }, [hasVisibilityToggle, showHiddenContent, value]);

  const resetCopyState = () => {
    setCopyState('copy');
  };

  const copy = async () => {
    setCopyState('copying');
    const copied = await copyToClipboard(value);
    setCopyState(copied ? 'copied' : 'copy');
  };

  const toggleHiddenContent = () => {
    setShowHiddenContent((previous) => !previous);
    onToggleVisibility?.(!showHiddenContent);
  };

  return (
    <div
      ref={ref}
      className={classNames(
        styles.container,
        styles[variant],
        styles[size],
        styles[displayType],
        className
      )}
      role="presentation"
      style={style}
      onKeyDown={stopActivationKeys}
      onKeyUp={stopActivationKeys}
      onClick={(event) => {
        event.stopPropagation();
      }}
    >
      <div className={styles.row}>
        {variant !== 'icon' && (
          <div
            className={classNames(styles.content, isWordWrapAllowed && styles.wrapContent)}
            style={{ width: `${value.length}ch`, ...valueStyle }}
          >
            {displayValue}
          </div>
        )}
        {hasVisibilityToggle && (
          <Tooltip content={t(showHiddenContent ? 'hide' : 'view')}>
            <IconButton
              className={styles.iconButton}
              iconClassName={styles.icon}
              size="small"
              aria-label={t(showHiddenContent ? 'hide' : 'view')}
              onClick={toggleHiddenContent}
            >
              {showHiddenContent ? <EyeClosed /> : <Eye />}
            </IconButton>
          </Tooltip>
        )}
        <Tooltip isSuccessful={copyState === 'copied'} content={t(copyState)}>
          <IconButton
            className={styles.iconButton}
            iconClassName={styles.icon}
            size="small"
            aria-label={t('copy')}
            onBlur={resetCopyState}
            onMouseLeave={resetCopyState}
            onClick={copy}
          >
            <Copy />
          </IconButton>
        </Tooltip>
      </div>
    </div>
  );
}

export default forwardRef(CopyToClipboard);

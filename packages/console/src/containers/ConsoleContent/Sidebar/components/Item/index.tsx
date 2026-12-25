import classNames from 'classnames';
import type { TFuncKey } from 'i18next';
import type { ReactNode } from 'react';
import { useEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';

import useMatchTenantPath from '@/hooks/use-tenant-pathname';

import styles from './index.module.scss';

const preloadDelay = 100;

type Props = {
  readonly icon?: ReactNode;
  readonly titleKey: TFuncKey<'translation', 'admin_console.tabs'>;
  readonly modal?: (isOpen: boolean, onCancel: () => void) => ReactNode;
  readonly externalLink?: string;
  readonly path: string;
  readonly preload?: () => void;
};

function Item({ icon, titleKey, modal, externalLink, path, preload }: Props) {
  const { t } = useTranslation(undefined, {
    keyPrefix: 'admin_console.tabs',
  });
  const { getPathname, match } = useMatchTenantPath();
  const pathname = '/' + path;
  const [isOpen, setIsOpen] = useState(false);
  const [isHovered, setIsHovered] = useState(false);
  const [isFocused, setIsFocused] = useState(false);
  // A detail route highlights its parent, but the list page can still be cold.
  const shouldPreload = (isHovered || isFocused) && !match(pathname, true);

  useEffect(() => {
    if (!shouldPreload || !preload) {
      return;
    }

    const timer = window.setTimeout(preload, preloadDelay);
    return () => {
      window.clearTimeout(timer);
    };
  }, [preload, shouldPreload]);

  const content = useMemo(
    () => (
      <>
        {icon && <div className={styles.icon}>{icon}</div>}
        <div className={styles.title}>{t(titleKey)}</div>
      </>
    ),
    [icon, t, titleKey]
  );

  if (modal) {
    return (
      <>
        <button
          className={styles.row}
          onClick={() => {
            setIsOpen(true);
          }}
        >
          {content}
        </button>
        {modal(isOpen, () => {
          setIsOpen(false);
        })}
      </>
    );
  }

  if (externalLink) {
    return (
      <a href={externalLink} target="_blank" className={styles.row} rel="noopener">
        {content}
      </a>
    );
  }

  return (
    <Link
      to={getPathname(pathname)}
      className={classNames(styles.row, match(pathname) && styles.active)}
      onPointerEnter={({ pointerType }) => {
        setIsHovered(pointerType !== 'touch');
      }}
      onPointerLeave={() => {
        setIsHovered(false);
      }}
      onFocus={({ currentTarget }) => {
        setIsFocused(currentTarget.matches(':focus-visible'));
      }}
      onBlur={() => {
        setIsFocused(false);
      }}
    >
      {content}
    </Link>
  );
}

export default Item;

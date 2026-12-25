import { onKeyDownHandler } from '@logto/shared/a11y';
import classNames from 'classnames';
import type { ReactEventHandler, ReactNode } from 'react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';

import Close from '@/assets/icons/close.svg?react';
import KeyboardArrowDown from '@/assets/icons/keyboard-arrow-down.svg?react';
import KeyboardArrowUp from '@/assets/icons/keyboard-arrow-up.svg?react';
import SearchIcon from '@/assets/icons/search.svg?react';
import Tick from '@/assets/icons/tick.svg?react';
import { useReadOnlyField } from '@/contexts/ReadOnlyFieldScope';
import useWindowResize from '@/hooks/use-window-resize';

import Dropdown, { DropdownItem } from '../Dropdown';
import IconButton from '../IconButton';

import styles from './index.module.scss';

export type Option<T> = {
  value: T;
  title: ReactNode;
  /** Render a richer menu item while keeping the selected title compact and searchable. */
  dropdownTitle?: ReactNode;
};

type Props<T> = {
  readonly className?: string;
  readonly value?: T;
  readonly options: Array<Option<T>>;
  readonly onChange?: (value?: T) => void;
  readonly isReadOnly?: boolean;
  readonly error?: ReactNode;
  readonly placeholder?: ReactNode;
  readonly isClearable?: boolean;
  readonly size?: 'small' | 'medium' | 'large';
  readonly isSearchEnabled?: boolean;
  readonly isDropdownFullWidth?: boolean;
  readonly hasSelectedOptionIndicator?: boolean;
};

function Select<T extends string>({
  className,
  value,
  options,
  onChange,
  isReadOnly,
  error,
  placeholder,
  isClearable,
  size = 'large',
  isSearchEnabled,
  isDropdownFullWidth = true,
  hasSelectedOptionIndicator,
}: Props<T>) {
  const { t } = useTranslation(undefined, { keyPrefix: 'admin_console' });
  const isReadOnlyField = useReadOnlyField();
  const isSelectionReadOnly = Boolean(isReadOnly) || isReadOnlyField;
  const [isOpen, setIsOpen] = useState(false);
  const [searchInputValue, setSearchInputValue] = useState('');
  const [searchInputContainerStyles, setSearchInputContainerStyles] = useState({});
  const anchorRef = useRef<HTMLInputElement>(null);
  const current = options.find((option) => value && option.value === value);
  const filteredOptions = useMemo(() => {
    const query = searchInputValue.trim().toLocaleLowerCase();
    if (!query) {
      return options;
    }
    return options.filter(({ value, title }) => {
      if (value.toLocaleLowerCase().includes(query)) {
        return true;
      }
      if (typeof title === 'string' && title.toLocaleLowerCase().includes(query)) {
        return true;
      }
      return false;
    });
  }, [searchInputValue, options]);

  const handleSelect = (value: T) => {
    onChange?.(value);
    setIsOpen(false);
  };

  const handleClear: ReactEventHandler<HTMLButtonElement> = (event) => {
    onChange?.(undefined);
    setIsOpen(false);
    event.stopPropagation();
  };

  const getSearchInputContainerStyles = () => {
    if (!anchorRef.current) {
      return {};
    }
    const element = anchorRef.current;
    const cs = getComputedStyle(element);
    const paddingX =
      Number.parseFloat(cs.paddingInlineStart) + Number.parseFloat(cs.paddingInlineEnd);
    const paddingY = Number.parseFloat(cs.paddingTop) + Number.parseFloat(cs.paddingBottom);
    const borderX = Number.parseFloat(cs.borderLeftWidth) + Number.parseFloat(cs.borderRightWidth);
    const borderY = Number.parseFloat(cs.borderTopWidth) + Number.parseFloat(cs.borderBottomWidth);
    return {
      position: 'fixed',
      width: `${element.offsetWidth - paddingX - borderX}px`,
      height: `${element.offsetHeight - paddingY - borderY}px`,
      top: `${
        element.getBoundingClientRect().top +
        Number.parseFloat(cs.borderTopWidth) +
        Number.parseFloat(cs.paddingTop)
      }px`,
      left: `${
        element.getBoundingClientRect().left +
        Number.parseFloat(cs.borderLeftWidth) +
        Number.parseFloat(cs.paddingInlineStart)
      }px`,
      backgroundColor: cs.backgroundColor,
    };
  };

  useWindowResize(() => {
    setSearchInputContainerStyles(getSearchInputContainerStyles());
  });

  useEffect(() => {
    if (isOpen) {
      anchorRef.current?.scrollIntoView({ block: 'nearest' });
      setSearchInputContainerStyles(getSearchInputContainerStyles());
    }
  }, [isOpen]);

  return (
    <>
      <div
        ref={anchorRef}
        className={classNames(
          styles.select,
          styles[size],
          isOpen && styles.open,
          isSelectionReadOnly && styles.readOnly,
          Boolean(error) && styles.error,
          isClearable && value && styles.clearable,
          className
        )}
        role="button"
        aria-disabled={isSelectionReadOnly ? true : undefined}
        tabIndex={isSelectionReadOnly ? -1 : 0}
        onKeyDown={onKeyDownHandler(() => {
          if (!isSelectionReadOnly) {
            setIsOpen(true);
          }
        })}
        onClick={() => {
          if (!isSelectionReadOnly) {
            setIsOpen(true);
          }
        }}
      >
        <div className={styles.title}>{current?.title ?? placeholder}</div>
        {isClearable && !isSelectionReadOnly && (
          <IconButton
            className={classNames(styles.icon, styles.clear)}
            size="small"
            onClick={handleClear}
          >
            <Close />
          </IconButton>
        )}
        <div className={classNames(styles.icon, styles.arrow)}>
          {isOpen ? <KeyboardArrowUp /> : <KeyboardArrowDown />}
        </div>
      </div>
      {Boolean(error) && typeof error !== 'boolean' && (
        <div className={styles.errorMessage}>{error}</div>
      )}
      <Dropdown
        isFullWidth={isDropdownFullWidth}
        anchorRef={anchorRef}
        className={styles.dropdown}
        isOpen={isOpen}
        onClose={() => {
          setIsOpen(false);
          setSearchInputValue('');
        }}
      >
        {isSearchEnabled && isOpen && (
          <div style={searchInputContainerStyles} className={styles.searchInputContainer}>
            <SearchIcon className={styles.search} />
            <input
              ref={(input) => input?.focus()}
              className={styles.searchInput}
              value={searchInputValue}
              role="searchbox"
              autoComplete="off"
              placeholder={t('general.type_to_search')}
              onChange={(event) => {
                setSearchInputValue(event.target.value);
              }}
              onClick={(event) => {
                event.stopPropagation();
              }}
            />
          </div>
        )}
        {filteredOptions.map(({ value: optionValue, title, dropdownTitle }) => (
          <DropdownItem
            key={optionValue}
            className={classNames(
              hasSelectedOptionIndicator && styles.optionWithIndicator,
              hasSelectedOptionIndicator && value === optionValue && styles.selectedOption
            )}
            icon={
              hasSelectedOptionIndicator && (
                <Tick
                  className={classNames(value !== optionValue && styles.hiddenSelectedOptionIcon)}
                />
              )
            }
            iconClassName={hasSelectedOptionIndicator ? styles.selectedOptionIcon : undefined}
            onClick={() => {
              handleSelect(optionValue);
            }}
          >
            {dropdownTitle ?? title}
          </DropdownItem>
        ))}
      </Dropdown>
    </>
  );
}

export default Select;

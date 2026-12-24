import { onKeyDownHandler } from '@logto/shared/a11y';
import classNames from 'classnames';
import type { TFuncKey } from 'i18next';
import type { ReactNode, AnchorHTMLAttributes, KeyboardEvent } from 'react';

import DynamicT from '@/shared/components/DynamicT';

import styles from './index.module.scss';

export type Props = AnchorHTMLAttributes<HTMLAnchorElement> & {
  readonly className?: string;
  readonly children?: ReactNode;
  readonly text?: TFuncKey;
  readonly icon?: ReactNode;
  readonly type?: 'primary' | 'secondary';
};

// Browsers leave an anchor without `href` out of the tab order and ignore key presses on it.
const actionLinkProps = {
  role: 'button',
  tabIndex: 0,
  onKeyDown: onKeyDownHandler(({ currentTarget }: KeyboardEvent<HTMLAnchorElement>) => {
    currentTarget.click();
  }),
};

const TextLink = ({ className, children, text, icon, type = 'primary', ...rest }: Props) => {
  return (
    <a
      className={classNames(styles.link, styles[type], className)}
      {...(!rest.href && rest.onClick && actionLinkProps)}
      {...rest}
      rel="noopener"
    >
      {icon}
      {children ?? <DynamicT forKey={text} />}
    </a>
  );
};

export default TextLink;

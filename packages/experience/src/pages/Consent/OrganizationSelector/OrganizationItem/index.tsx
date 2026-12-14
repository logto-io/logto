import { type ConsentInfoResponse } from '@logto/schemas';
import classNames from 'classnames';
import { type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';

import CheckMark from '@/assets/icons/check-mark.svg?react';
import OrganizationIcon from '@/assets/icons/organization-icon.svg?react';
import { onKeyDownHandler } from '@/shared/utils/a11y';

import styles from './index.module.scss';

export type Organization = Exclude<ConsentInfoResponse['organizations'], undefined>[number];

type OrganizationItemProps = {
  readonly className?: string;
  readonly organization: Organization | undefined;
  readonly onSelect?: () => void;
  readonly isSelected?: boolean;
  readonly isIncrementalConsentEnabled?: boolean;
  readonly suffixElement?: ReactNode;
};

const OrganizationItem = ({
  organization,
  onSelect,
  isSelected,
  isIncrementalConsentEnabled,
  suffixElement,
  className,
}: OrganizationItemProps) => {
  const { t } = useTranslation();

  return (
    <div
      className={classNames(styles.organizationItem, onSelect && styles.interactive, className)}
      data-selected={isSelected}
      {...(onSelect && {
        role: 'button',
        tabIndex: 0,
        onClick: onSelect,
        onKeyDown: onKeyDownHandler(onSelect),
      })}
    >
      {isSelected ? (
        <CheckMark className={styles.icon} />
      ) : (
        <OrganizationIcon className={styles.icon} />
      )}
      <div className={styles.organizationName}>
        {organization?.name ?? t('description.search_organizations')}
      </div>
      {isIncrementalConsentEnabled && organization?.isConsentRequired === false && (
        <span className={styles.connectedBadge}>{t('description.organization_connected')}</span>
      )}
      {isIncrementalConsentEnabled &&
        organization?.isConsentRequired &&
        isSelected !== undefined && (
          <span className={styles.requestBadge}>{t('description.new_permissions_requested')}</span>
        )}
      {suffixElement}
    </div>
  );
};

export default OrganizationItem;

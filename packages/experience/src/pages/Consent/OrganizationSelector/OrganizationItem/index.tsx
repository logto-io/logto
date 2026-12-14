import { type ConsentInfoResponse } from '@logto/schemas';
import classNames from 'classnames';
import { type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';

import CheckMark from '@/assets/icons/check-mark.svg?react';
import OrganizationIcon from '@/assets/icons/organization-icon.svg?react';
import { onKeyDownHandler } from '@/shared/utils/a11y';

import { getOrganizationConsentStatus } from '../../util';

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
  const status =
    isIncrementalConsentEnabled && organization && getOrganizationConsentStatus(organization);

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
      {status && (isSelected !== undefined || status === 'consented') && (
        <span className={status === 'consented' ? styles.consentedBadge : styles.requestBadge}>
          {t(`description.${status}`)}
        </span>
      )}
      {suffixElement}
    </div>
  );
};

export default OrganizationItem;

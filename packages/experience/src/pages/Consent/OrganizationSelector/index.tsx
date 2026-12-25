import classNames from 'classnames';
import { useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';

import ExpandableIcon from '@/assets/icons/expandable-icon.svg?react';

import ResourceScopeGroups from '../ResourceScopeGroups';
import { sortOrganizationResourceScopes } from '../util';

import OrganizationItem, { type Organization } from './OrganizationItem';
import OrganizationSelectorModal from './OrganizationSelectorModal';
import styles from './index.module.scss';

export { type Organization } from './OrganizationItem';

type Props = {
  readonly organizations: Organization[];
  readonly selectedOrganization: Organization | undefined;
  readonly hasConsentedScopes: boolean;
  readonly onSelect: (organization: Organization) => void;
  readonly isIncrementalConsentEnabled?: boolean;
  readonly isReadOnly?: boolean;
  readonly className?: string;
};

const OrganizationSelector = ({
  organizations,
  selectedOrganization,
  hasConsentedScopes,
  onSelect,
  isIncrementalConsentEnabled = false,
  isReadOnly = false,
  className,
}: Props) => {
  const { t } = useTranslation();
  const parentElementRef = useRef<HTMLDivElement>(null);
  const [showDropdown, setShowDropdown] = useState(false);

  const missingResourceScopes = useMemo(
    () => sortOrganizationResourceScopes(selectedOrganization?.missingResourceScopes),
    [selectedOrganization?.missingResourceScopes]
  );

  const consentedResourceScopes = useMemo(
    () =>
      isIncrementalConsentEnabled && selectedOrganization?.consentedResourceScopes
        ? sortOrganizationResourceScopes(selectedOrganization.consentedResourceScopes)
        : undefined,
    [isIncrementalConsentEnabled, selectedOrganization?.consentedResourceScopes]
  );

  if (organizations.length === 0) {
    return null;
  }

  const showScopePanel =
    missingResourceScopes.length > 0 || Boolean(consentedResourceScopes?.length);

  return (
    <div className={className}>
      <div className={styles.title}>{t(`description.authorize_organization_access`)}</div>
      {selectedOrganization && showScopePanel && (
        <div className={styles.scopeListWrapper}>
          <ResourceScopeGroups
            key={selectedOrganization.id}
            missingResourceScopes={missingResourceScopes}
            consentedResourceScopes={consentedResourceScopes}
            hasConsentedScopes={hasConsentedScopes}
          />
        </div>
      )}
      <div
        ref={parentElementRef}
        className={classNames(styles.cardWrapper, showScopePanel && styles.withoutTopRadius)}
        data-active={!isReadOnly && showDropdown}
      >
        <OrganizationItem
          organization={selectedOrganization}
          suffixElement={!isReadOnly && <ExpandableIcon className={styles.expandButton} />}
          onSelect={
            isReadOnly
              ? undefined
              : () => {
                  setShowDropdown(true);
                }
          }
        />
      </div>
      {!isReadOnly && (
        <OrganizationSelectorModal
          isOpen={showDropdown}
          parentElementRef={parentElementRef}
          organizations={organizations}
          selectedOrganization={selectedOrganization}
          isIncrementalConsentEnabled={isIncrementalConsentEnabled}
          onSelect={onSelect}
          onClose={() => {
            setShowDropdown(false);
          }}
        />
      )}
    </div>
  );
};

export default OrganizationSelector;

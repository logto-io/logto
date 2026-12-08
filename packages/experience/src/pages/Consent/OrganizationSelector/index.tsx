import classNames from 'classnames';
import { useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';

import ExpandableIcon from '@/assets/icons/expandable-icon.svg?react';

import { sortOrganizationResourceScopes } from '../util';

import OrganizationItem, { type Organization } from './OrganizationItem';
import OrganizationScopesPanel from './OrganizationScopesPanel';
import OrganizationSelectorModal from './OrganizationSelectorModal';
import styles from './index.module.scss';

export { type Organization } from './OrganizationItem';

type Props = {
  readonly organizations: Organization[];
  readonly selectedOrganization: Organization | undefined;
  readonly onSelect: (organization: Organization) => void;
  readonly isIncrementalConsentEnabled?: boolean;
  readonly isReadOnly?: boolean;
  readonly isScopesLoading?: boolean;
  readonly hasScopesError?: boolean;
  readonly onRetryLoadScopes?: () => void;
  readonly className?: string;
};

const OrganizationSelector = ({
  organizations,
  selectedOrganization,
  onSelect,
  isIncrementalConsentEnabled = false,
  isReadOnly = false,
  isScopesLoading = false,
  hasScopesError = false,
  onRetryLoadScopes,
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
      isIncrementalConsentEnabled
        ? sortOrganizationResourceScopes(selectedOrganization?.consentedResourceScopes)
        : [],
    [isIncrementalConsentEnabled, selectedOrganization?.consentedResourceScopes]
  );

  if (organizations.length === 0 || !selectedOrganization) {
    return null;
  }

  const showScopePanel = isIncrementalConsentEnabled
    ? Boolean(
        isScopesLoading ||
          hasScopesError ||
          missingResourceScopes.length > 0 ||
          consentedResourceScopes.length > 0
      )
    : missingResourceScopes.length > 0;

  return (
    <div className={className}>
      <div className={styles.title}>{t(`description.authorize_organization_access`)}</div>
      {showScopePanel && (
        <OrganizationScopesPanel
          organizationId={selectedOrganization.id}
          missingResourceScopes={missingResourceScopes}
          consentedResourceScopes={consentedResourceScopes}
          isIncrementalConsentEnabled={isIncrementalConsentEnabled}
          isScopesLoading={isScopesLoading}
          hasScopesError={hasScopesError}
          onRetryLoadScopes={onRetryLoadScopes}
        />
      )}
      <div
        ref={parentElementRef}
        className={classNames(styles.cardWrapper, showScopePanel && styles.withoutTopRadius)}
        data-active={!isReadOnly && showDropdown}
      >
        {isReadOnly ? (
          <OrganizationItem
            className={styles.selectedOrganization}
            organization={selectedOrganization}
            isConnectedBadgeVisible={isIncrementalConsentEnabled}
          />
        ) : (
          <OrganizationItem
            className={styles.selectedOrganization}
            organization={selectedOrganization}
            isConnectedBadgeVisible={isIncrementalConsentEnabled}
            suffixElement={<ExpandableIcon className={styles.expandButton} />}
            onSelect={() => {
              setShowDropdown(true);
            }}
          />
        )}
      </div>
      {!isReadOnly && (
        <OrganizationSelectorModal
          isOpen={showDropdown}
          parentElementRef={parentElementRef}
          organizations={organizations}
          selectedOrganization={selectedOrganization}
          isSearchEnabled={isIncrementalConsentEnabled}
          isConnectedBadgeVisible={isIncrementalConsentEnabled}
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

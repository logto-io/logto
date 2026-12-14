import { useState, useCallback, useLayoutEffect, useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import ReactModal from 'react-modal';

import SearchIcon from '@/assets/icons/search-icon.svg?react';
import usePlatform from '@/hooks/use-platform';
import InputField from '@/shared/components/InputFields/InputField';

import { getOrganizationConsentStatus } from '../../util';
import OrganizationItem, { type Organization } from '../OrganizationItem';

import styles from './index.module.scss';

type Props = {
  readonly isOpen: boolean;
  readonly parentElementRef: React.RefObject<HTMLDivElement>;
  readonly organizations: Organization[];
  readonly selectedOrganization: Organization | undefined;
  readonly isIncrementalConsentEnabled?: boolean;
  readonly onSelect: (organization: Organization) => void;
  readonly onClose: () => void;
};

// Matches the `max-height` of `.organizationList`
const MAX_LIST_HEIGHT = 280;
// Up to this many organizations fit in the list without scrolling, so a search field adds nothing.
const MAX_ORGANIZATIONS_WITHOUT_SEARCH = 6;

const OrganizationSelectorModal = ({
  isOpen,
  parentElementRef,
  organizations,
  selectedOrganization,
  isIncrementalConsentEnabled = false,
  onSelect,
  onClose,
}: Props) => {
  const { t } = useTranslation();
  const { isMobile } = usePlatform();
  const [position, setPosition] = useState({});
  const [searchValue, setSearchValue] = useState('');
  const isSearchEnabled =
    isIncrementalConsentEnabled && organizations.length > MAX_ORGANIZATIONS_WITHOUT_SEARCH;

  const handleClose = useCallback(() => {
    setSearchValue('');
    onClose();
  }, [onClose]);

  const filteredOrganizations = useMemo(() => {
    const query = searchValue.trim().toLowerCase();

    if (!isSearchEnabled || !query) {
      return organizations;
    }

    return organizations.filter(
      ({ id, name }) => name.toLowerCase().includes(query) || id.toLowerCase().includes(query)
    );
  }, [isSearchEnabled, organizations, searchValue]);

  const updatePosition = useCallback(() => {
    const parent = parentElementRef.current;

    if (!parent || isMobile || !isOpen) {
      setPosition({});
      return;
    }

    const { top, left, height, width } = parent.getBoundingClientRect();

    // Offset the modal from the parent element
    const offset = 8;

    // The height of each organization item
    const organizationItemHeight = 40;
    // The height of the search input field when enabled
    const searchInputHeight = isSearchEnabled ? 52 : 0;
    // The padding around the modal content
    const organizationModalPadding = 8;
    // The modal border on each side
    const organizationModalBorder = 1;

    // Calculate the max top position so that the modal doesn't go off the screen
    const rawListHeight = organizations.length * organizationItemHeight;
    const listHeight = isIncrementalConsentEnabled
      ? Math.min(rawListHeight, MAX_LIST_HEIGHT)
      : rawListHeight;
    const modalHeight =
      listHeight + searchInputHeight + (organizationModalPadding + organizationModalBorder) * 2;
    const windowHeight = window.innerHeight;
    const maxTop = Math.max(windowHeight - modalHeight, offset);

    setPosition({ top: Math.min(top + height + offset, maxTop), left, width });
  }, [
    organizations.length,
    isMobile,
    isOpen,
    isIncrementalConsentEnabled,
    isSearchEnabled,
    parentElementRef,
  ]);

  useLayoutEffect(() => {
    updatePosition();
    window.addEventListener('resize', updatePosition);

    return () => {
      window.removeEventListener('resize', updatePosition);
    };
  }, [updatePosition, isOpen]);

  return (
    <ReactModal
      isOpen={isOpen}
      overlayClassName={styles.dropdownOverlay}
      className={styles.dropdownModal}
      style={{
        content: {
          ...position,
        },
      }}
      closeTimeoutMS={isMobile ? 300 : 0}
      onRequestClose={handleClose}
    >
      <div className={styles.container}>
        {isSearchEnabled && (
          <InputField
            name="organization-search"
            type="text"
            required={false}
            prefix={<SearchIcon className={styles.searchIcon} />}
            value={searchValue}
            className={styles.searchInputField}
            inputFieldClassName={styles.innerInputField}
            placeholder={t('description.search_organizations')}
            onChange={({ currentTarget }) => {
              setSearchValue(currentTarget.value);
            }}
          />
        )}
        <div className={isIncrementalConsentEnabled ? styles.organizationList : undefined}>
          {filteredOrganizations.map((organization) => (
            <OrganizationItem
              key={organization.id}
              className={styles.organizationItem}
              organization={organization}
              isSelected={organization.id === selectedOrganization?.id}
              suffixElement={
                isIncrementalConsentEnabled && (
                  <span className={styles.consentStatus}>
                    {t(`description.${getOrganizationConsentStatus(organization)}`)}
                  </span>
                )
              }
              onSelect={() => {
                handleClose();
                onSelect(organization);
              }}
            />
          ))}
          {isSearchEnabled && filteredOrganizations.length === 0 && (
            <div className={styles.emptyState}>{t('description.no_organizations_found')}</div>
          )}
        </div>
      </div>
    </ReactModal>
  );
};

export default OrganizationSelectorModal;

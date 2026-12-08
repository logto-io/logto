import { ReservedResource } from '@logto/core-kit';
import { type MissingResourceScopes } from '@logto/schemas';
import classNames from 'classnames';
import { useTranslation } from 'react-i18next';

import LoadingRing from '@/assets/icons/loading-ring.svg?react';

import ScopeGroup from '../ScopeGroup';

import styles from './index.module.scss';

type Props = {
  readonly organizationId: string;
  readonly missingResourceScopes: MissingResourceScopes[];
  readonly consentedResourceScopes: MissingResourceScopes[];
  readonly isIncrementalConsentEnabled: boolean;
  readonly isScopesLoading: boolean;
  readonly hasScopesError: boolean;
  readonly onRetryLoadScopes?: () => void;
};

const OrganizationScopesPanel = ({
  organizationId,
  missingResourceScopes,
  consentedResourceScopes,
  isIncrementalConsentEnabled,
  isScopesLoading,
  hasScopesError,
  onRetryLoadScopes,
}: Props) => {
  const { t } = useTranslation();

  const renderScopeGroups = (
    scopesList: MissingResourceScopes[],
    section: 'missing' | 'consented',
    { isAutoExpandSingle, isMuted }: { isAutoExpandSingle: boolean; isMuted?: boolean }
  ) =>
    scopesList.map(({ resource, scopes }) => (
      <ScopeGroup
        key={`${organizationId}-${section}-${resource.id}`}
        groupName={
          resource.id === ReservedResource.Organization
            ? t('description.organization_scopes')
            : resource.name
        }
        scopes={scopes}
        isAutoExpand={isAutoExpandSingle && scopesList.length === 1}
        isMuted={isMuted}
      />
    ));

  if (!isIncrementalConsentEnabled) {
    return (
      <div className={styles.scopeListWrapper}>
        {renderScopeGroups(missingResourceScopes, 'missing', { isAutoExpandSingle: true })}
      </div>
    );
  }

  if (isScopesLoading) {
    return (
      <div className={styles.scopeListWrapper}>
        <div className={styles.scopesStatus} role="status">
          <LoadingRing className={styles.loadingIcon} />
          <span>{t('description.loading_organization_permissions')}</span>
        </div>
      </div>
    );
  }

  if (hasScopesError) {
    return (
      <div className={styles.scopeListWrapper}>
        <div className={styles.scopesError}>
          <span>{t('description.load_organization_permissions_failed')}</span>
          {onRetryLoadScopes && (
            <button type="button" className={styles.retryButton} onClick={onRetryLoadScopes}>
              {t('action.retry')}
            </button>
          )}
        </div>
      </div>
    );
  }

  const hasMissingScopes = missingResourceScopes.length > 0;
  const hasConsentedScopes = consentedResourceScopes.length > 0;

  return (
    <div className={styles.scopeListWrapper}>
      {hasMissingScopes && (
        <div className={styles.scopeSection}>
          <div className={styles.scopeSectionTitle}>
            {t('description.new_permissions_requested')}
          </div>
          {renderScopeGroups(missingResourceScopes, 'missing', { isAutoExpandSingle: true })}
        </div>
      )}
      {hasConsentedScopes && (
        <div className={classNames(styles.scopeSection, hasMissingScopes && styles.withTopDivider)}>
          <div className={styles.scopeSectionTitle}>
            {t('description.already_approved_permissions')}
          </div>
          {renderScopeGroups(consentedResourceScopes, 'consented', {
            // Auto-expand when confirming only already-approved permissions
            isAutoExpandSingle: !hasMissingScopes,
            isMuted: true,
          })}
        </div>
      )}
    </div>
  );
};

export default OrganizationScopesPanel;

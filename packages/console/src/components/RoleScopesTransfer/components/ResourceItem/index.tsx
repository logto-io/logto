import { isManagementApi, type ScopeResponse } from '@logto/schemas';
import classNames from 'classnames';
import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';

import CaretExpanded from '@/assets/icons/caret-expanded.svg?react';
import CaretFolded from '@/assets/icons/caret-folded.svg?react';
import { isDevFeaturesEnabled } from '@/consts/env';
import Button from '@/ds-components/Button';
import Checkbox from '@/ds-components/Checkbox';
import IconButton from '@/ds-components/IconButton';
import { onKeyDownHandler } from '@/utils/a11y';

import type { DetailedResourceResponse } from '../../types';
import { groupManagementApiScopes } from '../../utils';
import SourceScopeItem from '../SourceScopeItem';

import styles from './index.module.scss';

type Props = {
  readonly resource: DetailedResourceResponse;
  readonly selectedScopes: ScopeResponse[];
  readonly onSelectResource: (resource: DetailedResourceResponse) => void;
  readonly onSelectScope: (scope: ScopeResponse) => void;
  readonly onSelectScopes: (scopes: ScopeResponse[]) => void;
};

function ResourceItem({
  resource,
  selectedScopes,
  onSelectResource,
  onSelectScope,
  onSelectScopes,
}: Props) {
  const { t } = useTranslation(undefined, { keyPrefix: 'admin_console' });
  const { name, scopes, canToggleAllReadOnlyScopes } = resource;
  const selectedScopesCount = selectedScopes.length;
  const totalScopesCount = scopes.length;
  const [isScopesInvisible, setIsScopesInvisible] = useState(true);

  const selectedScopeIds = useMemo(
    () => new Set(selectedScopes.map(({ id }) => id)),
    [selectedScopes]
  );

  // Fine-grained Management API access: group built-in Management API scopes into full-access,
  // read-only, and write sections with a one-click read-only selection shortcut.
  const shouldGroupManagementApiScopes =
    isDevFeaturesEnabled && isManagementApi(resource.indicator);

  const groupedScopes = useMemo(
    () => (shouldGroupManagementApiScopes ? groupManagementApiScopes(scopes) : undefined),
    [scopes, shouldGroupManagementApiScopes]
  );

  const isAllReadOnlySelected = Boolean(
    groupedScopes &&
      groupedScopes.readOnly.length > 0 &&
      groupedScopes.readOnly.every(({ id }) => selectedScopeIds.has(id))
  );

  const renderScopeItem = (scope: ScopeResponse) => (
    <SourceScopeItem
      key={scope.id}
      scope={scope}
      isSelected={selectedScopeIds.has(scope.id)}
      onSelect={onSelectScope}
    />
  );

  return (
    <div className={styles.resourceItem}>
      <div className={styles.title}>
        <Checkbox
          className={styles.checkbox}
          checked={totalScopesCount > 0 && selectedScopesCount === totalScopesCount}
          indeterminate={selectedScopesCount > 0 && selectedScopesCount < totalScopesCount}
          onChange={() => {
            onSelectResource(resource);
          }}
        />
        <div
          role="button"
          tabIndex={0}
          className={styles.resource}
          onKeyDown={onKeyDownHandler(() => {
            setIsScopesInvisible(!isScopesInvisible);
          })}
          onClick={() => {
            setIsScopesInvisible(!isScopesInvisible);
          }}
        >
          <IconButton size="medium" className={styles.caret}>
            {isScopesInvisible ? <CaretFolded /> : <CaretExpanded />}
          </IconButton>
          <div className={styles.name}>{name}</div>
          <div className={styles.scopeInfo}>
            ({t('role_details.permission.api_permission_count', { count: scopes.length })})
          </div>
        </div>
      </div>
      <div className={classNames(isScopesInvisible && styles.invisible)}>
        {groupedScopes ? (
          <>
            {groupedScopes.fullAccess.length > 0 && (
              <div className={styles.scopeGroup}>
                <div className={styles.scopeGroupHeader}>
                  <span className={styles.scopeGroupTitle}>
                    {t('role_details.permission.management_api_full_access_group')} (
                    {groupedScopes.fullAccess.length})
                  </span>
                </div>
                {groupedScopes.fullAccess.map((scope) => renderScopeItem(scope))}
              </div>
            )}
            {groupedScopes.readOnly.length > 0 && (
              <div className={styles.scopeGroup}>
                <div className={styles.scopeGroupHeader}>
                  <span className={styles.scopeGroupTitle}>
                    {t('role_details.permission.management_api_read_only_group')} (
                    {groupedScopes.readOnly.length})
                  </span>
                  {canToggleAllReadOnlyScopes && (
                    <Button
                      type="text"
                      size="small"
                      className={styles.readOnlyActionButton}
                      title={
                        isAllReadOnlySelected
                          ? 'role_details.permission.deselect_all_read_only_scopes'
                          : 'role_details.permission.select_all_read_only_scopes'
                      }
                      onClick={() => {
                        onSelectScopes(groupedScopes.readOnly);
                      }}
                    />
                  )}
                </div>
                {groupedScopes.readOnly.map((scope) => renderScopeItem(scope))}
              </div>
            )}
            {groupedScopes.write.length > 0 && (
              <div className={styles.scopeGroup}>
                <div className={styles.scopeGroupHeader}>
                  <span className={styles.scopeGroupTitle}>
                    {t('role_details.permission.management_api_write_group')} (
                    {groupedScopes.write.length})
                  </span>
                </div>
                {groupedScopes.write.map((scope) => renderScopeItem(scope))}
              </div>
            )}
            {groupedScopes.other.length > 0 && (
              <div className={styles.scopeGroup}>
                <div className={styles.scopeGroupHeader}>
                  <span className={styles.scopeGroupTitle}>
                    {t('role_details.permission.management_api_other_group')} (
                    {groupedScopes.other.length})
                  </span>
                </div>
                {groupedScopes.other.map((scope) => renderScopeItem(scope))}
              </div>
            )}
          </>
        ) : (
          scopes.map((scope) => renderScopeItem(scope))
        )}
      </div>
    </div>
  );
}

export default ResourceItem;

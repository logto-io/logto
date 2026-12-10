import {
  isManagementApi,
  managementApiScopeCatalog,
  PredefinedScope,
  readonlyManagementApiScopes,
  type ScopeResponse,
} from '@logto/schemas';

import { isDevFeaturesEnabled } from '@/consts/env';

const readonlyManagementApiScopeNameSet = new Set<string>(readonlyManagementApiScopes);

const builtInManagementApiScopeOrder = new Map<string, number>(
  managementApiScopeCatalog.map(({ name }, index) => [name, index])
);

const builtInWriteManagementApiScopeNameSet = new Set<string>(
  managementApiScopeCatalog
    .map(({ name }) => name)
    .filter((name) => !readonlyManagementApiScopeNameSet.has(name))
);

export const isReadOnlyManagementApiScope = (scopeName: string): boolean =>
  readonlyManagementApiScopeNameSet.has(scopeName);

type GroupedManagementApiScopes = {
  readonly fullAccess: ScopeResponse[];
  readonly readOnly: ScopeResponse[];
  readonly write: ScopeResponse[];
  readonly other: ScopeResponse[];
};

const compareByCatalogOrder = (left: ScopeResponse, right: ScopeResponse) =>
  (builtInManagementApiScopeOrder.get(left.name) ?? Number.MAX_SAFE_INTEGER) -
  (builtInManagementApiScopeOrder.get(right.name) ?? Number.MAX_SAFE_INTEGER);

/**
 * Group built-in Logto Management API scopes into full-access (`all`), read-only (`read:*`),
 * write (`create:*` / `update:*` / `delete:*`), and any remaining legacy custom scopes.
 */
export const groupManagementApiScopes = (
  scopes: readonly ScopeResponse[]
): GroupedManagementApiScopes => ({
  fullAccess: scopes.filter(({ name }) => name === PredefinedScope.All),
  readOnly: scopes
    .filter(({ name }) => readonlyManagementApiScopeNameSet.has(name))
    .slice()
    .sort(compareByCatalogOrder),
  write: scopes
    .filter(({ name }) => builtInWriteManagementApiScopeNameSet.has(name))
    .slice()
    .sort(compareByCatalogOrder),
  other: scopes.filter(
    ({ name }) =>
      name !== PredefinedScope.All &&
      !readonlyManagementApiScopeNameSet.has(name) &&
      !builtInWriteManagementApiScopeNameSet.has(name)
  ),
});

/**
 * Toggle a set of target scopes in the current selection:
 * - If every target scope is already selected, remove all target scopes while keeping others.
 * - Otherwise, select all target scopes (without duplicating already-selected scopes).
 */
export const toggleScopesSelection = (
  selectedScopes: readonly ScopeResponse[],
  targetScopes: readonly ScopeResponse[]
): ScopeResponse[] => {
  if (targetScopes.length === 0) {
    return [...selectedScopes];
  }

  const selectedScopeIds = new Set(selectedScopes.map(({ id }) => id));
  const isAllSelected = targetScopes.every(({ id }) => selectedScopeIds.has(id));
  const targetScopeIds = new Set(targetScopes.map(({ id }) => id));
  const remainingScopes = selectedScopes.filter(({ id }) => !targetScopeIds.has(id));

  return isAllSelected ? remainingScopes : [...targetScopes, ...remainingScopes];
};

/**
 * Count scopes that count toward `scopesPerRoleLimit`.
 * Fine-grained Management API access: exclude built-in Management API scopes when dev features are enabled.
 */
export const countQuotaScopes = (
  scopes: readonly ScopeResponse[] = [],
  excludeManagementApiScopes = isDevFeaturesEnabled
): number =>
  excludeManagementApiScopes
    ? scopes.filter(({ resource: { indicator } }) => !isManagementApi(indicator)).length
    : scopes.length;

/**
 * Return the scope description to display in the role permission picker for built-in Management
 * API scopes when dev features are enabled.
 */
export const getManagementApiScopeDescription = (
  scope: Pick<ScopeResponse, 'description'> & {
    resource?: Pick<ScopeResponse['resource'], 'indicator'>;
  }
): string | undefined =>
  // Fine-grained Management API access: surface built-in scope descriptions in the role permission picker.
  isDevFeaturesEnabled &&
  scope.resource &&
  isManagementApi(scope.resource.indicator) &&
  scope.description
    ? scope.description
    : undefined;

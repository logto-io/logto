import { ManagementApiScope, type Resource, type ResourceResponse } from '@logto/schemas';

import type Queries from '#src/tenants/Queries.js';

/** Built-in fine-grained Management API scope names (excluding `all`). */
export const fineGrainedManagementApiScopeNames: readonly string[] =
  Object.values<string>(ManagementApiScope);

const fineGrainedManagementApiScopes: ReadonlySet<string> = new Set<string>(
  fineGrainedManagementApiScopeNames
);

/** Returns whether `scope` is a built-in fine-grained Management API scope (excluding `all`). */
export const isFineGrainedManagementApiScope = (scope: string): scope is ManagementApiScope =>
  fineGrainedManagementApiScopes.has(scope);

export const attachScopesToResources = async (
  resources: readonly Resource[],
  scopeQueries: Queries['scopes'],
  excludeRoleId?: string
): Promise<ResourceResponse[]> => {
  const { findScopesByResourceIds } = scopeQueries;
  const resourceIds = resources.map(({ id }) => id);
  const scopes = await findScopesByResourceIds(resourceIds, excludeRoleId);
  // eslint-disable-next-line no-use-extend-native/no-use-extend-native -- `Map.groupBy` is standard since ES2024; the rule's built-in method list predates it
  const scopesByResourceId = Map.groupBy(scopes, ({ resourceId }) => resourceId);

  return resources.map((resource) => ({
    ...resource,
    scopes: scopesByResourceId.get(resource.id) ?? [],
  }));
};

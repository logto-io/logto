import { isManagementApi, RoleType, Scopes } from '@logto/schemas';

import { EnvSet } from '#src/env-set/index.js';
import RequestError from '#src/errors/RequestError/index.js';
import type Queries from '#src/tenants/Queries.js';
import assertThat from '#src/utils/assert-that.js';
import { isFineGrainedManagementApiScope } from '#src/utils/resource.js';

export const createRoleScopeLibrary = (queries: Queries) => {
  const {
    roles: { findRoleById },
    scopes: { findScopeById },
    resources: { findResourceById },
    rolesScopes: { findRolesScopesByRoleId },
  } = queries;

  const validateRoleScopes = async (scopeIds: string[], roleType: RoleType) => {
    // No need to validate if no scopes are being assigned.
    if (scopeIds.length === 0) {
      return;
    }

    await Promise.all(
      scopeIds.map(async (scopeId) => {
        // 1. Make sure the `scopeId` is valid.
        const { resourceId, name } = await findScopeById(scopeId);
        // Fine-grained Management API access: reject assigning unreleased built-in Management API
        // scopes while dev features are off, while preserving legacy custom scopes and skipping
        // extra resource lookups for non-matching customer scopes.
        const shouldCheckHiddenManagementApiScope =
          !EnvSet.values.isDevFeaturesEnabled && isFineGrainedManagementApiScope(name);

        if (roleType === RoleType.User || shouldCheckHiddenManagementApiScope) {
          const { indicator } = await findResourceById(resourceId);

          if (shouldCheckHiddenManagementApiScope) {
            assertThat(
              !isManagementApi(indicator),
              new RequestError({
                code: 'entity.not_exists_with_id',
                name: Scopes.table,
                id: scopeId,
                status: 404,
              })
            );
          }

          // 2. Make sure management API scopes can not be assigned to user roles.
          if (roleType === RoleType.User) {
            assertThat(
              !isManagementApi(indicator),
              'role.management_api_scopes_not_assignable_to_user_role'
            );
          }
        }
      })
    );
  };

  const validateRoleScopeAssignment = async (scopeIds: string[], roleId: string) => {
    // No need to validate if no scopes are being assigned.
    if (scopeIds.length === 0) {
      return;
    }

    const role = await findRoleById(roleId);

    // Make sure all scopes have not been assigned to the role.
    const rolesScopes = await findRolesScopesByRoleId(roleId);

    for (const scopeId of scopeIds) {
      assertThat(
        !rolesScopes.some(({ scopeId: _scopeId }) => _scopeId === scopeId),
        new RequestError({
          code: 'role.scope_exists',
          status: 422,
          scopeId,
        })
      );
    }

    await validateRoleScopes(scopeIds, role.type);
  };

  return {
    validateRoleScopes,
    validateRoleScopeAssignment,
  };
};

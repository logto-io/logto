import { isManagementApi, PredefinedScope, RoleType, Scopes } from '@logto/schemas';

import { EnvSet } from '#src/env-set/index.js';
import RequestError from '#src/errors/RequestError/index.js';
import type Queries from '#src/tenants/Queries.js';
import assertThat from '#src/utils/assert-that.js';

export const createRoleScopeLibrary = (queries: Queries) => {
  const {
    roles: { findRoleById },
    scopes: { findScopeById },
    resources: { findResourceById },
    rolesScopes: { findRolesScopesByRoleId },
  } = queries;

  const validateRoleScopeAssignment = async (
    scopeIds: string[],
    roleId: string,
    options: { skipScopeExistenceCheck?: boolean } = {}
  ) => {
    // No need to validate if no scopes are being assigned.
    if (scopeIds.length === 0) {
      return;
    }

    const { skipScopeExistenceCheck } = options;
    const role = await findRoleById(roleId);

    // Make sure all scopes have not been assigned to the role.
    // The check can be skipped if the role is newly created.
    if (!skipScopeExistenceCheck) {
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
    }

    await Promise.all(
      scopeIds.map(async (scopeId) => {
        // 1. Make sure the `scopeId` is valid.
        const { resourceId, name } = await findScopeById(scopeId);
        // Fine-grained Management API access: reject assigning unreleased built-in Management API
        // scopes while dev features are off.
        const shouldCheckHiddenManagementApiScope =
          !EnvSet.values.isDevFeaturesEnabled && name !== PredefinedScope.All;

        if (role.type === RoleType.User || shouldCheckHiddenManagementApiScope) {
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
          if (role.type === RoleType.User) {
            assertThat(
              !isManagementApi(indicator),
              'role.management_api_scopes_not_assignable_to_user_role'
            );
          }
        }
      })
    );
  };

  return {
    validateRoleScopeAssignment,
  };
};

import { isManagementApi, RoleType } from '@logto/schemas';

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

  const validateRoleScopes = async (scopeIds: string[], roleType: RoleType) => {
    // No need to validate if no scopes are being assigned.
    if (scopeIds.length === 0) {
      return;
    }

    await Promise.all(
      scopeIds.map(async (scopeId) => {
        // 1. Make sure the `scopeId` is valid.
        const { resourceId } = await findScopeById(scopeId);

        // 2. Make sure management API scopes can not be assigned to user roles.
        if (roleType === RoleType.User) {
          const { indicator } = await findResourceById(resourceId);

          assertThat(
            !isManagementApi(indicator),
            'role.management_api_scopes_not_assignable_to_user_role'
          );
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

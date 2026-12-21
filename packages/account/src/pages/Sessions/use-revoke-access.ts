import { useCallback } from 'react';

import {
  revokeApplicationAccess,
  revokeGrant,
  revokeOrganizationAccess,
  revokeSession,
} from '@ac/apis/sessions';
import useApi from '@ac/hooks/use-api';

import type { RevokeAction } from './utils';

const useRevokeAccess = () => {
  const revokeSessionApi = useApi(revokeSession);
  const revokeGrantApi = useApi(revokeGrant);
  const revokeApplicationAccessApi = useApi(revokeApplicationAccess);
  const revokeOrganizationAccessApi = useApi(revokeOrganizationAccess);

  return useCallback(
    async (action: RevokeAction) => {
      switch (action.type) {
        case 'revoke-session': {
          return revokeSessionApi(action.sessionId);
        }
        case 'revoke-organization-access': {
          return revokeOrganizationAccessApi(action.applicationId, action.organizationId);
        }
        case 'revoke-application-access': {
          return revokeApplicationAccessApi(action.applicationId);
        }
        case 'revoke-grant': {
          const results = await Promise.all(action.grantIds.map(async (id) => revokeGrantApi(id)));
          return results.find(([error]) => error) ?? [null];
        }
      }
    },
    [revokeApplicationAccessApi, revokeGrantApi, revokeOrganizationAccessApi, revokeSessionApi]
  );
};

export default useRevokeAccess;

import { isCimdClientId, type RequestErrorBody } from '@logto/schemas';
import { trySafe } from '@silverhand/essentials';
import { HTTPError } from 'ky';
import { useState } from 'react';

import useApi from '@/hooks/use-api';

import type { GrantedThirdPartyAppRow } from './use-user-third-party-grants';

export type Organization = GrantedThirdPartyAppRow['organizations'][number];
export type Revocation =
  | { type: 'disconnect'; organization: Organization }
  | { type: 'all' }
  | { type: 'grants' };

export type RevocationState =
  | { type: 'pending' }
  | { type: 'disconnect'; organization: Organization }
  | { type: 'clear' }
  | { type: 'grants'; failedIds: string[] };

function useRevokeAccess(userId: string, refresh: () => Promise<unknown>) {
  const api = useApi({ hideErrorToast: true });
  const [states, setStates] = useState(new Map<string, RevocationState | undefined>());
  const [cleanupWarnings, setCleanupWarnings] = useState(new Map<string, string>());

  const revoke = async (app: GrantedThirdPartyAppRow, action: Revocation) => {
    const { applicationId, grantIds } = app;
    const path = `api/applications/${applicationId}/users/${userId}/consent-organizations`;

    if (action.type === 'disconnect') {
      try {
        await api.delete(`${path}/${action.organization.id}`, { retry: 0 });
      } catch {
        return action;
      }
      return;
    }

    if (action.type === 'all' && !isCimdClientId(applicationId)) {
      try {
        await api.put(path, { json: { organizationIds: [] }, retry: 0 });
      } catch {
        return { type: 'clear' } as const;
      }
    }

    const results = await Promise.all(
      grantIds.map(async (grantId) => {
        try {
          await api.delete(`api/users/${userId}/grants/${grantId}`, { retry: 0 });
        } catch (error: unknown) {
          const body =
            error instanceof HTTPError &&
            (await trySafe(async () => error.response.json<RequestErrorBody>()));
          // This error occurs after revocation. Repeating DELETE cannot repair the session.
          if (body && body.code === 'oidc.failed_to_cleanup_session_authorization') {
            setCleanupWarnings((previous) =>
              new Map(previous).set(applicationId, app.applicationName)
            );
            return;
          }
          return grantId;
        }
      })
    );
    const failedIds = results.filter((id): id is string => id !== undefined);
    if (failedIds.length > 0) {
      return { type: 'grants', failedIds } as const;
    }
  };

  const revokeAndRefresh = async (app: GrantedThirdPartyAppRow, action: Revocation) => {
    const update = (state?: RevocationState) => {
      setStates((previous) => new Map(previous).set(app.applicationId, state));
    };
    update({ type: 'pending' });
    const failure = await revoke(app, action);
    // SWR retains stale data on a failed refresh. The list hides it until the read succeeds.
    await refresh();
    update(failure);
  };

  return { revokeAndRefresh, states, cleanupWarnings };
}

export default useRevokeAccess;

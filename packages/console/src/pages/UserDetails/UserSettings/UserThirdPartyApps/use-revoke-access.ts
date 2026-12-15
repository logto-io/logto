import { isCimdClientId, type RequestErrorBody } from '@logto/schemas';
import { trySafe } from '@silverhand/essentials';
import { HTTPError } from 'ky';
import { useState } from 'react';
import { toast } from 'react-hot-toast';
import { useTranslation } from 'react-i18next';

import type useUserThirdPartyGrants from './use-user-third-party-grants';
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

function useRevokeAccess(
  userId: string,
  { api, mutate }: ReturnType<typeof useUserThirdPartyGrants>
) {
  const { t } = useTranslation(undefined, {
    keyPrefix: 'admin_console.user_details.third_party_apps',
  });
  const [states, setStates] = useState(new Map<string, RevocationState | undefined>());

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
            toast.error(t('cleanup_failed', { app: app.applicationName }), {
              id: `cleanup-${userId}-${applicationId}`,
            });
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
    await mutate();
    update(failure);
  };

  return { revokeAndRefresh, states };
}

export default useRevokeAccess;

import { isCimdClientId, type RequestErrorBody } from '@logto/schemas';
import { trySafe } from '@silverhand/essentials';
import { HTTPError } from 'ky';
import { toast } from 'react-hot-toast';
import { useTranslation } from 'react-i18next';

import { getDynamicAppDisplayName } from '@/components/DynamicAppName/utils';
import useApi from '@/hooks/use-api';

import type { GrantedThirdPartyAppRow } from '../use-user-third-party-grants';

export type Organization = GrantedThirdPartyAppRow['organizations'][number];

function useRevokeAccess(userId: string) {
  const api = useApi({ hideErrorToast: true });
  const { t } = useTranslation(undefined, {
    keyPrefix: 'admin_console.user_details.third_party_apps',
  });

  return async (
    { applicationId, applicationName, grantIds }: GrantedThirdPartyAppRow,
    organization?: Organization
  ) => {
    const userPath = `api/applications/${applicationId}/users/${userId}`;

    if (organization) {
      try {
        await api.delete(`${userPath}/consent-organizations/${organization.id}`, { retry: 0 });
      } catch {
        toast.error(
          t('revoke_organization_access_failed', {
            app: applicationName,
            organization: organization.name,
          })
        );
      }
      return;
    }

    if (!isCimdClientId(applicationId)) {
      try {
        await api.delete(`${userPath}/consent`, { retry: 0 });
      } catch {
        toast.error(t('revoke_all_failed', { app: applicationName }));
      }
      return;
    }

    const app = getDynamicAppDisplayName(applicationId, applicationName);
    const results = await Promise.allSettled(
      grantIds.map(async (grantId) => {
        try {
          await api.delete(`api/users/${userId}/grants/${grantId}`, { retry: 0 });
        } catch (error: unknown) {
          const body =
            error instanceof HTTPError &&
            (await trySafe(async () => error.response.json<RequestErrorBody>()));
          // This error occurs after revocation. Repeating DELETE cannot repair the session.
          if (body && body.code === 'oidc.failed_to_cleanup_session_authorization') {
            toast.error(t('cleanup_failed', { app }), {
              id: `cleanup-${userId}-${applicationId}`,
            });
            return;
          }
          throw error;
        }
      })
    );
    const count = results.filter(({ status }) => status === 'rejected').length;
    if (count > 0) {
      toast.error(t('grants_failed', { app, count }));
    }
  };
}

export default useRevokeAccess;
